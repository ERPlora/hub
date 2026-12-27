// What the assistant proposes on an open sheet (INVOICE-F40), read from its tool's arguments as the sheet types it: rows
// for the table (items, sections and notes, at the end of a section or of the table), free blocks (above the table,
// under the totals, or an annex at the end) and, on a quote, who it is for (INVOICE-F41). What it cannot read throws an
// Error in English, which the model hears and asks the person about. Accepted, a proposal takes its place on the sheet
// with uids of its own.
import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { DraftLine } from '../components/lines';
import { centsFromAmount, type Money, typedRate } from './format';
import { typed } from './quote';
import { type FreeKind, type FreeSheetBlock, insertBlock, newBlock, type SheetBlock } from './sheetBlocks';
import { RATE } from './sheetFigures';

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

/** A proposal waiting on the sheet for the person to accept or undo it. */
export type Proposal =
  | ({ id: number; kind: 'rows' } & ProposedRows)
  | ({ id: number; kind: 'block' } & ProposedBlock)
  | ({ id: number; kind: 'customer' } & ProposedParty);

/** What its «Accept» and «Undo» are named after: its first row, its block’s title or first line, or its customer. */
export function nameOf(proposal: Proposal): string {
  if (proposal.kind === 'rows') return proposal.lines[0]?.description ?? '';
  if (proposal.kind === 'customer') return proposal.card?.customer_name ?? proposal.customer.name;
  return proposal.block.title || proposal.block.body.split('\n')[0];
}

/** What the sheet is now, to read a proposal against. */
export interface ProposalSheet {
  lines: readonly DraftLine[];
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

/** The tool asks for a number: its dot is the decimal mark, never thousands. */
const QUANTITY = /^\d+(?:[.,]\d{1,3})?$/;

/** An item's quantity as the sheet types it; `at` names the row in what the model hears. */
export function quantityOf(row: Args, at: string, locale: string): string {
  const text = String(row.quantity ?? 1).trim();
  const value = Number(text.replace(',', '.'));
  if (!QUANTITY.test(text) || value <= 0) throw new Error(`${at}: the quantity «${text}» is not a number above zero with up to three decimals: ask the person.`);
  return typed(value, locale, 3);
}

const PLAIN_NUMBER = /^-?\d+(?:\.(\d+))?$/;

/** A proposed price in minor units of `money`. The tool asks for a number, so a plain one keeps its dot as the decimal
 *  mark, never as thousands («45.555» is no price in euros); any other text is read as the sheet reads what is typed. */
function proposedCents(price: number | string, money: Money): number | undefined {
  const text = String(price).trim();
  const decimals = PLAIN_NUMBER.exec(text)?.[1]?.length ?? 0;
  return decimals > money.decimals ? undefined : centsFromAmount(text, money);
}

/** An item's unit price as the sheet types it, in the business's money. */
export function priceOf(row: Args, at: string, sheet: ProposalSheet): string {
  const money = sheet.money;
  if (!money) throw new Error('The business’s currency is not known yet: try again in a moment.');
  if (!given(row.price)) throw new Error(`${at} has no price: ask the person how much it costs.`);
  const cents = proposedCents(row.price, money);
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
