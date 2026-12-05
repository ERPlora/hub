// The worker's outbox relay, played by a spec: the e2e stack's worker relays nothing, so what one app records for
// another (a round fired in Sales that Kitchen turns into a ticket) waits until the spec runs it.
import { spawnSync } from 'node:child_process';

import { expect } from '@playwright/test';

import { HUB_DIR } from './helpers';

/** The relay as the worker runs it on every tick (`base.relay.run`), in `hub`'s database, tick after tick until a pass
 *  finds nothing to do: what other specs recorded is delivered too. */
export function relayPass(hub = 'a', waitForOutbound = false): void {
  const code = [
    'from django.utils import timezone',
    'from base import relay',
    'for _ in range(200):',
    '    done = relay.run(timezone.now())',
    '    if not (done.taken or done.delivered): break',
    ...(waitForOutbound ? ['from base import outbound', 'outbound.stop(30)'] : []),
  ].join('\n');
  const out = spawnSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', hub, '-c', code], {
    cwd: HUB_DIR,
    env: process.env,
    encoding: 'utf8',
  });
  expect(out.status, `relay pass: ${out.stderr}`).toBe(0);
}
