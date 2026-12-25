import { describe, expect, it } from 'vitest';

import { isRecordId } from './recordId';

const ID = '01a2a748-e608-71f1-99bb-e3872f12a695';

describe('isRecordId', () => {
  it('knows the id of a record, whatever its case', () => {
    expect(isRecordId(ID)).toBe(true);
    expect(isRecordId(ID.toUpperCase())).toBe(true);
  });

  it('leaves anything a person reads: a text that holds one, a code, a number, nothing', () => {
    for (const value of [`Order ${ID}`, `${ID}-2`, '2026-0001', 'Ana', 12500, true, null, undefined, { id: ID }]) expect(isRecordId(value)).toBe(false);
  });
});
