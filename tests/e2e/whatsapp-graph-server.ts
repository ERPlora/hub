// The Meta Graph of the run (whatsapp-graph.ts) in this thread: the proxy erplora.com's `HTTPS_PROXY` names and the
// TLS server behind it that answers as graph.facebook.com.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import type { AddressInfo, Socket } from 'node:net';
import { join } from 'node:path';

import { GRAPH_HOST, type GraphCall, graphAnswer, graphToken } from './whatsapp-graph-answers.ts';
import { makeAuthority } from './whatsapp-graph-authority.ts';

/** A JSON body of up to 64 KB, read (`undefined` for any other). */
function jsonOf(request: IncomingMessage, body: Buffer): unknown {
  if (!String(request.headers['content-type'] ?? '').includes('application/json') || body.length > 64 * 1024) return undefined;
  try {
    return JSON.parse(body.toString('utf8')) as unknown;
  } catch {
    return undefined;
  }
}

export interface Graph {
  /** The port of its proxy (erplora.com's `HTTPS_PROXY`). */
  port: number;
  /** The authority erplora.com trusts it with (`SSL_CERT_FILE`). */
  ca: string;
  /** Every call erplora.com made, in order. */
  calls: GraphCall[];
  /** Every `host:port` erplora.com asked the proxy for, in order (only `graph.facebook.com:443` is tunnelled). */
  tunnels: string[];
  close(): Promise<void>;
}

const listen = (server: Server, port: number): Promise<void> =>
  new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });

/** Where the Graph listens (0: any port), the folder of its authority and calls, and the Hub checkout whose
 *  environment makes the certificates; a port still held after `busyFor` ms is an error naming it. */
export interface GraphOptions {
  port: number;
  certs: string;
  hubDir: string;
  busyFor?: number;
}

/** Starts the run's Graph in this thread, with a new authority (the specs use `startGraphThread`). */
export async function startGraph(options: GraphOptions): Promise<Graph> {
  await makeAuthority(options.certs, options.hubDir);
  const ca = join(options.certs, 'ca.pem');
  const log = join(options.certs, 'calls.jsonl');
  writeFileSync(log, '');
  const calls: GraphCall[] = [];
  const tunnels: string[] = [];
  const graph = createHttpsServer(
    { cert: readFileSync(join(options.certs, 'cert.pem')), key: readFileSync(join(options.certs, 'key.pem')) },
    (request: IncomingMessage, response: ServerResponse) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        const url = new URL(request.url ?? '/', `https://${GRAPH_HOST}`);
        const received = Buffer.concat(chunks);
        const json = jsonOf(request, received);
        const call: GraphCall = {
          method: request.method ?? 'GET',
          path: url.pathname.replace(/^\/v\d+\.\d+/, ''),
          query: Object.fromEntries(url.searchParams),
          token: graphToken(request.headers.authorization ?? ''),
          // Only a call with a body says it.
          ...(received.length ? { bytes: received.length } : {}),
          ...(json === undefined ? {} : { json }),
        };
        calls.push(call);
        appendFileSync(log, `${JSON.stringify({ method: call.method, path: call.path })}\n`);
        const [status, body] = graphAnswer(call);
        response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
      });
    },
  );
  const proxy = createHttpServer((_request, response) => response.writeHead(403).end());
  proxy.on('connect', (request: IncomingMessage, socket: Socket, head: Buffer) => {
    tunnels.push(request.url ?? '');
    if (request.url !== `${GRAPH_HOST}:443`) {
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
      return;
    }
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head.length) socket.unshift(head);
    graph.emit('connection', socket);
  });
  const until = Date.now() + (options.busyFor ?? 10_000);
  for (;;) {
    try {
      await listen(proxy, options.port);
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE' || Date.now() >= until) {
        throw new Error(
          `The run's Meta Graph cannot listen on 127.0.0.1:${options.port} (${(error as Error).message}): another process holds it ` +
            `(lsof -nP -iTCP:${options.port} -sTCP:LISTEN).`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  // The worker ends when its specs do: the Graph never keeps it alive.
  proxy.unref();
  return {
    port: (proxy.address() as AddressInfo).port,
    ca,
    calls,
    tunnels,
    close: () =>
      new Promise((resolve) => {
        graph.closeAllConnections();
        graph.close();
        proxy.closeAllConnections();
        proxy.close(() => resolve());
      }),
  };
}
