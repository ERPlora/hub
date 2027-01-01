// @vitest-environment node
// What a screen of the hub hands a piece as its error (a table, a list, a figure) says a live read failed with
// `readFailed`, never by comparing its `status` with `error` (hub#5498): when the server answers the live connection
// with an error, every read gets the error and the stream tries again, so `status` says `reconnecting`; a piece told
// `status === 'error'` was neither loading nor failed, and a list said «No templates» and «0 templates» for rows that
// exist. A state that is not a live read, and that the file does not keep in its own ref, is listed here with what it is.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { frontendFiles, HUB_DIR } from './__tests__/frontend-files';
import { failureByState } from './__tests__/live-error';

const NOT_A_LIVE_READ: Record<string, string> = {};

const read = (path: string): string | undefined => (existsSync(join(HUB_DIR, path)) ? readFileSync(join(HUB_DIR, path), 'utf8') : undefined);
const screens = frontendFiles().filter((file) => file.endsWith('.vue'));
const found = screens.flatMap((file) => failureByState(file, read(file) ?? '', read));

describe('how the screens of the hub say a live read failed', () => {
  it('reads the hub’s screens', () => {
    expect(screens.length > 500).toBe(true);
  });

  it('never by the status of a live read: by readFailed, so while the stream tries again they never say there is nothing', () => {
    expect(found.filter((state) => !(state in NOT_A_LIVE_READ))).toEqual([]);
  });

  it('lists a state of its own only while the screen still compares it', () => {
    expect(Object.keys(NOT_A_LIVE_READ).filter((state) => !found.includes(state))).toEqual([]);
  });
});
