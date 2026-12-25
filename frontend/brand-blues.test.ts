// The blues of the ERPlora theme live in @erplora/ui: a hub sheet that writes one by hand (the fallback or the declared
// value of a primary token, or an older brand blue) keeps a second brand blue waiting to show. `offBrandBlues` is the
// reader @erplora/ui runs on itself; here it reads the hub's own sheets.
import { offBrandBlues } from '@erplora/ui/testing';
import { describe, expect, it } from 'vitest';

import { NO_CLOCK } from '../vitest.load';
import { HUB_STYLES } from './__tests__/hub-styles';

describe('guardrail: the hub paints no blue of its own', () => {
  it('every primary token it writes by hand holds a value of the theme, no older blue is left, and every glob reads something', async () => {
    expect(await offBrandBlues(HUB_STYLES)).toEqual({ offBrand: [], emptyGlobs: [] });
  }, NO_CLOCK);
});
