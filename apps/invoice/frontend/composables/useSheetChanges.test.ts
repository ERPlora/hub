// What a sheet has that it did not open with. Back asking before losing it (`useSheetLeave`) is walked by the pages of
// the two sheets, the quote's and the invoice's.
import { describe, expect, it } from 'vitest';
import { nextTick, shallowRef } from 'vue';

import { blankLine, type DraftLine } from '../components/lines';
import { useChanges } from './useSheetChanges';

function setup() {
  const contact = shallowRef('');
  const lines = shallowRef<DraftLine[]>([blankLine(1, '21')]);
  const rate = shallowRef('21');
  const changes = useChanges(() => contact.value, lines, rate);
  return { contact, lines, rate, ...changes };
}

describe('useChanges', () => {
  it('tells what differs from the last take, a field or a row', async () => {
    const s = setup();
    expect(s.dirty.value).toBe(false);
    s.contact.value = 'Ana';
    expect(s.dirty.value).toBe(true);
    s.take();
    expect(s.dirty.value).toBe(false);
    s.lines.value = [{ ...s.lines.value[0], description: 'Course' }];
    expect(s.dirty.value).toBe(true);
  });

  it('an untouched row that follows the territory’s new rate is no change', async () => {
    const s = setup();
    s.rate.value = '7';
    s.lines.value = [blankLine(1, '7')];
    await nextTick();
    expect(s.dirty.value).toBe(false);
  });
});
