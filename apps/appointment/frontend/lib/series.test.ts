import { describe, expect, it } from 'vitest';

import { FREQUENCIES } from './series';

describe('FREQUENCIES', () => {
  it('are the ways a series repeats, from the most often to the least, as the form offers them', () => {
    expect(FREQUENCIES).toEqual(['daily', 'weekly', 'biweekly', 'monthly']);
  });
});
