import { describe, expect, it } from 'vitest';

import { wholeFilter, wholeFilterErrors } from './whole-filters';

const t = (key: string): string => `t(${key})`;

describe('wholeFilter: a whole-number end of a list’s filters, as the query takes it', () => {
  it('is the number typed, and nothing for an empty end or one that is no whole number', () => {
    expect(['4', ' 12 ', '', undefined, '2.5', '2,5', 'abc'].map(wholeFilter)).toEqual([4, 12, undefined, undefined, undefined, undefined, undefined]);
  });
});

describe('wholeFilterErrors: what a whole-number end cannot be read as, under it', () => {
  it('says it under each end that is no whole number, and nothing under an empty end or a whole one', () => {
    const values = { capacity_from: '2.5', capacity_to: '6', party_size_from: '', other: 'abc' };
    expect(wholeFilterErrors(values, ['capacity_from', 'capacity_to', 'party_size_from', 'party_size_to'], t)).toEqual({
      capacity_from: 't(base.filter.notWhole)',
    });
  });
});
