// The free blocks of a document, each above the table or under the totals by where the `lines` mark stands in its list.
import type { BlockOut } from '../../../../frontend/generated/operation-types/invoice';

export type FreeBlock = Exclude<BlockOut, { kind: 'lines' }>;

const isFree = (block: BlockOut): block is FreeBlock => block.kind !== 'lines';

export function splitBlocks(blocks: readonly BlockOut[]): { before: FreeBlock[]; after: FreeBlock[] } {
  const mark = blocks.findIndex((block) => block.kind === 'lines');
  if (mark === -1) return { before: [], after: blocks.filter(isFree) };
  return { before: blocks.slice(0, mark).filter(isFree), after: blocks.slice(mark + 1).filter(isFree) };
}
