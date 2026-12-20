// The theme of @erplora/ui declares every primary token, so a colour written by hand as the fallback of one only shows
// when the theme is missing, and then it has to be the theme's own value: an older blue left there is a second brand
// blue. `offBrandFallbacks` is the reader @erplora/ui runs on itself; here it reads the hub's own sheets.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { offBrandFallbacks } from '@erplora/ui/testing';
import { describe, expect, it } from 'vitest';

import { NO_CLOCK } from '../vitest.load';

/** The root of the hub: the globs below are relative to it. */
const HUB_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Where the hub writes styles: base's and the apps' components and sheets. */
const SOURCES = ['base/frontend/**/*.{vue,css}', 'apps/*/frontend/**/*.{vue,css}'];

describe('guardrail: no primary token of the hub falls back to another blue', () => {
  it('every fallback of a primary token in the hub is the theme’s value, and every glob reads something', async () => {
    expect(await offBrandFallbacks({ root: HUB_DIR, sources: SOURCES })).toEqual({ offBrand: [], emptyGlobs: [] });
  }, NO_CLOCK);
});
