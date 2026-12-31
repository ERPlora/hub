// @vitest-environment node
// The assistant of the browser learns what an operation takes and returns from these types alone: a day of the week
// written as a bare number leaves it guessing whether 1 is Monday or Tuesday.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const BARE_DAY = /^\s*(weekday|day_of_week)\??: number\b/gm;

/** The seven days in English from Monday, as Python's `date.weekday()` numbers them: 2024-01-01 was a Monday. */
const DAYS = Array.from({ length: 7 }, (_, n) =>
  new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, 0, 1 + n)),
);

function operationFiles(): string[] {
  const folders = readdirSync(join(HUB_DIR, 'apps')).map((app) => join(HUB_DIR, 'apps', app, 'frontend/operations'));
  return [...folders, join(HUB_DIR, 'base/frontend/operations')]
    .filter((folder) => existsSync(folder))
    .flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith('.ts')).map((name) => join(folder, name)));
}

describe('the days of the week in the types of the operations', () => {
  it('the shared type of a day names the day of each number, from Monday = 0', () => {
    const shared = readFileSync(join(HUB_DIR, 'frontend/sdk-types.ts'), 'utf8');
    const told = DAYS.map((day, n) => `${n} ${day}`).join(', ');

    expect(shared).toMatch(new RegExp(`/\\*\\*[^/]*${told}[^/]*\\*/\\nexport type Weekday = `));
  });

  it('no operation declares a day of the week as a bare number', () => {
    const bare = operationFiles().flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(BARE_DAY)].map((match) => `${file.slice(HUB_DIR.length + 1)}: ${match[0].trim()}`),
    );

    expect(bare).toEqual([]);
  });
});
