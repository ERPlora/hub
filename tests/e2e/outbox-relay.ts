// The worker's outbox relay, played by a spec: the e2e stack's worker relays nothing, so what one app records for
// another (a round fired in Sales that Kitchen turns into a ticket) waits until the spec runs it.
import { execFile, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';

import { expect } from '@playwright/test';

import { HUB_DIR } from './helpers';

function relayCode(waitForOutbound: boolean): string {
  return [
    'from django.utils import timezone',
    'from base import relay',
    'for _ in range(200):',
    '    done = relay.run(timezone.now())',
    '    if not (done.taken or done.delivered): break',
    ...(waitForOutbound ? ['from base import outbound', 'outbound.stop(30)'] : []),
  ].join('\n');
}

function relayArgs(hub: string, waitForOutbound: boolean): string[] {
  return ['run', 'python', 'manage.py', 'shell', '--hub', hub, '-c', relayCode(waitForOutbound)];
}

const options = { cwd: HUB_DIR, env: process.env, encoding: 'utf8' } as const;

/** One synchronous pass for a spec whose external calls do not live in the Playwright process. */
export function relayPass(hub = 'a'): void {
  const out = spawnSync('uv', relayArgs(hub, false), options);
  expect(out.status, `relay pass: ${out.stderr}`).toBe(0);
}

/** Wait for after-commit jobs without blocking a provider served by the Playwright process. */
export async function relayPassAndWait(hub = 'a'): Promise<void> {
  await promisify(execFile)('uv', relayArgs(hub, true), options);
}
