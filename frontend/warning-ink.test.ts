// The yellow of the warnings is for backgrounds and borders: written as text it reads 2:1 on white. `paleWarningInks` is
// the reader @erplora/ui runs on itself; here it reads the hub's own sheets.
import { paleWarningInks } from '@erplora/ui/testing';
import { expect, it } from 'vitest';

import { NO_CLOCK } from '../vitest.load';
import { HUB_STYLES } from './__tests__/hub-styles';

it('guardrail: the hub writes its warnings with --ep-warning-text, and every glob reads something', async () => {
  expect(await paleWarningInks(HUB_STYLES)).toEqual({ pale: [], emptyGlobs: [] });
}, NO_CLOCK);
