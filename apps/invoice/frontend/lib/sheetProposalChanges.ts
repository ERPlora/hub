// What the person asks to change or take off of what the assistant proposed and still waits on the sheet («remove the
// closing note», «raise the hourly price to 45 €»), read from the tool's `change` and made on the waiting proposals in
// their order. A row is named by its text and a block by its title, or its first line; what is already accepted is the
// document and changes by hand, so only what waits is found. What it cannot read throws an Error in English, which the
// model hears and asks the person about.
import type { DraftLine } from '../components/lines';
import type { FreeSheetBlock } from './sheetBlocks';
import { type Args, listOf, objectAt, priceOf, type Proposal, type ProposalSheet, quantityOf, rateOf, words } from './sheetProposals';

type RowsProposal = Extract<Proposal, { kind: 'rows' }>;
type BlockProposal = Extract<Proposal, { kind: 'block' }>;

/** One change made: a row or a block taken off, or how it is now (a row with its proposal, for its amount). */
export type Changed =
  | { target: 'row' | 'block'; was: string; removed: true }
  | { target: 'row'; was: string; rows: RowsProposal; uid: number }
  | { target: 'block'; was: string; block: BlockProposal };

const same = (name: string) => (text: string) => text.trim().toLowerCase() === name.toLowerCase();
const blockName = ({ block }: BlockProposal) => block.title || block.body.split('\n')[0].trim();
const quoted = (names: string[]) => names.map((name) => `«${name}»`).join(', ');
/** A model may send null for what it does not say: that is a value not given, as one left out. */
const given = (value: unknown) => value !== undefined && value !== null;

/** What a change may give each thing waiting. */
const TAKES = { item: ['description', 'quantity', 'price', 'tax_rate'], section: ['description'], note: ['description'], block: ['title', 'body'] };

/** Refuses a change that gives nothing `kind` takes, so the model never hears as changed what stayed as it was. */
function taken(entry: Args, kind: keyof typeof TAKES, at: string): void {
  if (TAKES[kind].some((key) => given(entry[key]))) return;
  const article = kind === 'item' ? 'an' : 'a';
  throw new Error(`${at} says nothing to change in ${article} ${kind}: give its new ${TAKES[kind].join(', ').replace(/, ([^,]*)$/, ' or $1')}, or remove.`);
}

function rowsWaiting(waiting: readonly Proposal[]) {
  return waiting.flatMap((proposal) => (proposal.kind === 'rows' ? proposal.lines.map((line) => ({ proposal, line })) : []));
}

function blocksWaiting(waiting: readonly Proposal[]): BlockProposal[] {
  return waiting.filter((proposal): proposal is BlockProposal => proposal.kind === 'block');
}

/** One change asked: its entry, its number in the list and the sheet it is made on. */
interface Step {
  entry: Args;
  n: number;
  sheet: ProposalSheet;
}

/** What a change looks for: `name`, among the `all` waiting of `what` (row or block). */
interface Wanted {
  name: string;
  all: string[];
  what: 'row' | 'block';
  at: string;
}

/** The only one of `found` that is the one wanted, or an Error that says what waits. */
function onlyOne<T>(found: T[], { name, all, what, at }: Wanted): T {
  if (found.length === 1) return found[0];
  if (found.length > 1) throw new Error(`${at}: ${found.length} ${what}s waiting are «${name}» and a change cannot say which one: the person changes it by hand on the sheet.`);
  const waits = all.length ? `the ${what}s waiting: ${quoted(all)}` : 'none waits';
  throw new Error(`${at}: no ${what} waiting is «${name}»; ${waits}. What the person already accepted is changed by hand on the sheet.`);
}

function changedLine(line: DraftLine, { entry, sheet }: Step, at: string): DraftLine {
  taken(entry, line.kind, at);
  const description = given(entry.description) ? words(entry.description) : line.description;
  if (!description) throw new Error(`${at} has no description: ask the person what it says.`);
  const kept = { ...line, description };
  if (line.kind !== 'item') return kept;
  return {
    ...kept,
    quantity: given(entry.quantity) ? quantityOf(entry, at, sheet.locale) : line.quantity,
    price: given(entry.price) ? priceOf(entry, at, sheet) : line.price,
    taxRate: given(entry.tax_rate) ? rateOf(entry, at, sheet) : line.taxRate,
  };
}

function changedBlock(block: FreeSheetBlock, entry: Args, at: string): FreeSheetBlock {
  taken(entry, 'block', at);
  const body = given(entry.body) ? words(entry.body) : block.body;
  if (!body) throw new Error(`${at} has no text: ask the person what it says.`);
  return { ...block, title: given(entry.title) ? words(entry.title) : block.title, body };
}

function changeRow(waiting: Proposal[], step: Step): { waiting: Proposal[]; changed: Changed } {
  const { entry, n } = step;
  const name = words(entry.row);
  const all = rowsWaiting(waiting);
  const found = all.filter(({ line }) => same(name)(line.description));
  const { proposal, line } = onlyOne(found, { name, all: all.map(({ line }) => line.description.trim()), what: 'row', at: `Change ${n}` });
  const was = line.description.trim();
  const lines = entry.remove === true ? proposal.lines.filter((kept) => kept !== line) : proposal.lines.map((kept) => (kept === line ? changedLine(line, step, `Change ${n} («${was}»)`) : kept));
  const rows = { ...proposal, lines };
  const next = waiting.flatMap((kept) => (kept !== proposal ? [kept] : lines.length ? [rows] : []));
  return { waiting: next, changed: entry.remove === true ? { target: 'row', was, removed: true } : { target: 'row', was, rows, uid: line.uid } };
}

function changeBlock(waiting: Proposal[], { entry, n }: Step): { waiting: Proposal[]; changed: Changed } {
  const name = words(entry.block);
  const all = blocksWaiting(waiting);
  const proposal = onlyOne(all.filter((kept) => same(name)(blockName(kept))), { name, all: all.map(blockName), what: 'block', at: `Change ${n}` });
  const was = blockName(proposal);
  if (entry.remove === true) return { waiting: waiting.filter((kept) => kept !== proposal), changed: { target: 'block', was, removed: true } };
  const block = { ...proposal, block: changedBlock(proposal.block, entry, `Change ${n} («${was}»)`) };
  return { waiting: waiting.map((kept) => (kept === proposal ? block : kept)), changed: { target: 'block', was, block } };
}

/** Checks that `entry` names one row or one block. */
function checked(entry: Args, n: number): Args {
  const row = words(entry.row);
  const block = words(entry.block);
  if (!row && !block) throw new Error(`Change ${n} names no row and no block: say the text of the row or the title of the block.`);
  if (row && block) throw new Error(`Change ${n} names a row and a block: one change for each.`);
  return entry;
}

/** `waiting` with the changes `args` asks made in their order, and what each one did; throws an Error that says what it
 *  could not do, leaving `waiting` as it was. */
export function changeWaiting(args: Args, waiting: readonly Proposal[], sheet: ProposalSheet): { waiting: Proposal[]; changed: Changed[] } {
  const list = listOf(args, 'change');
  return list.reduce<{ waiting: Proposal[]; changed: Changed[] }>(
    (done, _, index) => {
      const step = { entry: checked(objectAt(list, index, 'Change'), index + 1), n: index + 1, sheet };
      const made = words(step.entry.row) ? changeRow(done.waiting, step) : changeBlock(done.waiting, step);
      return { waiting: made.waiting, changed: [...done.changed, made.changed] };
    },
    { waiting: [...waiting], changed: [] },
  );
}
