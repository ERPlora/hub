import { EventEmitter } from 'node:events';

import { describe, expect, it, vi } from 'vitest';

import { startWorker, WORKER_READY, WORKER_START_TIMEOUT_MS, type SpawnWorker } from './global-setup';
import { HUB_DIR } from './global-setup-fixtures';

describe('startWorker', () => {
  // hub#759: with the machine loaded (load average 50–90, swapping) the worker took about 3 min to import Django and
  // say it waits for work, silent until then; a 60 s budget failed the run before its first spec, with no output.
  const LOADED_START_MS = 3 * 60_000;
  /** The longest a run waits for a worker that hangs alive and never waits for work. */
  const HUNG_WORKER_MAX_MS = 5 * 60_000;

  /** A `run_worker` child as `spawn` returns it: its two outputs, its exit and the signals it was sent. */
  class FakeWorker extends EventEmitter {
    stdout = new EventEmitter();
    stderr = new EventEmitter();
    exitCode: number | null = null;
    signals: string[] = [];

    kill(signal: string): boolean {
      this.signals.push(signal);
      return true;
    }

    exit(code: number): void {
      this.exitCode = code;
      this.emit('exit', code, null);
    }
  }

  function spawned(): { worker: FakeWorker; calls: Parameters<SpawnWorker>[]; spawn: SpawnWorker } {
    const worker = new FakeWorker();
    const calls: Parameters<SpawnWorker>[] = [];
    return { worker, calls, spawn: (...args) => (calls.push(args), worker as never) };
  }

  /** A worker being started, and how its start ends: 'up', or the message it failed with. */
  function starting(): { worker: FakeWorker; outcome: Promise<string> } {
    const { worker, spawn } = spawned();
    const up = startWorker('hub_e2e_8030', 'saas_e2e_8031', spawn, {});
    const outcome = up.then(
      () => 'up',
      (error: Error) => error.message,
    );
    return { worker, outcome };
  }

  it("runs this checkout's run_worker on the stack's databases and is up once it waits for work", async () => {
    const { worker, calls, spawn } = spawned();

    const up = startWorker('hub_e2e_8030', 'saas_e2e_8031', spawn, { PATH: '/bin' });
    worker.stderr.emit('data', Buffer.from('INFO base.worker worker: registering\n'));
    worker.stderr.emit('data', Buffer.from(`INFO base.worker ${WORKER_READY} (3 app(s) registered).\n`));
    const stop = await up;

    const [command, args, options] = calls[0];
    // Databases only: the specs play the relay and the tasks themselves, so a worker relaying too would race them.
    expect([command, args]).toEqual(['uv', ['run', 'python', 'manage.py', 'run_worker', '--databases-only']]);
    expect(options.cwd).toBe(HUB_DIR);
    expect(options.env).toMatchObject({ PATH: '/bin', DB_NAME: 'hub_e2e_8030', SHARED_DB_NAME: 'saas_e2e_8031' });
    expect(typeof stop).toBe('function');
  });

  it('is stopped as ECS stops it, with SIGTERM, and is done once it exits', async () => {
    const { worker, spawn } = spawned();
    const up = startWorker('hub_e2e_8030', 'saas_e2e_8031', spawn, {});
    worker.stdout.emit('data', Buffer.from(`${WORKER_READY}\n`));
    const stop = await up;

    const stopping = stop();
    expect(worker.signals).toEqual(['SIGTERM']);
    worker.exit(0);
    await stopping;
    await stop();

    expect(worker.signals).toEqual(['SIGTERM']);
  });

  it('fails the run with what the worker said when it exits before it waits for work', async () => {
    const { worker, spawn } = spawned();
    const up = startWorker('hub_e2e_8030', 'saas_e2e_8031', spawn, {});

    worker.stderr.emit('data', Buffer.from('ERROR base.worker worker: register_apps failed; the worker stops.\n'));
    worker.exit(1);

    await expect(up).rejects.toThrow(/run_worker of the e2e \(DB_NAME=hub_e2e_8030\) exited with 1[\s\S]*register_apps failed/);
  });

  it('fails the run and stops the worker when it never waits for work in time', async () => {
    vi.useFakeTimers();
    try {
      const { worker, spawn } = spawned();
      const up = startWorker('hub_e2e_8030', 'saas_e2e_8031', spawn, {});
      const failed = expect(up).rejects.toThrow(`did not wait for work within ${WORKER_START_TIMEOUT_MS / 1000} s`);

      worker.stderr.emit('data', Buffer.from('WARNING base.worker worker: shared schema not migrated yet\n'));
      await vi.advanceTimersByTimeAsync(HUNG_WORKER_MAX_MS);

      await failed;
      expect(worker.signals).toEqual(['SIGTERM']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('is up when a loaded machine takes minutes to start it, silent until it waits for work', async () => {
    vi.useFakeTimers();
    try {
      const { worker, outcome } = starting();

      await vi.advanceTimersByTimeAsync(LOADED_START_MS);
      worker.stderr.emit('data', Buffer.from(`INFO base.worker ${WORKER_READY} (3 app(s) registered).\n`));

      expect(await outcome).toBe('up');
      expect(worker.signals).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops the run the moment the worker dies, leaving no wait behind however long the start budget is', async () => {
    vi.useFakeTimers();
    try {
      const { worker, outcome } = starting();

      await vi.advanceTimersByTimeAsync(1_000);
      worker.stderr.emit('data', Buffer.from('django.db.utils.OperationalError: database "hub_e2e_8030" does not exist\n'));
      worker.exit(1);

      expect(await outcome).toMatch(/exited with 1 before it waited for work[\s\S]*does not exist/);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops the run at once when the worker cannot even start, which spawn reports without any exit', async () => {
    vi.useFakeTimers();
    try {
      const { worker, outcome } = starting();

      // What Node does when the fork fails on a loaded machine (or `uv` is gone): 'error' and 'close', never 'exit'.
      worker.emit('error', Object.assign(new Error('spawn uv EAGAIN'), { code: 'EAGAIN' }));

      expect(await outcome).toMatch(/run_worker of the e2e \(DB_NAME=hub_e2e_8030\) could not start: spawn uv EAGAIN/);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
