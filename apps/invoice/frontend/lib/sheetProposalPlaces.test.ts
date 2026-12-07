import { describe, expect, it } from 'vitest';

import { PAINTING } from '../__tests__/proposals';
import type { DraftLine } from '../components/lines';
import { overRows } from './sheetProposalPlaces';
import type { Proposal } from './sheetProposals';

const UPKEEP: DraftLine = { uid: 3, kind: 'section', description: 'Upkeep', quantity: '', price: '', taxRate: '' };
const NOTE: DraftLine = { uid: 4, kind: 'note', description: 'More', quantity: '', price: '', taxRate: '' };
const ROWS: DraftLine[] = [...PAINTING, UPKEEP];
const [, WALLS] = PAINTING;
const EDIT: Proposal = { id: 7, kind: 'edit', was: WALLS, now: { ...WALLS, quantity: '3' } };
const PAINT: Proposal = { id: 8, kind: 'rows', section: 1, lines: [{ uid: 1, kind: 'item', description: 'Paint', quantity: '1', price: '45', taxRate: '21' }] };
/** The rows as a load of the sheet gives them back: new ones, numbered by their place. */
const loaded = (rows: readonly DraftLine[]) => rows.map((line, index) => ({ ...line, uid: index + 1 }));

describe('overRows', () => {
  it('leaves a change over its row while other rows move or come, and takes it away when its row goes', () => {
    const moved = [UPKEEP, ...PAINTING, NOTE];
    expect(overRows([EDIT], { before: ROWS, now: moved })).toEqual([EDIT]);
    expect(overRows([EDIT], { before: ROWS, now: [PAINTING[0], UPKEEP] })).toEqual([]);
  });

  it('keeps rows waiting at the end of their section once a load numbers it again, and at the end of the table when it goes', () => {
    const before = [UPKEEP, ...PAINTING];
    const now = loaded(before);
    expect(overRows([PAINT], { before, now })).toEqual([{ ...PAINT, section: 2 }]);
    expect(overRows([PAINT], { before, now: [UPKEEP, WALLS] })).toEqual([{ ...PAINT, section: null }]);
    expect(overRows([{ ...PAINT, section: null }], { before, now })).toEqual([{ ...PAINT, section: null }]);
    expect(overRows([{ ...PAINT, section: 99 }], { before, now })).toEqual([{ ...PAINT, section: null }]);
  });
});
