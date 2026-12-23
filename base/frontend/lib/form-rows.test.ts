// The rows a form keeps on the page: adding or removing one tells the shell's guard that the tap did something, so the
// repeated tap of a double tap does not add or remove another.
import { tapStartedAnAction } from '@erplora/ui/shell';
import { expect, it, vi } from 'vitest';

import { withoutRow, withRow } from './form-rows';

vi.mock('@erplora/ui/shell', async (importOriginal) => (await import('../__tests__/toast-spies')).shellWithTapSpy(importOriginal));

it('withRow: a new list with the row at the end, and the tap said', () => {
  const rows = ['a', 'b'];
  expect(withRow(rows, 'c')).toEqual(['a', 'b', 'c']);
  expect(rows).toEqual(['a', 'b']);
  expect(tapStartedAnAction).toHaveBeenCalledOnce();
});

it('withoutRow: a new list without the row at that place, and the tap said', () => {
  const rows = ['a', 'b', 'c'];
  expect(withoutRow(rows, 1)).toEqual(['a', 'c']);
  expect(rows).toEqual(['a', 'b', 'c']);
  expect(tapStartedAnAction).toHaveBeenCalledOnce();
});
