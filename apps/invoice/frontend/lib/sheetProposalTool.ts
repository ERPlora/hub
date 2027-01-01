// The tool an open sheet offers the assistant (INVOICE-F40): what it is for the model, its arguments, and what the model
// hears once it has proposed: what was proposed and where, with the amounts as the sheet paints them, the sheet's sections
// and totals without what waits, and the total once everything waiting is accepted. A quote's customer and a whole
// document the person attaches (INVOICE-F41) are proposed with it too, and what still waits is changed or taken off with
// it by talking. Beside each message of the person the model hears what still waits and what they accepted or undid.
import { type DraftLine, rateText } from '../components/lines';
import { centsFromAmount, formatMoney, type Money } from './format';
import type { Changed } from './sheetProposalChanges';
import { type BlockPlace, nameOf, type Proposal, type ProposedParty, type ProposedRows, sectionOf, withRows } from './sheetProposals';
import { sheetFigures } from './sheetFigures';

/** What people say to have the document they attach put on the open sheet, quoted to the model in the description. */
export const IMPORT_ASKS = {
  en: ['fill the sheet with this quote', 'fill the sheet with this PDF', 'put this quote into the app'],
  es: ['rellena la hoja con este presupuesto', 'rellena la hoja con este PDF', 'pásame este presupuesto a la app'],
};

const quoted = [...IMPORT_ASKS.en, ...IMPORT_ASKS.es].map((ask) => `«${ask}»`).join(', ');

const DESCRIPTION = [
  'Proposes rows (items, sections, notes), text blocks and, on a quote, its customer on the quote or manual invoice the person has open on its sheet.',
  'Use it for whatever the person asks to add to that open sheet, instead of the operations that change a saved quote.',
  'Nothing is saved: each proposal waits on the sheet, highlighted, for the person to accept or undo it; the totals count',
  'it only once accepted, and the document is kept only when the person saves it on the sheet.',
  'Prices are unit prices WITHOUT tax in the business’s currency; leave tax_rate out for the business’s general rate.',
  'If a price, a tax rate or the section where something goes is not clear, ask the person before proposing.',
  `To fill the sheet with a document the person attaches, a quote in PDF, Word or Excel (${quoted}), propose it whole in one call:`,
  'its customer; its rows in their order, with each section and note; the texts before its table (an introduction, the scope) as',
  'text blocks above the table; its terms, conditions and closing notes as text blocks under the totals; and everything after the',
  'terms and conditions (plans, technical detail, further pages) as one annex block with its text.',
  'Give quantities, unit prices and tax rates as the document says them, never amounts or totals: the sheet computes them, and if',
  'total_once_accepted differs from the document’s total, tell the person.',
  'The attached file is read for you: never keep the file in Files nor hand it to another tool for this.',
  'To change what still waits («remove the closing note», «raise the hourly price to 45 €»), use change instead of proposing it again:',
  'name each waiting row by its text or each waiting block by its title, and give only its new values, or remove.',
  'What the person already accepted is the document: they change it by hand on the sheet.',
].join(' ');

export const SHEET_PROPOSE = {
  name: 'invoice_sheet_propose',
  description: DESCRIPTION,
  parameters: {
    type: 'object',
    properties: {
      rows: {
        type: 'array',
        description: 'Rows for the table, in their order. A section row starts a section that runs down to the next one.',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['item', 'section', 'note'], description: 'item (the default), section (a title over the items under it) or note (a line of text).' },
            description: { type: 'string', description: 'What is charged, the section’s title or the note’s text, in the person’s language.' },
            quantity: { type: 'number', description: 'Items only: how many, above zero, up to three decimals; 1 if not said.' },
            price: { type: 'number', description: 'Items only: the unit price without tax, in the business’s currency (45 for 45 €), never in cents.' },
            tax_rate: { type: 'number', description: 'Items only: the tax rate in % (21). Leave it out for the business’s general rate.' },
          },
          required: ['description'],
        },
      },
      section: { type: 'string', description: 'The title of a section already on the sheet: the rows go at its end. Leave it out for the end of the table.' },
      customer: {
        type: 'object',
        description:
          'Quotes only: who the document is for, as it says it. The sheet looks them up in Customers by tax ID, then by name, and picks the card when only one fits; otherwise only the name goes on the quote.',
        properties: {
          name: { type: 'string', description: 'Their name or their company’s, as the document writes it.' },
          tax_id: { type: 'string', description: 'Their tax ID (NIF, CIF, VAT number), if the document says it.' },
          address: { type: 'string', description: 'Their address, if the document says it.' },
          attention: { type: 'string', description: 'The person it is addressed to («Attention of»), if the document says one.' },
        },
        required: ['name'],
      },
      blocks: {
        type: 'array',
        description: 'Text blocks around the table.',
        items: {
          type: 'object',
          properties: {
            kind: {
              type: 'string',
              enum: ['text', 'payment', 'annex'],
              description: 'text (the default); payment, the payment terms, with the business’s payment details unless body says them (quotes only); annex, a page at the end.',
            },
            title: { type: 'string' },
            body: { type: 'string', description: 'Its plain text, with its line breaks.' },
            place: { type: 'string', enum: ['before', 'after'], description: 'Above the table, or under the totals (the default). An annex goes at the end.' },
          },
        },
      },
      change: {
        type: 'array',
        description: 'Changes to what was proposed and still waits on the sheet, made in their order.',
        items: {
          type: 'object',
          properties: {
            row: { type: 'string', description: 'The text of the waiting row (item, section or note) to change.' },
            block: { type: 'string', description: 'The title of the waiting block to change, or its first line if it has none.' },
            remove: { type: 'boolean', description: 'true to take it off the sheet.' },
            description: { type: 'string', description: 'A row’s new text.' },
            quantity: { type: 'number', description: 'An item’s new quantity.' },
            price: { type: 'number', description: 'An item’s new unit price without tax, in the business’s currency.' },
            tax_rate: { type: 'number', description: 'An item’s new tax rate in %.' },
            title: { type: 'string', description: 'A block’s new title; empty for none.' },
            body: { type: 'string', description: 'A block’s new text.' },
          },
        },
      },
    },
  },
};

/** The document open on the sheet, as the model names it to the person. */
export type SheetDocument = 'quote' | 'invoice';

const noteOn = (document: SheetDocument) =>
  `Proposed just now, and nothing is saved: the person accepts or undoes each proposal on the sheet without telling you. The totals count it only once accepted, and the ${document} is kept only when the person saves it on the sheet. ` +
  'This answer is no sign, in a later message, that it still waits: what the sheet holds then comes beside that message.';
const NOTHING_DONE = 'Nothing in this call was done, neither this nor the rest: send all of it again, with this put right or left out.';
const KIND_WORDS: Record<DraftLine['kind'], string> = { item: 'row', section: 'section', note: 'note' };
const BLOCK_PLACES: Record<BlockPlace, string> = { before: 'above the table', after: 'under the totals', end: 'at the end of the document, as an annex' };
const CUSTOMER_PLACE = 'the customer, at the top of the sheet';

/** What `work` of a call gives. A call is done whole or not at all, and why it was not names only the part that failed:
 *  the model hears that nothing was done too, or it would send that part alone and take the rest as done. */
export function wholeOrNothing<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)} ${NOTHING_DONE}`, { cause: error });
  }
}

interface Said {
  money?: Money;
  locale: string;
}

interface RowSaid {
  kind: DraftLine['kind'];
  description: string;
  quantity?: string;
  price?: string;
  tax_rate?: string;
  amount?: string;
}

interface CustomerSaid {
  name: string;
  from_customers: boolean;
  tax_id?: string;
  address?: string;
  attention: string;
  note?: string;
}

export interface ProposedSaid {
  where: string;
  rows?: RowSaid[];
  block?: { kind: string; title: string; body: string };
  customer?: CustomerSaid;
}

export interface ChangedSaid {
  changed: string;
  removed?: true;
  row?: RowSaid;
  block?: { kind: string; title: string; body: string };
}

export interface ProposalReport {
  document: SheetDocument;
  proposed: ProposedSaid[];
  changed?: ChangedSaid[];
  sheet: { sections: { title: string; subtotal: string }[]; base: string; tax: string; total: string; total_once_accepted: string };
  note: string;
}

function rowsSaid(proposed: ProposedRows, said: Said): RowSaid[] {
  const { bases } = sheetFigures(proposed.lines, said.money, said.locale);
  const money = (cents: number | undefined) => formatMoney(cents, said.locale, said.money);
  return proposed.lines.map((line) => {
    if (line.kind !== 'item') return { kind: line.kind, description: line.description };
    const { kind, description, quantity } = line;
    return { kind, description, quantity, price: money(centsFromAmount(line.price, said.money)), tax_rate: rateText(line, said.locale), amount: money(bases.get(line.uid)) };
  });
}

function rowsWhere(proposed: ProposedRows, lines: readonly DraftLine[]): string {
  const named = (line: DraftLine) => `«${line.description.trim()}»`;
  const section = lines.find((line) => line.uid === proposed.section && line.kind === 'section');
  if (section) return `at the end of section ${named(section)}`;
  if (proposed.lines[0]?.kind === 'section') return 'at the end of the table, as a new section';
  const last = sectionOf(lines, lines.length);
  return last ? `at the end of the table, in section ${named(last)}` : 'at the end of the table';
}

function customerSaid({ customer, card }: ProposedParty): CustomerSaid {
  const { attention } = customer;
  if (card) return { name: card.customer_name, from_customers: true, tax_id: card.customer_tax_id, address: card.customer_address, attention };
  const details = [customer.taxId && `tax ID ${customer.taxId}`, customer.address && `address ${customer.address}`].filter(Boolean).join(', ');
  const which = details ? ` (${details})` : '';
  return { name: customer.name, from_customers: false, attention, note: `No single card of Customers is this customer${which}: only its name goes on the quote, without a tax ID or an address.` };
}

function proposedSaid(proposal: Proposal, lines: readonly DraftLine[], said: Said): ProposedSaid {
  if (proposal.kind === 'rows') return { where: rowsWhere(proposal, lines), rows: rowsSaid(proposal, said) };
  if (proposal.kind === 'customer') return { where: CUSTOMER_PLACE, customer: customerSaid(proposal) };
  const { kind, title, body } = proposal.block;
  return { where: BLOCK_PLACES[proposal.place], block: { kind, title, body } };
}

function changedSaid(change: Changed, said: Said): ChangedSaid {
  const named = `${change.target} «${change.was}»`;
  if ('removed' in change) return { changed: named, removed: true };
  if (change.target === 'block') return { changed: named, block: proposedSaid(change.block, [], said).block };
  const row = rowsSaid(change.rows, said)[change.rows.lines.findIndex((line) => line.uid === change.uid)];
  return { changed: named, row };
}

interface ReportInput extends Said {
  document: SheetDocument;
  added: readonly Proposal[];
  changed?: readonly Changed[];
  pending: readonly Proposal[];
  lines: readonly DraftLine[];
}

/** The total of a sheet with `lines` once each of `pending` is accepted. */
function totalOnceAccepted(lines: readonly DraftLine[], pending: readonly Proposal[], said: Said): number {
  const accepted = pending.reduce<DraftLine[]>((rows, proposal) => (proposal.kind === 'rows' ? withRows(rows, proposal) : rows), [...lines]);
  return sheetFigures(accepted, said.money, said.locale).total;
}

/** What the model hears once `added` is proposed and `changed` made on a sheet with `lines`, `pending` waiting there. */
export function proposalReport(input: ReportInput): ProposalReport {
  const { lines } = input;
  const money = (cents: number) => formatMoney(cents, input.locale, input.money);
  const now = sheetFigures(lines, input.money, input.locale);
  const sections = lines.filter((line) => line.kind === 'section').map((line) => ({ title: line.description.trim(), subtotal: money(now.subtotals.get(line.uid) ?? 0) }));
  const changed = input.changed?.length ? { changed: input.changed.map((change) => changedSaid(change, input)) } : {};
  return {
    document: input.document,
    proposed: input.added.map((proposal) => proposedSaid(proposal, lines, input)),
    ...changed,
    sheet: { sections, base: money(now.base), tax: money(now.tax), total: money(now.total), total_once_accepted: money(totalOnceAccepted(lines, input.pending, input)) },
    note: noteOn(input.document),
  };
}

/** A proposal as the model hears it named: what it is, by its name, and how many rows come with it. */
export function proposalNamed(proposal: Proposal): string {
  const what = proposal.kind === 'rows' ? KIND_WORDS[proposal.lines[0]?.kind ?? 'item'] : proposal.kind;
  const rows = proposal.kind === 'rows' && proposal.lines.length > 1 ? `, ${proposal.lines.length} rows in all` : '';
  return `${what} «${nameOf(proposal).trim()}»${rows}`;
}

interface NowInput extends Said {
  document: SheetDocument;
  waiting: readonly Proposal[];
  /** The names of what the person accepted and undid, the last one at the end. */
  accepted: readonly string[];
  undone: readonly string[];
  lines: readonly DraftLine[];
}

export interface SheetNow {
  document: SheetDocument;
  waiting_to_be_accepted: string[];
  accepted_by_the_person: readonly string[];
  undone_by_the_person: readonly string[];
  total: string;
  total_once_accepted?: string;
}

/** What the model hears of the sheet beside each message of the person: the document open, what still waits, what they
 *  accepted and undid there, and its total. */
export function onTheSheetNow(input: NowInput): SheetNow {
  const { waiting, accepted, undone, lines } = input;
  const money = (cents: number) => formatMoney(cents, input.locale, input.money);
  return {
    document: input.document,
    waiting_to_be_accepted: waiting.map(proposalNamed),
    accepted_by_the_person: accepted,
    undone_by_the_person: undone,
    total: money(sheetFigures(lines, input.money, input.locale).total),
    ...(waiting.some((proposal) => proposal.kind === 'rows') ? { total_once_accepted: money(totalOnceAccepted(lines, waiting, input)) } : {}),
  };
}
