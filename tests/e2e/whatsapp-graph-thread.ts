// The Meta Graph of the run (whatsapp-graph-server.ts) in a thread of its own, so a spec waiting on a synchronous child
// process never holds the Graph that child waits on.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

import type { GraphCall } from './whatsapp-graph-answers.ts';
import { type GraphOptions, startGraph } from './whatsapp-graph-server.ts';

/** The run's Graph in its own thread, seen from the specs: what erplora.com asked it (`seen`), forgetting that
 *  (`forget`) and stopping it. The thread never keeps the worker alive and ends with it. */
export interface GraphThread {
  port: number;
  ca: string;
  seen(): Promise<Seen>;
  forget(): Promise<void>;
  close(): Promise<void>;
}

type Ask = 'seen' | 'forget' | 'close';
interface Seen {
  calls: GraphCall[];
  tunnels: string[];
}
type Told = { ready: { port: number; ca: string } } | { failed: string } | { id: number; seen?: Seen };

/** Starts the run's Graph (`startGraph`) in a thread of its own; it rejects with the thread's reason when it cannot,
 *  and once the thread is gone every question to it fails saying so. */
export function startGraphThread(options: GraphOptions): Promise<GraphThread> {
  const thread = new Worker(new URL(import.meta.url), { workerData: { metaGraph: options } });
  thread.unref();
  const waiting = new Map<number, { resolve: (told: Told) => void; reject: (error: Error) => void }>();
  let gone: Error | undefined;
  let next = 0;
  const ask = (what: Ask): Promise<Told> =>
    gone
      ? Promise.reject(gone)
      : new Promise((resolve, reject) => {
          next += 1;
          waiting.set(next, { resolve, reject });
          thread.postMessage({ id: next, ask: what });
        });
  const stop = (error: Error) => {
    gone ??= error;
    for (const { reject } of waiting.values()) reject(gone);
    waiting.clear();
  };
  return new Promise((resolve, reject) => {
    thread.on('error', (thrown: unknown) => {
      const error = thrown instanceof Error ? thrown : new Error(String(thrown));
      reject(error);
      stop(error);
    });
    thread.on('exit', (code) => {
      const error = new Error(`The run's Meta Graph stopped (its thread exited with ${code}).`);
      reject(error);
      stop(error);
    });
    thread.on('message', (told: Told) => {
      if ('failed' in told) {
        reject(new Error(told.failed));
        void thread.terminate();
      } else if ('ready' in told) {
        resolve({
          ...told.ready,
          seen: async () => ((await ask('seen')) as { seen: Seen }).seen,
          forget: async () => {
            await ask('forget');
          },
          close: async () => {
            await ask('close');
            await thread.terminate();
          },
        });
      } else {
        waiting.get(told.id)?.resolve(told);
        waiting.delete(told.id);
      }
    });
  });
}

// The thread's side: this same module, started by startGraphThread.
const threadOptions = isMainThread ? undefined : (workerData as { metaGraph?: GraphOptions } | null)?.metaGraph;
if (threadOptions && parentPort) {
  const port = parentPort;
  startGraph(threadOptions).then(
    (graph) => {
      port.on('message', ({ id, ask }: { id: number; ask: Ask }) => {
        if (ask === 'seen') port.postMessage({ id, seen: { calls: graph.calls, tunnels: graph.tunnels } });
        else if (ask === 'forget') {
          graph.calls.length = 0;
          graph.tunnels.length = 0;
          port.postMessage({ id });
        } else void graph.close().then(() => port.postMessage({ id }));
      });
      port.postMessage({ ready: { port: graph.port, ca: graph.ca } });
    },
    (error: unknown) => port.postMessage({ failed: error instanceof Error ? error.message : String(error) }),
  );
}
