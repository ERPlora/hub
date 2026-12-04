// The tool an open sheet offers the assistant (INVOICE-F40): what it is for the model, its arguments, and what the model
// hears once it has proposed: what was proposed and where, with the amounts as the sheet paints them, the sheet's sections
// and totals without what waits, and the total once everything waiting is accepted.
import type { DraftLine } from '../components/lines';
import { centsFromAmount, formatMoney, type Money } from './format';
import { type BlockPlace, type Proposal, type ProposedRows, sectionOf, withRows } from './sheetProposals';
import { sheetFigures } from './sheetFigures';

const DESCRIPTION = [
  'Proposes rows (items, sections, notes) and text blocks on the quote or manual invoice the person has open on its sheet.',
  'Use it for whatever the person asks to add to that open sheet, instead of the operations that change a saved quote.',
  'Nothing is saved: each proposal waits on the sheet, highlighted, for the person to accept or undo it; the totals count',
  'it only once accepted, and the document is kept only when the person saves it on the sheet.',
  'Prices are unit prices WITHOUT tax in the business’s currency; leave tax_rate out for the business’s general rate.',
  'If a price, a tax rate or the section where something goes is not clear, ask the person before proposing.',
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
    },
  },
};

const WAITING = 'Nothing is saved. Each proposal waits on the sheet, highlighted, for the person to accept or undo it; the totals count it only once accepted, and the document is kept only when the person saves it on the sheet.';
const BLOCK_PLACES: Record<BlockPlace, string> = { before: 'above the table', after: 'under the totals', end: 'at the end of the document, as an annex' };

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

export interface ProposedSaid {
  where: string;
  rows?: RowSaid[];
  block?: { kind: string; title: string; body: string };
}

export interface ProposalReport {
  proposed: ProposedSaid[];
  sheet: { sections: { title: string; subtotal: string }[]; base: string; tax: string; total: string; total_once_accepted: string };
  waiting: string;
  proposals_waiting: number;
}

function rowsSaid(proposed: ProposedRows, said: Said): RowSaid[] {
  const { bases } = sheetFigures(proposed.lines, said.money);
  const money = (cents: number | undefined) => formatMoney(cents, said.locale, said.money);
  return proposed.lines.map((line) => {
    if (line.kind !== 'item') return { kind: line.kind, description: line.description };
    const { kind, description, quantity } = line;
    return { kind, description, quantity, price: money(centsFromAmount(line.price, said.money)), tax_rate: `${line.taxRate} %`, amount: money(bases.get(line.uid)) };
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

function proposedSaid(proposal: Proposal, lines: readonly DraftLine[], said: Said): ProposedSaid {
  if (proposal.kind === 'rows') return { where: rowsWhere(proposal, lines), rows: rowsSaid(proposal, said) };
  const { kind, title, body } = proposal.block;
  return { where: BLOCK_PLACES[proposal.place], block: { kind, title, body } };
}

/** What the model hears once `added` is proposed on a sheet with `lines`, `pending` waiting there (`added` among them). */
export function proposalReport(input: { added: readonly Proposal[]; pending: readonly Proposal[]; lines: readonly DraftLine[] } & Said): ProposalReport {
  const { lines } = input;
  const money = (cents: number) => formatMoney(cents, input.locale, input.money);
  const now = sheetFigures(lines, input.money);
  const accepted = input.pending.reduce<DraftLine[]>((rows, proposal) => (proposal.kind === 'rows' ? withRows(rows, proposal) : rows), [...lines]);
  const sections = lines.filter((line) => line.kind === 'section').map((line) => ({ title: line.description.trim(), subtotal: money(now.subtotals.get(line.uid) ?? 0) }));
  return {
    proposed: input.added.map((proposal) => proposedSaid(proposal, lines, input)),
    sheet: { sections, base: money(now.base), tax: money(now.tax), total: money(now.total), total_once_accepted: money(sheetFigures(accepted, input.money).total) },
    waiting: WAITING,
    proposals_waiting: input.pending.length,
  };
}
