// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  spawn: vi.fn().mockReturnValue({ status: 0, stderr: '' }),
  exec: vi.fn((_command, _args, _options, done) => done(null, '', '')),
}));
vi.mock('node:child_process', () => ({ spawnSync: mocks.spawn, execFile: mocks.exec }));
vi.mock('./helpers', () => ({ HUB_DIR: '/hub' }));

import { relayPass, relayPassAndWait } from './outbox-relay';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('relayPass', () => {
  it('keeps the default pass free to leave without waiting for the pool', () => {
    relayPass();
    const args = mocks.spawn.mock.calls.at(-1)?.[1] as string[];
    expect(args.at(-1)).not.toContain('outbound.stop');
  });

  it('waits without blocking the process that serves the provider', async () => {
    await relayPassAndWait('a');
    expect(mocks.spawn).not.toHaveBeenCalled();
    const args = mocks.exec.mock.calls.at(-1)?.[1] as string[];
    expect(args.at(-1)).toContain('from base import outbound');
    expect(args.at(-1)).toContain('outbound.stop(30)');
  });
});
