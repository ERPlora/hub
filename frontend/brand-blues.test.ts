// The blues of the ERPlora theme live in @erplora/ui: a hub sheet that writes one by hand (the fallback or the declared
// value of a primary token, or an older brand blue) keeps a second brand blue waiting to show. `offBrandBlues` is the
// reader @erplora/ui runs on itself; here it reads the hub's own sheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { offBrandBlues } from '@erplora/ui/testing';
import { describe, expect, it } from 'vitest';

import { NO_CLOCK } from '../vitest.load';

/** The root of the hub: the globs below are relative to it. */
const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Where the hub writes styles: base's and the apps' components and sheets, and the sheets of the pages Django serves. */
const SOURCES = ['base/frontend/**/*.{vue,css}', 'apps/*/frontend/**/*.{vue,css}', 'base/static/**/*.css'];

describe('guardrail: the hub paints no blue of its own', () => {
  it('every primary token it writes by hand holds a value of the theme, no older blue is left, and every glob reads something', async () => {
    expect(await offBrandBlues({ root: HUB_DIR, sources: SOURCES })).toEqual({ offBrand: [], emptyGlobs: [] });
  }, NO_CLOCK);
});
