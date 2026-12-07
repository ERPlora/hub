import { describe, expect, it } from 'vitest';

import { EUR, PAINTING } from '../__tests__/proposals';
import { type BlockEdit, changeWaiting, type RowEdit } from './sheetProposalChanges';
import type { FreeSheetBlock } from './sheetBlocks';
import type { Proposal, ProposalSheet } from './sheetProposals';

const SHEET: ProposalSheet = { lines: PAINTING, blocks: [], money: EUR, locale: 'es', defaultRate: '21' };
const IMPORTED: Proposal = {
  id: 1,
  kind: 'rows',
  section: null,
  lines: [
    { uid: 1, kind: 'section', description: 'Development', quantity: '', price: '', taxRate: '' },
    { uid: 2, kind: 'item', description: 'Hour of work', quantity: '10', price: '40', taxRate: '21' },
    { uid: 3, kind: 'note', description: 'Billed by the hour', quantity: '', price: '', taxRate: '' },
    { uid: 4, kind: 'item', description: 'Hosting', quantity: '1', price: '120', taxRate: '21' },
  ],
};
const CLOSING: Proposal = { id: 2, kind: 'block', place: 'after', block: { uid: 0, kind: 'text', title: 'Closing note', body: 'Thanks for your trust' } };
const UNTITLED: Proposal = { id: 3, kind: 'block', place: 'before', block: { uid: 0, kind: 'text', title: '', body: 'Scope of the work\nTwo rooms' } };
const CUSTOMER: Proposal = { id: 4, kind: 'customer', customer: { name: 'Bodas Mar SL', taxId: '', address: '', attention: '' }, card: null };
const WAITING: Proposal[] = [IMPORTED, CLOSING, UNTITLED, CUSTOMER];
const TERMS: FreeSheetBlock = { uid: 2, kind: 'text', title: 'Terms', body: 'Half now' };
const NOTES: FreeSheetBlock = { uid: 3, kind: 'text', title: 'Notes', body: 'Bring the keys' };
/** A sheet with two free blocks, «Terms» and «Notes», under its table. */
const ON_SHEET: ProposalSheet = { ...SHEET, blocks: [{ uid: 1, kind: 'lines' }, TERMS, NOTES] };

const change = (...changes: unknown[]) => changeWaiting({ change: changes }, WAITING, SHEET);
const linesOf = (waiting: Proposal[]) => waiting.flatMap((proposal) => (proposal.kind === 'rows' ? proposal.lines.map((line) => [line.uid, line.description, line.quantity, line.price, line.taxRate]) : []));

describe('changeWaiting: the rows waiting', () => {
  it('changes the price of a waiting item as the sheet types it, keeping the rest of it and its proposal', () => {
    const { waiting, changed } = change({ row: ' hour of WORK ', price: 45.5 });
    expect(linesOf(waiting)[1]).toEqual([2, 'Hour of work', '10', '45,5', '21']);
    expect(waiting.map((proposal) => proposal.id)).toEqual([1, 2, 3, 4]);
    expect(changed).toEqual([{ target: 'row', was: 'Hour of work', rows: waiting[0], uid: 2 }]);
  });

  it('changes its text, its quantity and its rate', () => {
    const { waiting } = change({ row: 'Hosting', description: 'Hosting 2027', quantity: '2.5', tax_rate: 10 });
    expect(linesOf(waiting)[3]).toEqual([4, 'Hosting 2027', '2,5', '120', '10']);
  });

  it('changes the text of a section or a note alone', () => {
    const { waiting } = change({ row: 'Development', description: 'Web development', price: 9 }, { row: 'Billed by the hour', description: 'Billed by the half hour' });
    expect(linesOf(waiting).map(([, description, quantity, price]) => [description, quantity, price])).toEqual([
      ['Web development', '', ''],
      ['Hour of work', '10', '40'],
      ['Billed by the half hour', '', ''],
      ['Hosting', '1', '120'],
    ]);
  });

  it('takes a waiting row off, and the whole proposal once its last row goes', () => {
    const { waiting, changed } = change({ row: 'Billed by the hour', remove: true });
    expect(linesOf(waiting).map(([uid]) => uid)).toEqual([1, 2, 4]);
    expect(changed).toEqual([{ target: 'row', was: 'Billed by the hour', removed: true }]);
    const single: Proposal = { id: 9, kind: 'rows', section: null, lines: [{ uid: 1, kind: 'item', description: 'Paint', quantity: '1', price: '45', taxRate: '21' }] };
    expect(changeWaiting({ change: [{ row: 'Paint', remove: true }] }, [single, CLOSING], SHEET).waiting).toEqual([CLOSING]);
  });

  it('makes the changes in their order', () => {
    const { waiting } = change({ row: 'Hosting', description: 'Server' }, { row: 'Server', price: 150 });
    expect(linesOf(waiting)[3]).toEqual([4, 'Server', '1', '150', '21']);
  });
});

describe('changeWaiting: what is already on the sheet', () => {
  const [WALLS] = PAINTING.slice(1);
  const over = (...changes: unknown[]) => changeWaiting({ change: changes }, [], ON_SHEET);

  it('changes a row of the sheet as a proposal over it, which keeps its uid, and leaves the sheet alone', () => {
    const { waiting, changed, edits } = over({ row: ' walls ', quantity: 3 });
    expect(waiting).toEqual([]);
    expect(edits).toEqual([{ id: 0, kind: 'edit', was: WALLS, now: { ...WALLS, quantity: '3' } }]);
    expect(changed).toEqual([{ target: 'row', was: 'Walls', over: true }]);
    expect(WALLS.quantity).toBe('2');
  });

  it('takes a row of the sheet off as a proposal over it, a section’s title alone', () => {
    expect(over({ row: 'Walls', remove: true })).toMatchObject({ edits: [{ was: WALLS, now: null }], changed: [{ target: 'row', was: 'Walls', over: true, removed: true }] });
    expect(over({ row: 'Painting', remove: true }).edits).toEqual([{ id: 0, kind: 'edit', was: PAINTING[0], now: null }]);
  });

  it('changes or takes off a block of the sheet by its title', () => {
    expect(over({ block: ' terms ', body: 'All now' })).toEqual({
      waiting: [],
      edits: [{ id: 0, kind: 'block-edit', uid: 2, was: TERMS, now: { ...TERMS, body: 'All now' } }],
      changed: [{ target: 'block', was: 'Terms', over: true }],
    });
    expect(over({ block: 'Terms', remove: true })).toMatchObject({ edits: [{ kind: 'block-edit', now: null }], changed: [{ over: true, removed: true }] });
  });

  it('changes what waits before a row of the sheet with the same text', () => {
    const both: ProposalSheet = { ...ON_SHEET, lines: [...PAINTING, { uid: 3, kind: 'item', description: 'Hour of work', quantity: '1', price: '40', taxRate: '21' }] };
    const { waiting, edits } = changeWaiting({ change: [{ row: 'Hour of work', price: 45 }] }, [IMPORTED], both);
    expect(linesOf(waiting)[1]).toEqual([2, 'Hour of work', '10', '45', '21']);
    expect(edits).toEqual([]);
  });

  it('changes again in the same call a row it already proposes to change', () => {
    const { edits, changed } = over({ row: 'Walls', price: 120 }, { row: 'Walls', quantity: 3 });
    expect(edits).toEqual([{ id: 0, kind: 'edit', was: WALLS, now: { ...WALLS, quantity: '3', price: '120' } }]);
    expect(changed).toHaveLength(2);
  });

  it('changes again in a later call a row an earlier change proposes over, and takes a row off that was renamed', () => {
    const first = over({ row: 'Walls', description: 'Wall painting' }).edits;
    const second = changeWaiting({ change: [{ row: 'Wall painting', remove: true }] }, [{ ...first[0], id: 7 }], ON_SHEET);
    expect(second.edits).toEqual([{ id: 7, kind: 'edit', was: WALLS, now: null }]);
    expect((first[0] as RowEdit).now?.description).toBe('Wall painting');
  });

  it('a later change over a row goes on from what an earlier one proposes, and the block too', () => {
    const first = over({ row: 'Walls', price: 120 }, { block: 'Terms', body: 'All now' });
    const second = changeWaiting({ change: [{ row: 'Walls', quantity: 3 }, { block: 'Terms', title: 'Payment' }] }, first.edits, ON_SHEET);
    expect(second.edits).toEqual([
      { id: 0, kind: 'edit', was: WALLS, now: { ...WALLS, quantity: '3', price: '120' } },
      { id: 0, kind: 'block-edit', uid: 2, was: TERMS, now: { ...TERMS, body: 'All now', title: 'Payment' } },
    ]);
  });

  it('asks which one when two rows of the sheet have that text', () => {
    const twice: ProposalSheet = { ...ON_SHEET, lines: [...PAINTING, { ...WALLS, uid: 3 }] };
    expect(() => changeWaiting({ change: [{ row: 'Walls', price: 1 }] }, [], twice)).toThrowError(
      'Change 1: 2 rows on the sheet are «Walls» and a change cannot say which one: the person changes it by hand on the sheet.',
    );
  });

  it('a row whose change waits is named by its text on the sheet too, and the change goes on from what that one proposes', () => {
    const renamed = over({ row: 'Walls', description: 'Ceiling walls' }).edits.map((edit) => ({ ...edit, id: 7 }));
    expect(changeWaiting({ change: [{ row: 'Walls', quantity: 3 }] }, renamed, ON_SHEET).edits).toEqual([{ id: 7, kind: 'edit', was: WALLS, now: { ...WALLS, description: 'Ceiling walls', quantity: '3' } }]);
    expect(over({ row: 'Walls', remove: true }, { row: 'Walls', quantity: 3 }).edits).toEqual([{ id: 0, kind: 'edit', was: WALLS, now: { ...WALLS, quantity: '3' } }]);
  });

  it('a block whose change waits is named by its title on the sheet too, and the change goes on from what that one proposes', () => {
    const retitled = over({ block: 'Terms', title: 'Payment' }).edits.map((edit) => ({ ...edit, id: 7 }));
    expect(changeWaiting({ change: [{ block: 'Terms', body: 'All now' }] }, retitled, ON_SHEET).edits).toEqual([{ id: 7, kind: 'block-edit', uid: 2, was: TERMS, now: { ...TERMS, title: 'Payment', body: 'All now' } }]);
    expect(over({ block: 'Terms', remove: true }, { block: 'Terms', body: 'All now' }).edits).toEqual([{ id: 0, kind: 'block-edit', uid: 2, was: TERMS, now: { ...TERMS, body: 'All now' } }]);
  });

  it('goes on from the change waiting over the row or the block it names, not from another one', () => {
    const first = over({ row: 'Painting', description: 'Paint job' }, { row: 'Walls', price: 120 }, { block: 'Notes', body: 'Ask first' }, { block: 'Terms', body: 'All now' });
    const { edits } = changeWaiting({ change: [{ row: 'Walls', quantity: 3 }, { block: 'Terms', title: 'Payment' }] }, first.edits, ON_SHEET);
    expect(edits.map((edit) => (edit as RowEdit | BlockEdit).now)).toEqual([
      { ...PAINTING[0], description: 'Paint job' },
      { ...WALLS, price: '120', quantity: '3' },
      { ...NOTES, body: 'Ask first' },
      { ...TERMS, title: 'Payment', body: 'All now' },
    ]);
  });

  it.each([
    ['rows', { row: 'Painting', description: 'Walls' }, { row: 'Walls', quantity: 3 }, '«Walls»'],
    ['blocks', { block: 'Notes', title: 'Terms' }, { block: 'Terms', body: 'All now' }, '«Terms»'],
  ])('asks which one when two %s have that text, one on the sheet and the other as a change waiting leaves it', (what, rename, asked, name) => {
    expect(() => over(rename, asked)).toThrowError(`Change 2: 2 ${what} on the sheet are ${name} and a change cannot say which one`);
  });
});

describe('changeWaiting: the blocks waiting', () => {
  it('changes a block named by its title, or by its first line when it has none', () => {
    const { waiting, changed } = change({ block: 'closing NOTE', body: 'Thank you' }, { block: 'Scope of the work', title: 'Scope' });
    expect(waiting[1]).toEqual({ ...CLOSING, block: { ...CLOSING.block, body: 'Thank you' } });
    expect(waiting[2]).toEqual({ ...UNTITLED, block: { ...UNTITLED.block, title: 'Scope' } });
    expect(changed.map((said) => said.target)).toEqual(['block', 'block']);
  });

  it('takes a waiting block off', () => {
    const { waiting, changed } = change({ block: 'Closing note', remove: true });
    expect(waiting.map((proposal) => proposal.id)).toEqual([1, 3, 4]);
    expect(changed).toEqual([{ target: 'block', was: 'Closing note', removed: true }]);
  });
});

describe('changeWaiting: what it cannot do', () => {
  it('leaves everything as it is without changes', () => {
    expect(changeWaiting({ rows: [] }, WAITING, SHEET)).toEqual({ waiting: WAITING, changed: [], edits: [] });
  });

  it('names what waits and what is on the sheet when the row or the block named is in neither', () => {
    expect(() => change({ row: 'Ceiling', price: 9 })).toThrowError(
      'Change 1: no row waiting or on the sheet is «Ceiling»; the rows waiting: «Development», «Hour of work», «Billed by the hour», «Hosting»; the rows on the sheet: «Painting», «Walls». Ask the person which row they mean.',
    );
    expect(() => changeWaiting({ change: [{ block: 'Closing note', remove: true }] }, [], ON_SHEET)).toThrowError(
      'Change 1: no block waiting or on the sheet is «Closing note»; the blocks waiting: none; the blocks on the sheet: «Terms», «Notes». Ask the person which block they mean.',
    );
  });

  it('asks which one when two waiting rows have that text', () => {
    const twice: Proposal = { ...IMPORTED, id: 5 };
    expect(() => changeWaiting({ change: [{ row: 'Hosting', price: 1 }] }, [IMPORTED, twice], SHEET)).toThrowError(
      'Change 1: 2 rows waiting are «Hosting» and a change cannot say which one: the person changes it by hand on the sheet.',
    );
  });

  it('keeps what the model sends as null, which is a value not given', () => {
    const { waiting } = changeWaiting({ change: [{ row: 'Hour of work', price: 45, quantity: null, tax_rate: null, description: null }, { block: 'Closing note', body: 'Thank you', title: null }] }, WAITING, { ...SHEET, defaultRate: '10' });
    expect(linesOf(waiting)[1]).toEqual([2, 'Hour of work', '10', '45', '21']);
    expect(waiting[1]).toEqual({ ...CLOSING, block: { ...CLOSING.block, body: 'Thank you' } });
  });

  it.each([
    [{ change: 'Hosting' }, 'change is not a list'],
    [{ change: ['Hosting'] }, 'Change 1 is not an object'],
    [{ change: [{ price: 5 }] }, 'Change 1 names no row and no block'],
    [{ change: [{ row: 'Hosting', block: 'Closing note', remove: true }] }, 'Change 1 names a row and a block'],
    [{ change: [{ row: 'Hosting' }] }, 'Change 1 («Hosting») says nothing to change in an item: give its new description, quantity, price or tax_rate, or remove.'],
    [{ change: [{ row: 'Hosting', price: null }] }, 'Change 1 («Hosting») says nothing to change in an item'],
    [{ change: [{ row: 'Hosting', title: 'Server' }] }, 'Change 1 («Hosting») says nothing to change in an item'],
    [{ change: [{ row: 'Development', price: 9 }] }, 'Change 1 («Development») says nothing to change in a section: give its new description, or remove.'],
    [{ change: [{ row: 'Billed by the hour', quantity: 2 }] }, 'Change 1 («Billed by the hour») says nothing to change in a note'],
    [{ change: [{ block: 'Closing note', price: 9 }] }, 'Change 1 («Closing note») says nothing to change in a block: give its new title or body, or remove.'],
    [{ change: [{ block: 'Closing note', title: 'Thanks' }, { block: 'Closing note', remove: true }] }, 'Change 2: no block waiting or on the sheet is «Closing note»; the blocks waiting: «Thanks», «Scope of the work»; the blocks on the sheet: none. Ask the person which block they mean.'],
    [{ change: [{ row: 'Hosting', price: 'cheap' }] }, 'Change 1 («Hosting»): the price «cheap» is not an amount in EUR'],
    [{ change: [{ row: 'Hosting', quantity: 0 }] }, 'Change 1 («Hosting»): the quantity «0» is not a number above zero'],
    [{ change: [{ row: 'Hosting', tax_rate: 'reduced' }] }, 'Change 1 («Hosting»): the tax rate «reduced» is not a percentage'],
    [{ change: [{ row: 'Hosting', description: ' ' }] }, 'Change 1 («Hosting») has no description'],
    [{ change: [{ block: 'Closing note', body: ' ' }] }, 'Change 1 («Closing note») has no text'],
  ])('refuses %j, saying why in English for the model to ask', (args, why) => {
    expect(() => changeWaiting(args, WAITING, SHEET)).toThrowError(why);
  });
});
