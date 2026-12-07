// What the person asks to change or take off («remove the closing note», «raise the hourly price to 45 €»), read from
// the tool's `change` and made in their order. A row is named by its text and a block by its title, or its first line.
// What still waits is changed as it waits; a row or a block already on the sheet, accepted or typed by hand, is not
// touched: the change waits over it as a proposal until the person accepts or undoes it (INVOICE-F42). What it cannot
// read throws an Error in English, which the model hears and asks the person about.
import type { DraftLine } from '../components/lines';
import { type FreeSheetBlock, isFreeBlock } from './sheetBlocks';
import { type Args, listOf, objectAt, priceOf, type Proposal, type ProposalSheet, quantityOf, rateOf, words } from './sheetProposals';
type RowsProposal = Extract<Proposal, { kind: 'rows' }>;
type BlockProposal = Extract<Proposal, { kind: 'block' }>;
export type RowEdit = Extract<Proposal, { kind: 'edit' }>;
export type BlockEdit = Extract<Proposal, { kind: 'block-edit' }>;

/** One change made: a row or a block taken off, or how it is now (a row with its proposal, for its amount). One made
 *  over what is already on the sheet (`over`) waits there until the person accepts it. */
export type Changed =
  | { target: 'row' | 'block'; was: string; removed: true }
  | { target: 'row'; was: string; rows: RowsProposal; uid: number }
  | { target: 'block'; was: string; block: BlockProposal }
  | { target: 'row' | 'block'; was: string; over: true; removed?: true };

const same = (name: string) => (text: string) => text.trim().toLowerCase() === name.toLowerCase();
/** What a block is named by: its title, or its first line when it has none. */
export const blockName = ({ block }: { block: FreeSheetBlock }) => block.title || block.body.split('\n')[0].trim();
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

/** What a change names: a row or a block, by its text, and which change of the list it is. */
interface Named {
  what: 'row' | 'block';
  name: string;
  at: string;
}

/** The one found, none, or an Error when there are several and a change cannot say which one. */
function one<T>(found: T[], { what, name, at }: Named, said: string): T | null {
  if (found.length > 1) throw new Error(`${at}: ${found.length} ${what}s ${said} are «${name}» and a change cannot say which one: the person changes it by hand on the sheet.`);
  return found[0] ?? null;
}

/** Says that nothing is named, neither waiting nor on the sheet, so the model asks the person which one they mean. */
function nowhere({ what, name, at }: Named, waiting: string[], sheet: string[]): never {
  const named = (names: string[]) => (names.length ? quoted(names) : 'none');
  throw new Error(
    `${at}: no ${what} waiting or on the sheet is «${name}»; the ${what}s waiting: ${named(waiting)}; the ${what}s on the sheet: ${named(sheet)}. Ask the person which ${what} they mean.`,
  );
}

/** Whether a proposal is a change waiting over a row or a block of the sheet. */
const isEdit = (proposal: Proposal) => proposal.kind === 'edit' || proposal.kind === 'block-edit';

/** What the changes made so far leave: what waits, edits over the sheet among them. */
interface Done {
  all: Proposal[];
  changed: Changed[];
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

function waitingRow(done: Done, step: Step, { proposal, line }: { proposal: RowsProposal; line: DraftLine }): Done {
  const { entry, n } = step;
  const was = line.description.trim();
  const lines = entry.remove === true ? proposal.lines.filter((kept) => kept !== line) : proposal.lines.map((kept) => (kept === line ? changedLine(line, step, `Change ${n} («${was}»)`) : kept));
  const rows = { ...proposal, lines };
  const next = done.all.flatMap((kept) => (kept !== proposal ? [kept] : lines.length ? [rows] : []));
  const changed: Changed = entry.remove === true ? { target: 'row', was, removed: true } : { target: 'row', was, rows, uid: line.uid };
  return { ...done, all: next, changed: [...done.changed, changed] };
}

/** A row or a block of the sheet a change names, with the change already waiting over it, if any. */
interface OnSheet<T, E> {
  own: T;
  earlier: E | null;
}

/** The row or the block of the sheet named by its text there or by the one a change waiting over it gives it, each one
 *  once: a later change goes on from the change waiting over it, so one change waits over each. */
function onSheet<T, E extends { was: T; now: T | null }>({ things, edits }: { things: readonly T[]; edits: readonly E[] }, matches: (thing: T) => boolean, named: Named): OnSheet<T, E> | null {
  const found = new Set([...things.filter(matches), ...edits.flatMap((edit) => (edit.now && matches(edit.now) ? [edit.was] : []))]);
  const own = one([...found], named, 'on the sheet');
  return own === null ? null : { own, earlier: edits.find((edit) => edit.was === own) ?? null };
}

/** The change over a row of the sheet, going on from the one already waiting over it (`earlier`). */
function editRow(done: Done, step: Step, { own, earlier }: OnSheet<DraftLine, RowEdit>): Done {
  const { entry, n } = step;
  const line = earlier?.now ?? own;
  const was = line.description.trim();
  const now = entry.remove === true ? null : changedLine(line, step, `Change ${n} («${was}»)`);
  const edit: RowEdit = { id: earlier?.id ?? 0, kind: 'edit', was: own, now };
  const changed: Changed = { target: 'row', was, over: true, ...(now ? {} : { removed: true }) };
  return { ...done, all: placed(done.all, earlier, edit), changed: [...done.changed, changed] };
}

function changeRow(done: Done, step: Step): Done {
  const { entry, n, sheet } = step;
  const named = { what: 'row', name: words(entry.row), at: `Change ${n}` } as const;
  const matches = ({ description }: DraftLine) => same(named.name)(description);
  const waiting = rowsWaiting(done.all);
  const found = one(waiting.filter(({ line }) => matches(line)), named, 'waiting');
  if (found) return waitingRow(done, step, found);
  const over = onSheet({ things: sheet.lines, edits: done.all.filter((edit): edit is RowEdit => edit.kind === 'edit') }, matches, named);
  if (over) return editRow(done, step, over);
  return nowhere(named, waiting.map(({ line }) => line.description.trim()), sheet.lines.map((line) => line.description.trim()));
}

function waitingBlock(done: Done, { entry, n }: Step, proposal: BlockProposal): Done {
  const was = blockName(proposal);
  if (entry.remove === true) return { ...done, all: done.all.filter((kept) => kept !== proposal), changed: [...done.changed, { target: 'block', was, removed: true }] };
  const block = { ...proposal, block: changedBlock(proposal.block, entry, `Change ${n} («${was}»)`) };
  return { ...done, all: done.all.map((kept) => (kept === proposal ? block : kept)), changed: [...done.changed, { target: 'block', was, block }] };
}

/** The change over a block of the sheet, going on from the one already waiting over it (`earlier`). */
function editBlock(done: Done, step: Step, { own, earlier }: OnSheet<FreeSheetBlock, BlockEdit>): Done {
  const { entry, n } = step;
  const block = earlier?.now ?? own;
  const was = blockName({ block });
  const now = entry.remove === true ? null : changedBlock(block, entry, `Change ${n} («${was}»)`);
  const edit: BlockEdit = { id: earlier?.id ?? 0, kind: 'block-edit', uid: own.uid, was: own, now };
  const changed: Changed = { target: 'block', was, over: true, ...(now ? {} : { removed: true }) };
  return { ...done, all: placed(done.all, earlier, edit), changed: [...done.changed, changed] };
}

function changeBlock(done: Done, step: Step): Done {
  const { entry, n, sheet } = step;
  const named = { what: 'block', name: words(entry.block), at: `Change ${n}` } as const;
  const waiting = blocksWaiting(done.all);
  const matches = (block: FreeSheetBlock) => same(named.name)(blockName({ block }));
  const found = one(waiting.filter(({ block }) => matches(block)), named, 'waiting');
  if (found) return waitingBlock(done, step, found);
  const over = onSheet({ things: sheet.blocks.filter(isFreeBlock), edits: done.all.filter((edit): edit is BlockEdit => edit.kind === 'block-edit') }, matches, named);
  if (over) return editBlock(done, step, over);
  return nowhere(named, waiting.map(blockName), sheet.blocks.filter(isFreeBlock).map((block) => blockName({ block })));
}

/** What waits with `edit` in `earlier`’s place, or added. */
function placed(all: Proposal[], earlier: Proposal | null, edit: Proposal): Proposal[] {
  return earlier ? all.map((kept) => (kept === earlier ? edit : kept)) : [...all, edit];
}

/** Checks that `entry` names one row or one block. */
function checked(entry: Args, n: number): Args {
  const row = words(entry.row);
  const block = words(entry.block);
  if (!row && !block) throw new Error(`Change ${n} names no row and no block: say the text of the row or the title of the block.`);
  if (row && block) throw new Error(`Change ${n} names a row and a block: one change for each.`);
  return entry;
}

/** `waiting` (the edits over the sheet among it) with the changes `args` asks made in their order: what still waits,
 *  the edits apart and what each change did. An edit with no id yet is new, and one changed again keeps its id. Throws an Error that says what it could not do, leaving everything as it was. */
export function changeWaiting(args: Args, waiting: readonly Proposal[], sheet: ProposalSheet): { waiting: Proposal[]; changed: Changed[]; edits: Proposal[] } {
  const list = listOf(args, 'change');
  const done = list.reduce<Done>(
    (before, _, index) => {
      const step = { entry: checked(objectAt(list, index, 'Change'), index + 1), n: index + 1, sheet };
      return words(step.entry.row) ? changeRow(before, step) : changeBlock(before, step);
    },
    { all: [...waiting], changed: [] },
  );
  return { waiting: done.all.filter((proposal) => !isEdit(proposal)), edits: done.all.filter(isEdit), changed: done.changed };
}
