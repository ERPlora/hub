// What a quote's or a manual invoice's sheet says besides its lines and totals: whom it is addressed to and its free
// blocks, each above the table or under the totals by where the `lines` mark stands in its list.
import type { DocumentFact } from '../components/DocumentFacts.vue';
import type { DocumentBlockOut } from '../operations/fields';
import type { Translate } from '../composables/useT';

export type FreeBlock = Exclude<DocumentBlockOut, { kind: 'lines' }>;

const LABEL_LENGTH = 60;

const isFree = (block: DocumentBlockOut): block is FreeBlock => block.kind !== 'lines';

export function splitBlocks(blocks: readonly DocumentBlockOut[]): { before: FreeBlock[]; after: FreeBlock[] } {
  const mark = blocks.findIndex((block) => block.kind === 'lines');
  if (mark === -1) return { before: [], after: blocks.filter(isFree) };
  return { before: blocks.slice(0, mark).filter(isFree), after: blocks.slice(mark + 1).filter(isFree) };
}

/** The free blocks with their index in the document's list, the one a conversion names them by. */
export function freeBlocks(blocks: readonly DocumentBlockOut[]): { index: number; block: FreeBlock }[] {
  return blocks.flatMap((block, index) => (isFree(block) ? [{ index, block }] : []));
}

/** A block's name in a list: its title, or the start of its first line. */
export function blockLabel(block: FreeBlock): string {
  const title = block.title.trim();
  if (title) return title;
  const first = block.body.trim().split('\n')[0].trim();
  return first.length > LABEL_LENGTH ? `${first.slice(0, LABEL_LENGTH)}…` : first;
}

export function contactFacts(contact: string, t: Translate): DocumentFact[] {
  const name = contact.trim();
  return name ? [{ key: 'customer-contact', label: t('invoice.document.attention'), value: name }] : [];
}
