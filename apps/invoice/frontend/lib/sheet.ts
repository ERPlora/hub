// The free blocks of a document, each above the table or under the totals by where the `lines` mark stands in its list.
import type { DocumentBlockOut } from '../operations/fields';

export type FreeBlock = Exclude<DocumentBlockOut, { kind: 'lines' }>;

const isFree = (block: DocumentBlockOut): block is FreeBlock => block.kind !== 'lines';

export function splitBlocks(blocks: readonly DocumentBlockOut[]): { before: FreeBlock[]; after: FreeBlock[] } {
  const mark = blocks.findIndex((block) => block.kind === 'lines');
  if (mark === -1) return { before: [], after: blocks.filter(isFree) };
  return { before: blocks.slice(0, mark).filter(isFree), after: blocks.slice(mark + 1).filter(isFree) };
}
