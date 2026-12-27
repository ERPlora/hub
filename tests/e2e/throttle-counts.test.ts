// @vitest-environment node
// flow: ninguno — arnés e2e del Hub (hub#3019)
// Ten orders ahead in ten minutes from one address close the page's door (429 «Too many orders in a row»), and every
// spec of a pass orders from 127.0.0.1: the eleventh order of a night failed whichever spec sent it.
import { execFileSync } from 'node:child_process';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HUB_DIR } from './paths';
import { forgetCounts, SIGNED_DEVICE } from './throttle-counts';

vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  execFileSync: vi.fn(),
}));

const ran = () => vi.mocked(execFileSync).mock.calls[0]!;

describe('forgetCounts(): what the Hub has counted against its limits, forgotten', () => {
  beforeEach(() => vi.mocked(execFileSync).mockReset());

  it('deletes the counts it is told in the business the specs use, from the Hub’s checkout', () => {
    forgetCounts('online_order:send:a', 'online_order:send:a:pickup:127.0.0.1');
    const [file, args, options] = ran();
    expect([file, ...args!.slice(0, -1)]).toEqual(['uv', 'run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c']);
    expect(args!.at(-1)).toContain('["online_order:send:a","online_order:send:a:pickup:127.0.0.1"]');
    expect(options).toMatchObject({ cwd: HUB_DIR });
  });

  it('leaves the signed device for the Hub to write, which has the key', () => {
    forgetCounts(`chat:a:${SIGNED_DEVICE}:messages`);
    const code = ran()[1]!.at(-1)!;
    expect(code).toContain(`["chat:a:${SIGNED_DEVICE}:messages"]`);
    expect(code).toContain(`.replace("${SIGNED_DEVICE}", device)`);
  });
});
