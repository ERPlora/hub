// The palette choice of My profile paints each palette with a swatch of its own colour: the light primary the brandbook
// of @erplora/ui catalogues, so a palette never shows here in a colour it does not paint.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BRAND_PALETTES } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

const page = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'ProfilePage.vue'), 'utf8');

describe('My profile › palette swatches', () => {
  it('paints every palette of the brandbook with its light primary', () => {
    const swatches = Object.fromEntries(
      [...page.matchAll(/\.profile__swatch--([\w-]+)\s*\{\s*background:\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]),
    );
    const catalogue = Object.fromEntries(BRAND_PALETTES.map((palette) => [palette.id, palette.light.primary.toLowerCase()]));
    expect(swatches).toEqual(catalogue);
  });
});
