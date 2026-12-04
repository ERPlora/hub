import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { say as t } from '../__tests__/sheet';
import type { DraftLine } from '../components/lines';
import type { Money } from '../lib/format';
import type { SheetBlock } from '../lib/sheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import { useSheetProposals } from './useSheetProposals';

const EUR = { currency: 'EUR', decimals: 2 };
const ROWS: DraftLine[] = [
  { uid: 1, kind: 'section', description: 'Painting', quantity: '', price: '', taxRate: '' },
  { uid: 2, kind: 'item', description: 'Walls', quantity: '2', price: '100', taxRate: '21' },
  { uid: 3, kind: 'section', description: 'Upkeep', quantity: '', price: '', taxRate: '' },
];
const BLOCKS: SheetBlock[] = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'text', title: 'Terms', body: 'Half now' }];
const PAINT = { rows: [{ description: 'Paint', price: 45 }], section: 'Painting' };
const signal = new AbortController().signal;

function setup(options: { fixedRows?: boolean; payment?: string } = {}) {
  const lines = ref<DraftLine[]>(ROWS.map((row) => ({ ...row })));
  const money = ref<Money | undefined>(EUR);
  const blocks = ref<SheetBlock[]>([...BLOCKS]);
  const payment = options.payment;
  const proposals = useSheetProposals(
    { lines: { lines, money, defaultRate: ref('21') }, blocks },
    { t, locale: () => 'en', fixedRows: () => !!options.fixedRows, ...(payment === undefined ? {} : { payment: () => payment }) },
  );
  const run = (args: Record<string, unknown>) => proposals.tool.run(args, signal);
  const total = () => sheetFigures(lines.value, money.value).total;
  return { lines, blocks, proposals, run, total };
}

describe('useSheetProposals', () => {
  it('offers the sheet’s tool, whose run proposes', () => {
    const s = setup();
    expect(s.proposals.tool.name).toBe('invoice_sheet_propose');
    expect(s.run(PAINT)).toMatchObject({ proposed: [{ where: 'at the end of section «Painting»' }], proposals_waiting: 1 });
  });

  it('proposing leaves the sheet as it is: the rows wait at their place, out of the totals', () => {
    const s = setup();
    s.run(PAINT);
    expect(s.lines.value).toEqual(ROWS);
    expect(s.total()).toBe(24200);
    const [waiting] = s.proposals.rows.value;
    expect([waiting.at, waiting.lines[0].description, waiting.bases.get(waiting.lines[0].uid)]).toEqual([2, 'Paint', 4500]);
    expect(s.proposals.count.value).toBe(1);
  });

  it('«Accept» puts the rows in their place on the sheet, and the totals count them', () => {
    const s = setup();
    s.run(PAINT);
    s.proposals.accept(s.proposals.rows.value[0].id);
    expect(s.lines.value.map((line) => line.description)).toEqual(['Painting', 'Walls', 'Paint', 'Upkeep']);
    expect(s.total()).toBe(29645);
    expect(s.proposals.count.value).toBe(0);
  });

  it('«Undo» takes the proposal away and the sheet stays as it was', () => {
    const s = setup();
    s.run(PAINT);
    s.run({ rows: [{ description: 'Gloss', price: 10 }] });
    s.proposals.undo(s.proposals.rows.value[0].id);
    expect(s.lines.value).toEqual(ROWS);
    expect(s.proposals.rows.value.map((waiting) => waiting.lines[0].description)).toEqual(['Gloss']);
  });

  it('a block waits where it goes and «Accept» puts it there', () => {
    const s = setup();
    s.run({ blocks: [{ title: 'Thanks', body: 'For all', place: 'before' }] });
    expect(s.blocks.value).toEqual(BLOCKS);
    const [waiting] = s.proposals.blocks.value;
    expect(waiting.place).toBe('before');
    s.proposals.accept(waiting.id);
    expect(s.blocks.value.map((block) => block.uid)).toEqual([3, 1, 2]);
    expect(s.proposals.count.value).toBe(0);
  });

  it('a proposal it cannot read adds nothing, and the model hears why', () => {
    const s = setup();
    expect(() => s.run({ rows: [{ description: 'Paint', price: 'cheap' }] })).toThrowError('the price «cheap» is not an amount');
    expect(s.proposals.count.value).toBe(0);
  });

  it('the payment terms are the business’s on a quote, and there are none on an invoice', () => {
    const quote = setup({ payment: 'Bank transfer' });
    quote.run({ blocks: [{ kind: 'payment' }] });
    expect(quote.proposals.blocks.value[0].block).toMatchObject({ title: 'invoice.sheet.blocks.paymentTitle', body: 'Bank transfer' });
    expect(() => setup().run({ blocks: [{ kind: 'payment' }] })).toThrowError('An invoice says how it is paid');
  });

  it('fixed rows take no rows', () => {
    expect(() => setup({ fixedRows: true }).run(PAINT)).toThrowError('rows of this invoice are the quote’s');
  });

  it('names each proposal by what it says, for its buttons', () => {
    const s = setup();
    s.run({ ...PAINT, blocks: [{ body: 'Half now\nthe rest on delivery' }] });
    expect([s.proposals.nameOf(s.proposals.rows.value[0]), s.proposals.nameOf(s.proposals.blocks.value[0])]).toEqual(['Paint', 'Half now']);
  });
});
