// What the tests of global-setup.ts share: the Hub's checkout and what the commands of its checks answer.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { CommandResult, Spawn } from './global-setup';

export const HUB_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const UP_TO_DATE: CommandResult = { status: 0, stdout: 'Planned operations:\n  No planned migration operations.\n', stderr: '' };

export const HUBS_UP_TO_DATE: CommandResult = {
  status: 0,
  stdout: 'migrate_hubs: the control database, 1 template(s) and 2 hub(s) are up to date.\n',
  stderr: '',
};

export const UNREACHABLE: CommandResult = {
  status: 1,
  stdout: '',
  stderr: 'django.db.utils.OperationalError: connection to server at "127.0.0.1", port 5432 failed: Connection refused\n',
};

/** `spawnSync` for a process that never started: no status nor output, and the error that says why. */
export function neverStarted(message: string): Spawn {
  return () => ({ status: null, stdout: null, stderr: null, error: new Error(message) });
}
