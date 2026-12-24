// What «Next number» says while a series or the quotes' numbering is being changed: the server's number for what is
// typed, the saved one until the server answers, and a dash while what is typed is something it would refuse.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';

import { nextNumberShown } from './nextNumber';

function preview() {
  const data = shallowRef<{ next_number: string } | undefined>(undefined);
  const error = shallowRef<ApiError | null>(null);
  return { data, error };
}

describe('nextNumberShown', () => {
  it('says the saved number until the server answers, then the server’s', () => {
    const live = preview();
    const shown = nextNumberShown(live, () => 'EV/2026/0120');
    expect(shown.value).toBe('EV/2026/0120');
    live.data.value = { next_number: 'EV-2026-0125' };
    expect(shown.value).toBe('EV-2026-0125');
  });

  it('says no number while the server refuses what is typed, whatever it said before', () => {
    const live = preview();
    live.data.value = { next_number: 'EV-2026-0125' };
    const shown = nextNumberShown(live, () => 'EV/2026/0120');
    live.error.value = new ApiError(422, 'invalid_payload', 'The format needs the year');
    expect(shown.value).toBe('—');
  });
});
