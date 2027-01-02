import { describe, expect, it } from 'vitest';

import {
  blocksPayload,
  droppedOrder,
  duplicateBlock,
  emptyBlockUids,
  footNoteAt,
  insertBlock,
  moveBlock,
  moved,
  newBlock,
  removeBlock,
  restoreBlock,
  type SheetBlock,
  sheetBlocksOf,
} from './sheetBlocks';

const LINES: SheetBlock = { uid: 1, kind: 'lines' };
const OBJECT: SheetBlock = { uid: 2, kind: 'text', title: 'Object', body: 'Move the shop' };
const EXCLUDED: SheetBlock = { uid: 3, kind: 'text', title: 'Not included', body: 'Hosting' };
const ANNEX: SheetBlock = { uid: 4, kind: 'annex', title: 'Annex', body: 'Report' };

const uids = (list: readonly SheetBlock[]) => list.map((block) => block.uid);

describe('sheetBlocksOf', () => {
  it('keeps the blocks in their order, each with its own uid', () => {
    const list = sheetBlocksOf([{ kind: 'text', title: 'Object', body: 'Move' }, { kind: 'lines', title: '', body: '' }, { kind: 'annex', title: 'A', body: 'B' }]);
    expect(list.map((block) => block.kind)).toEqual(['text', 'lines', 'annex']);
    expect(new Set(uids(list)).size).toBe(3);
  });

  it('puts the table first when the document marks none, as the server prints it', () => {
    expect(sheetBlocksOf([]).map((block) => block.kind)).toEqual(['lines']);
    expect(sheetBlocksOf([{ kind: 'text', title: '', body: 'After' }]).map((block) => block.kind)).toEqual(['lines', 'text']);
  });
});

describe('blocksPayload', () => {
  it('sends nothing when the sheet has no free block', () => {
    expect(blocksPayload([LINES])).toEqual([]);
  });

  it('sends every block in its order with the mark of the table, its texts trimmed', () => {
    const typed: SheetBlock = { uid: 9, kind: 'text', title: '  Object ', body: '\nLine one\nLine two  \n' };
    expect(blocksPayload([typed, LINES, ANNEX])).toEqual([
      { kind: 'text', title: 'Object', body: 'Line one\nLine two' },
      { kind: 'lines' },
      { kind: 'annex', title: 'Annex', body: 'Report' },
    ]);
  });
});

describe('moving, inserting, duplicating and removing', () => {
  const list = [OBJECT, LINES, EXCLUDED, ANNEX];

  it('moves a block one place up or down, across the table too, and never past an end', () => {
    expect(uids(moveBlock(list, 3, -1))).toEqual([2, 3, 1, 4]);
    expect(uids(moveBlock(list, 2, 1))).toEqual([1, 2, 3, 4]);
    expect(uids(moveBlock(list, 2, -1))).toEqual([2, 1, 3, 4]);
    expect(uids(moveBlock(list, 4, 1))).toEqual([2, 1, 3, 4]);
  });

  it('inserts a block where its «+» stands', () => {
    const made = newBlock(list, { kind: 'text', title: 'Payment', body: 'Transfer' });
    expect(made).toEqual({ uid: 5, kind: 'text', title: 'Payment', body: 'Transfer' });
    expect(uids(insertBlock(list, 0, made))).toEqual([5, 2, 1, 3, 4]);
    expect(uids(insertBlock(list, 4, made))).toEqual([2, 1, 3, 4, 5]);
  });

  it('duplicates a block right under it, with a uid of its own', () => {
    const copy = duplicateBlock(list, 3);
    expect(uids(copy)).toEqual([2, 1, 3, 5, 4]);
    expect(copy[3]).toEqual({ ...EXCLUDED, uid: 5 });
  });

  it('removes a block and puts it back where it was', () => {
    const removed = removeBlock(list, 3);
    expect(removed && uids(removed.list)).toEqual([2, 1, 4]);
    expect(removed && uids(restoreBlock(removed.list, removed.index, removed.block))).toEqual([2, 1, 3, 4]);
  });

  it('never removes nor duplicates the table', () => {
    expect(removeBlock(list, 1)).toBeNull();
    expect(duplicateBlock(list, 1)).toEqual(list);
  });
});

describe('footNoteAt', () => {
  it('stands under the blocks after the totals and above the first annex after them, as on paper', () => {
    expect(footNoteAt([OBJECT, LINES, EXCLUDED, ANNEX])).toBe(3);
    expect(footNoteAt([ANNEX, LINES, EXCLUDED])).toBe(3);
    expect(footNoteAt([LINES])).toBe(1);
  });
});

describe('emptyBlockUids', () => {
  it('names the free blocks without text', () => {
    expect(emptyBlockUids([LINES, { ...OBJECT, body: '  \n' }, EXCLUDED])).toEqual([2]);
  });
});

describe('moved and droppedOrder', () => {
  it('moves one item from one place to another', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moved(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('gives the real items of a dropped group in their new order, leaving out the fixed ones painted among them', () => {
    const children = ['r1', 'r2', 'sub-1', 'r3'];
    expect(droppedOrder(children, { from: 3, to: 1 }, (key) => !key.startsWith('sub-'))).toEqual(['r1', 'r3', 'r2']);
    expect(droppedOrder(children, { from: 0, to: 3 }, (key) => !key.startsWith('sub-'))).toEqual(['r2', 'r3', 'r1']);
  });
});
