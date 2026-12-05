// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ spawn: vi.fn().mockReturnValue({ status: 0, stderr: '' }) }));
vi.mock('node:child_process', () => ({ spawnSync: mocks.spawn }));
vi.mock('./helpers', () => ({ HUB_DIR: '/hub' }));

import { relayPass } from './outbox-relay';

describe('relayPass', () => {
  it('keeps the default pass free to leave without waiting for the pool', () => {
    relayPass();
    const args = mocks.spawn.mock.calls.at(-1)?.[1] as string[];
    expect(args.at(-1)).not.toContain('outbound.stop');
  });

  it('can wait for after_commit work in the same process', () => {
    relayPass('a', true);
    const args = mocks.spawn.mock.calls.at(-1)?.[1] as string[];
    expect(args.at(-1)).toContain('from base import outbound');
    expect(args.at(-1)).toContain('outbound.stop(30)');
  });
});
