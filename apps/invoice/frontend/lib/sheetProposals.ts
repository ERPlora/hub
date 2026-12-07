// What the assistant proposes on an open sheet (INVOICE-F40), read from its tool's arguments as the sheet types it: rows
// for the table (items, sections and notes, at the end of a section or of the table), free blocks (above the table,
// under the totals, or an annex at the end) and, on a quote, who it is for (INVOICE-F41). What it cannot read throws an
// Error in English, which the model hears and asks the person about. Accepted, a proposal takes its place on the sheet
// with uids of its own. A change the person asks over a row or a block already on the sheet waits the same way over it
// (INVOICE-F42).
import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { DraftLine } from '../components/lines';
import { centsFromAmount, type Money, typedRate } from './format';
import { typed } from './quote';
import { type FreeKind, type FreeSheetBlock, insertBlock, newBlock, type SheetBlock } from './sheetBlocks';
import { QUANTITY, RATE } from './sheetFigures';

export type BlockPlace = 'before' | 'after' | 'end';
export interface ProposedRows {
  /** The section they go at the end of; none, the end of the table. */
  section: number | null;
  lines: DraftLine[];
}
export interface ProposedBlock {
  place: BlockPlace;
  block: FreeSheetBlock;
}
/** Who the document is for, as it says it: blanks for what it does not say. */
export interface ProposedCustomer {
  name: string;
  taxId: string;
  address: string;
  attention: string;
}

/** A customer proposed, with the card of Customers they are, if only one fits. */
export interface ProposedParty {
  customer: ProposedCustomer;
  card: CustomerSnapshot | null;
}

/** A change over a row of the sheet: what stands in its place, or nothing when it is taken off. */
export interface SheetEdit {
  was: DraftLine;
  now: DraftLine | null;
}

/** A change over a free block of the sheet, by its uid. */
export interface SheetBlockEdit {
  uid: number;
  was: FreeSheetBlock;
  now: FreeSheetBlock | null;
}

/** A proposal waiting on the sheet for the person to accept or undo it. One that edits has no id until it waits. */
export type Proposal =
  | ({ id: number; kind: 'rows' } & ProposedRows)
  | ({ id: number; kind: 'block' } & ProposedBlock)
  | ({ id: number; kind: 'customer' } & ProposedParty)
  | ({ id: number; kind: 'edit' } & SheetEdit)
  | ({ id: number; kind: 'block-edit' } & SheetBlockEdit);

/** What the sheet is now, to read a proposal against. */
export interface ProposalSheet {
  lines: readonly DraftLine[];
  blocks: readonly SheetBlock[];
  money?: Money;
  locale: string;
  /** The rate a new item starts at, as typed; blank while the business’s general rate is not known. */
  defaultRate: string;
  /** The payment terms «+» inserts on a quote; none on an invoice, which says its payment in its head. */
  payment?: { title: string; body: string };
  /** A quote's: its customer may be proposed. An invoice names its recipient whole in its head. */
  takesCustomer?: boolean;
}

export type Args = Record<string, unknown>;
const ROW_KINDS: readonly string[] = ['item', 'section', 'note'];
const BLOCK_KINDS: readonly string[] = ['text', 'payment', 'annex'];

export const words = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const given = (value: unknown): value is number | string => typeof value === 'number' || (typeof value === 'string' && value.trim() !== '');

export function listOf(args: Args, key: string): unknown[] {
  const value = args[key] ?? [];
  if (!Array.isArray(value)) throw new Error(`${key} is not a list.`);
  return value;
}

export function objectAt(list: unknown[], index: number, what: string): Args {
  const value = list[index];
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${what} ${index + 1} is not an object.`);
  return value as Args;
}

/** An item's quantity as the sheet types it; `at` names the row in what the model hears. */
export function quantityOf(row: Args, at: string, locale: string): string {
  const text = String(row.quantity ?? 1).trim();
  const value = Number(text.replace(',', '.'));
  if (!QUANTITY.test(text) || value <= 0) throw new Error(`${at}: the quantity «${text}» is not a number above zero with up to three decimals: ask the person.`);
  return typed(value, locale, 3);
}

/** An item's unit price as the sheet types it, in the business's money. */
export function priceOf(row: Args, at: string, sheet: ProposalSheet): string {
  const money = sheet.money;
  if (!money) throw new Error('The business’s currency is not known yet: try again in a moment.');
  if (!given(row.price)) throw new Error(`${at} has no price: ask the person how much it costs.`);
  const cents = centsFromAmount(String(row.price).trim(), money);
  if (cents === undefined) {
    throw new Error(`${at}: the price «${row.price}» is not an amount in ${money.currency} with up to ${money.decimals} decimals: ask the person.`);
  }
  return typed(cents / 10 ** money.decimals, sheet.locale, money.decimals);
}

/** An item's tax rate as the sheet types it: the business's general rate when not said. */
export function rateOf(row: Args, at: string, sheet: ProposalSheet): string {
  if (!given(row.tax_rate)) {
    if (sheet.defaultRate) return sheet.defaultRate;
    throw new Error(`${at} has no tax rate and the business’s general rate is not known: ask the person which rate applies.`);
  }
  const text = String(row.tax_rate).trim();
  if (!RATE.test(text)) throw new Error(`${at}: the tax rate «${text}» is not a percentage with up to two decimals: ask the person.`);
  return typedRate(text.replace(',', '.'), sheet.locale);
}

function rowOf(row: Args, n: number, sheet: ProposalSheet): DraftLine {
  const kind = row.kind ?? 'item';
  if (typeof kind !== 'string' || !ROW_KINDS.includes(kind)) throw new Error(`Row ${n}: «${String(kind)}» is not item, section or note.`);
  const description = words(row.description);
  if (!description) throw new Error(`Row ${n} has no description: ask the person what it says.`);
  const line = { uid: n, kind: kind as DraftLine['kind'], description, quantity: '', price: '', taxRate: '' };
  if (kind !== 'item') return line;
  const at = `Row ${n}`;
  return { ...line, quantity: quantityOf(row, at, sheet.locale), price: priceOf(row, at, sheet), taxRate: rateOf(row, at, sheet) };
}

function sectionNamed(name: string, lines: readonly DraftLine[]): number {
  const sections = lines.filter((line) => line.kind === 'section');
  const found = sections.find((line) => line.description.trim().toLowerCase() === name.toLowerCase());
  if (found) return found.uid;
  const named = sections.length ? `its sections: ${sections.map((line) => `«${line.description.trim()}»`).join(', ')}` : 'it has none';
  throw new Error(`There is no section «${name}» on the sheet; ${named}. Ask the person where it goes.`);
}

function rowsOf(args: Args, sheet: ProposalSheet): ProposedRows | null {
  const rows = listOf(args, 'rows');
  if (!rows.length) return null;
  const lines = rows.map((_, index) => rowOf(objectAt(rows, index, 'Row'), index + 1, sheet));
  const name = words(args.section);
  return { section: name ? sectionNamed(name, sheet.lines) : null, lines };
}

function placeOf(block: Args, n: number, kind: FreeKind): BlockPlace {
  if (kind === 'annex') return 'end';
  const place = block.place ?? 'after';
  if (place !== 'before' && place !== 'after') throw new Error(`Block ${n}: «${String(place)}» is not before or after.`);
  return place;
}

/** The payment terms a payment block starts with; none for another kind. */
function paymentOf(kind: string, sheet: ProposalSheet): ProposalSheet['payment'] {
  if (kind !== 'payment') return undefined;
  if (!sheet.payment) throw new Error('An invoice says how it is paid in its head: it has no payment terms block.');
  return sheet.payment;
}

function bodyOf(block: Args, n: number, payment: ProposalSheet['payment']): string {
  const body = words(block.body) || (payment?.body.trim() ?? '');
  if (body) return body;
  const why = payment ? 'the business has no payment details; ask the person what the terms say' : 'ask the person what it says';
  throw new Error(`Block ${n} has no text: ${why}.`);
}

function blockOf(block: Args, n: number, sheet: ProposalSheet): ProposedBlock {
  const kind = block.kind ?? 'text';
  if (typeof kind !== 'string' || !BLOCK_KINDS.includes(kind)) throw new Error(`Block ${n}: «${String(kind)}» is not text, payment or annex.`);
  const payment = paymentOf(kind, sheet);
  const free: FreeKind = kind === 'annex' ? 'annex' : 'text';
  const title = words(block.title) || (payment?.title ?? '');
  return { place: placeOf(block, n, free), block: { uid: 0, kind: free, title, body: bodyOf(block, n, payment) } };
}

function customerOf(args: Args, sheet: ProposalSheet): ProposedCustomer | null {
  if (args.customer === undefined || args.customer === null) return null;
  if (typeof args.customer !== 'object' || Array.isArray(args.customer)) throw new Error('customer is not an object.');
  const customer = args.customer as Args;
  if (!sheet.takesCustomer) throw new Error('Here only a quote’s customer can be proposed: the person names this invoice’s recipient in its head.');
  const name = words(customer.name);
  if (!name) throw new Error('The customer has no name: ask the person who the document is for.');
  return { name, taxId: words(customer.tax_id), address: words(customer.address), attention: words(customer.attention) };
}

/** The rows, the blocks and the customer `args` propose on `sheet`; throws an Error that says what it could not read. */
export function readProposal(args: Args, sheet: ProposalSheet): { rows: ProposedRows | null; blocks: ProposedBlock[]; customer: ProposedCustomer | null } {
  const customer = customerOf(args, sheet);
  const rows = rowsOf(args, sheet);
  const list = listOf(args, 'blocks');
  const blocks = list.map((_, index) => blockOf(objectAt(list, index, 'Block'), index + 1, sheet));
  if (!rows && !blocks.length && !customer && !listOf(args, 'change').length) throw new Error('Nothing to propose: give rows, blocks, the customer or changes.');
  return { rows, blocks, customer };
}

/** Where rows go: right under the last row of the section `section`, or at the end of the table. */
export function rowsAt(lines: readonly DraftLine[], section: number | null): number {
  const start = lines.findIndex((line) => line.uid === section && line.kind === 'section');
  if (start === -1) return lines.length;
  const next = lines.findIndex((line, index) => index > start && line.kind === 'section');
  return next === -1 ? lines.length : next;
}

/** The section a row at `at` falls in: the last one above it. */
export function sectionOf(lines: readonly DraftLine[], at: number): DraftLine | null {
  return lines.slice(0, at).findLast((line) => line.kind === 'section') ?? null;
}

/** The rows with `proposed` accepted at its place, each with a uid of the sheet’s. */
export function withRows(lines: readonly DraftLine[], proposed: ProposedRows): DraftLine[] {
  const first = Math.max(0, ...lines.map((line) => line.uid)) + 1;
  const added = proposed.lines.map((line, index) => ({ ...line, uid: first + index }));
  const at = rowsAt(lines, proposed.section);
  return [...lines.slice(0, at), ...added, ...lines.slice(at)];
}

/** `lines` with the row an edit takes off gone and, when it gives a row in its place, that row where it stood. */
export function withEdit(lines: readonly DraftLine[], { was, now }: SheetEdit): DraftLine[] {
  const kept = lines.filter((line) => line !== was);
  if (now) kept.splice(lines.indexOf(was), 0, now);
  return kept;
}

/** The blocks with an edit made: its block changed in its place, or gone. */
export function withBlockEdit(list: readonly SheetBlock[], { was, now }: SheetBlockEdit): SheetBlock[] {
  return list.flatMap((block) => (block !== was ? [block] : now ? [now] : []));
}

/** The rows or the blocks of the sheet before and after it changed. */
interface Moved<T> {
  before: readonly T[];
  now: readonly T[];
}

/** Where `was` stands once its list went from `before` to `now`: itself while it is there; when the sheet was loaded again
 *  (as after «Save»: as many, each in its place), the one now in its place if `same` says it is it; else nowhere. */
function standing<T, U extends T>(was: U, { before, now }: Moved<T>, same: (there: T) => there is U): U | null {
  if (now.includes(was)) return was;
  const there = now.length === before.length ? now[before.indexOf(was)] : undefined;
  return there !== undefined && same(there) ? there : null;
}

/** What a change gives (`now`), laid over `there`, the one a load of the sheet put in the place of `old`: what it does
 *  not change, its uid among it, is `there`’s. */
function onto<T extends object>(now: T, old: T, there: T): T {
  const kept = (key: keyof T) => (now[key] === old[key] ? there[key] : now[key]);
  return Object.fromEntries((Object.keys(now) as (keyof T)[]).map((key) => [key, kept(key)])) as T;
}

/** `waiting` once the rows of the sheet went from `before` to `now`: each change over a row stays over it, or over the
 *  row a load of the sheet put in its place; one whose row was taken off goes with it. */
export function overRows(waiting: readonly Proposal[], rows: Moved<DraftLine>): Proposal[] {
  return waiting.flatMap((proposal): Proposal[] => {
    if (proposal.kind !== 'edit') return [proposal];
    const { kind, description } = proposal.was;
    const was = standing(proposal.was, rows, (there): there is DraftLine => there.kind === kind && there.description.trim() === description.trim());
    return was ? [{ ...proposal, was, now: proposal.now && onto(proposal.now, proposal.was, was) }] : [];
  });
}

/** `waiting` once the blocks of the sheet went from `before` to `now`, as `overRows` does with the rows. */
export function overBlocks(waiting: readonly Proposal[], blocks: Moved<SheetBlock>): Proposal[] {
  return waiting.flatMap((proposal): Proposal[] => {
    if (proposal.kind !== 'block-edit') return [proposal];
    const { kind, title, body } = proposal.was;
    const same = (there: SheetBlock): there is FreeSheetBlock => there.kind === kind && there.title.trim() === title.trim() && there.body.trim() === body.trim();
    const was = standing(proposal.was, blocks, same);
    return was ? [{ ...proposal, uid: was.uid, was, now: proposal.now && onto(proposal.now, proposal.was, was) }] : [];
  });
}

/** Where a block goes: right above the table, right under the totals, or at the end. */
export function blockAt(list: readonly SheetBlock[], place: BlockPlace): number {
  const mark = list.findIndex((block) => block.kind === 'lines');
  if (place === 'end') return list.length;
  return place === 'before' ? mark : mark + 1;
}

/** The blocks with `proposed` accepted at its place, with a uid of the sheet’s. */
export function withBlock(list: readonly SheetBlock[], proposed: ProposedBlock): SheetBlock[] {
  return insertBlock(list, blockAt(list, proposed.place), newBlock(list, proposed.block));
}
