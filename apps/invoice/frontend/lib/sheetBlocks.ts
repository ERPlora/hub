// The blocks of a sheet being written, in their order, with the mark of where the table and its totals stand: what «+»
// inserts, «⋮» moves, duplicates and removes, and what the command takes. Each block carries a `uid` of the sheet's
// own that survives moving and removing the others.
import type { BlockIn, BlockOut } from '../../../../frontend/generated/operation-types/invoice';

export type FreeKind = 'text' | 'annex';
export type FreeSheetBlock = { uid: number; kind: FreeKind; title: string; body: string };
export type SheetBlock = { uid: number; kind: 'lines' } | FreeSheetBlock;

export const isFreeBlock = (block: SheetBlock): block is FreeSheetBlock => block.kind !== 'lines';

const nextUid = (list: readonly SheetBlock[]): number => Math.max(0, ...list.map((block) => block.uid)) + 1;

/** A document's blocks on its sheet; without the mark, the table goes first, as the server prints it. */
export function sheetBlocksOf(blocks: readonly BlockOut[]): SheetBlock[] {
  const list: SheetBlock[] = blocks.map((block, index) =>
    block.kind === 'lines' ? { uid: index + 1, kind: 'lines' } : { uid: index + 1, kind: block.kind, title: block.title, body: block.body },
  );
  return list.some((block) => block.kind === 'lines') ? list : [{ uid: nextUid(list), kind: 'lines' }, ...list];
}

/** The blocks as the command takes them: none at all when the sheet has no free block. */
export function blocksPayload(list: readonly SheetBlock[]): BlockIn[] {
  if (!list.some(isFreeBlock)) return [];
  return list.map((block) => (isFreeBlock(block) ? { kind: block.kind, title: block.title.trim(), body: block.body.trim() } : { kind: 'lines' }));
}

export function newBlock(list: readonly SheetBlock[], block: { kind: FreeKind; title?: string; body?: string }): FreeSheetBlock {
  return { uid: nextUid(list), kind: block.kind, title: block.title ?? '', body: block.body ?? '' };
}

/** `items` with the one at `from` taken to `to`. */
export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const out = [...items];
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item);
  return out;
}

/** The block `uid` moved `delta` places (−1 up, +1 down), the table counting as one more; at an end it stays. */
export function moveBlock(list: readonly SheetBlock[], uid: number, delta: number): SheetBlock[] {
  const from = list.findIndex((block) => block.uid === uid);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= list.length) return [...list];
  return moved(list, from, to);
}

export function insertBlock(list: readonly SheetBlock[], at: number, block: SheetBlock): SheetBlock[] {
  return [...list.slice(0, at), block, ...list.slice(at)];
}

/** A copy of the free block `uid` right under it; the table is never copied. */
export function duplicateBlock(list: readonly SheetBlock[], uid: number): SheetBlock[] {
  const index = list.findIndex((block) => block.uid === uid);
  const block = list[index];
  if (!block || !isFreeBlock(block)) return [...list];
  return insertBlock(list, index + 1, { ...block, uid: nextUid(list) });
}

/** The list without the free block `uid`, and where it stood to put it back; `null` for the table. */
export function removeBlock(list: readonly SheetBlock[], uid: number): { list: SheetBlock[]; index: number; block: FreeSheetBlock } | null {
  const index = list.findIndex((block) => block.uid === uid);
  const block = list[index];
  if (!block || !isFreeBlock(block)) return null;
  return { list: list.filter((kept) => kept.uid !== uid), index, block };
}

export function restoreBlock(list: readonly SheetBlock[], index: number, block: SheetBlock): SheetBlock[] {
  return insertBlock(list, Math.min(index, list.length), block);
}

/** Where the footnote stands among the blocks: under those after the totals, above the first annex after them. */
export function footNoteAt(list: readonly SheetBlock[]): number {
  const mark = list.findIndex((block) => block.kind === 'lines');
  const annex = list.findIndex((block, index) => index > mark && block.kind === 'annex');
  return annex === -1 ? list.length : annex;
}

/** The free blocks without any text: the server refuses them. */
export function emptyBlockUids(list: readonly SheetBlock[]): number[] {
  return list.filter((block) => isFreeBlock(block) && block.body.trim() === '').map((block) => block.uid);
}

/** The keys of a reordered group's own items in their new order: `children` are the keys of what it paints, in its
 *  order, the fixed ones (a subtotal, the footnote) among them. */
export function droppedOrder(children: readonly string[], drop: { from: number; to: number }, real: (key: string) => boolean): string[] {
  return moved(children, drop.from, drop.to).filter(real);
}
