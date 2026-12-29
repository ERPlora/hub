import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';

import { PAGE_CALL } from '../__tests__/page-tools';
import { EUR, PAINTING } from '../__tests__/proposals';
import { say as t } from '../__tests__/sheet';
import type { DraftLine } from '../components/lines';
import type { Money } from '../lib/format';
import type { SheetBlock } from '../lib/sheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import { SHEET_PROPOSE } from '../lib/sheetProposalTool';
import { useSheetProposals } from './useSheetProposals';

const ROWS: DraftLine[] = [...PAINTING, { uid: 3, kind: 'section', description: 'Upkeep', quantity: '', price: '', taxRate: '' }];
const BLOCKS: SheetBlock[] = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'text', title: 'Terms', body: 'Half now' }];
const PAINT = { rows: [{ description: 'Paint', price: 45 }], section: 'Painting' };
const signal = new AbortController().signal;

const CARD: CustomerSnapshot = { customer_id: 'c1', customer_name: 'Bodas Mar SL', display_name: 'Marta Ríos', customer_tax_id: 'B12345678', customer_address: 'Calle Mayor 1, Vigo', customer_country: 'ES' };
const WEDDINGS = { name: 'Bodas Mar, S.L.', tax_id: 'B-12345678', attention: 'Marta Ríos' };

/** A quote's customer: looked up in Customers by `find`, put on the sheet by `take`. */
function quoteCustomer(find: () => Promise<CustomerSnapshot | null> = async () => CARD) {
  return { find: vi.fn(find), take: vi.fn() };
}

function setup(options: { payment?: string; customer?: ReturnType<typeof quoteCustomer> } = {}) {
  const lines = ref<DraftLine[]>(ROWS.map((row) => ({ ...row })));
  const money = ref<Money | undefined>(EUR);
  const blocks = ref<SheetBlock[]>([...BLOCKS]);
  const payment = options.payment;
  const proposals = useSheetProposals(
    { lines: { lines, money, defaultRate: ref('21') }, blocks, ...(options.customer ? { customer: options.customer } : {}) },
    { t, locale: () => 'en', document: options.customer ? 'quote' : 'invoice', ...(payment === undefined ? {} : { payment: () => payment }) },
  );
  const run = (args: Record<string, unknown>, stop = signal) => proposals.tool.run(args, stop, PAGE_CALL);
  const total = () => sheetFigures(lines.value, money.value, 'en').total;
  return { lines, blocks, proposals, run, total };
}

describe('useSheetProposals', () => {
  it('offers the sheet’s tool, whose run proposes', () => {
    const s = setup();
    expect(s.proposals.tool.name).toBe('invoice_sheet_propose');
    expect(s.run(PAINT)).toMatchObject({ proposed: [{ where: 'at the end of section «Painting»' }] });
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

  it('names each proposal by what it says, for its buttons', () => {
    const s = setup();
    s.run({ ...PAINT, blocks: [{ body: 'Half now\nthe rest on delivery' }] });
    expect([s.proposals.nameOf(s.proposals.rows.value[0]), s.proposals.nameOf(s.proposals.blocks.value[0])]).toEqual(['Paint', 'Half now']);
  });

  it('a customer proposed waits with the card of Customers that is them, and «Accept» puts both on the sheet', async () => {
    const customer = quoteCustomer();
    const s = setup({ customer });
    const said = await s.run({ customer: WEDDINGS, rows: [{ description: 'Paint', price: 45 }] });
    expect(customer.find).toHaveBeenCalledWith({ name: 'Bodas Mar, S.L.', taxId: 'B-12345678' });
    expect(said).toMatchObject({ proposed: [{ rows: [{ description: 'Paint' }] }, { customer: { name: 'Bodas Mar SL', from_customers: true } }] });
    expect(s.proposals.customer.value).toMatchObject({ customer: { name: 'Bodas Mar, S.L.', attention: 'Marta Ríos' }, card: CARD });
    expect(customer.take).not.toHaveBeenCalled();
    s.proposals.accept(s.proposals.customer.value!.id);
    expect(customer.take).toHaveBeenCalledWith({ card: CARD, name: 'Bodas Mar, S.L.', attention: 'Marta Ríos' });
    expect([s.proposals.customer.value, s.proposals.count.value]).toEqual([null, 1]);
  });

  it('a customer no card is waits with the document’s name, and «Undo» leaves the sheet’s', async () => {
    const customer = quoteCustomer(async () => null);
    const s = setup({ customer });
    await s.run({ customer: { name: 'Bodas Mar SL' } });
    expect(s.proposals.customer.value).toMatchObject({ customer: { name: 'Bodas Mar SL' }, card: null });
    expect(s.proposals.nameOf(s.proposals.customer.value!)).toBe('Bodas Mar SL');
    s.proposals.undo(s.proposals.customer.value!.id);
    expect([s.proposals.customer.value, s.proposals.count.value, customer.take.mock.calls.length]).toEqual([null, 0, 0]);
  });

  it('a customer proposed again takes the place of the one waiting, named after its card', async () => {
    const s = setup({ customer: quoteCustomer() });
    await s.run({ customer: { name: 'Bodas' } });
    await s.run({ customer: WEDDINGS });
    expect(s.proposals.count.value).toBe(1);
    expect(s.proposals.nameOf(s.proposals.customer.value!)).toBe('Bodas Mar SL');
  });

  it('stopped while Customers is searched, the customer and what came with it do not wait', async () => {
    let found!: (card: CustomerSnapshot | null) => void;
    const s = setup({ customer: quoteCustomer(() => new Promise((resolve) => (found = resolve))) });
    const stop = new AbortController();
    const asked = s.run({ customer: WEDDINGS, blocks: [{ body: 'Thanks' }] }, stop.signal);
    stop.abort();
    found(CARD);
    await asked;
    expect(s.proposals.count.value).toBe(0);
  });

  it('an invoice’s sheet takes no customer', () => {
    expect(() => setup().run({ customer: WEDDINGS })).toThrowError('only a quote’s customer can be proposed');
  });

  it('a change to what waits is made on it, out of the totals until accepted, and the model hears what it left', () => {
    const s = setup();
    s.run({ ...PAINT, blocks: [{ title: 'Closing note', body: 'Thanks' }] });
    const [rows] = s.proposals.rows.value;
    const said = s.run({ change: [{ row: 'paint', price: 50 }, { block: 'Closing note', remove: true }] });
    expect(said).toMatchObject({ proposed: [], changed: [{ changed: 'row «Paint»' }, { changed: 'block «Closing note»', removed: true }] });
    expect(s.proposals.rows.value.map((waiting) => [waiting.id, waiting.lines[0].price, waiting.bases.get(1)])).toEqual([[rows.id, '50.00', 5000]]);
    expect(s.proposals.blocks.value).toEqual([]);
    expect([s.lines.value, s.blocks.value, s.total()]).toEqual([ROWS, BLOCKS, 24200]);
  });

  it('changes and new proposals go in one call, the changes on what waited before it', () => {
    const s = setup();
    s.run(PAINT);
    s.run({ change: [{ row: 'Paint', description: 'Gloss paint' }], rows: [{ description: 'Paint', price: 9 }] });
    expect(s.proposals.rows.value.map((waiting) => waiting.lines[0].description)).toEqual(['Gloss paint', 'Paint']);
  });

  it('a change it cannot make leaves everything waiting as it was, and the model hears why', () => {
    const s = setup();
    s.run(PAINT);
    const before = s.proposals.rows.value;
    expect(() => s.run({ change: [{ row: 'Paint', price: 9 }, { row: 'Walls', remove: true }] })).toThrowError('Change 2: no row waiting is «Walls»');
    expect(() => s.run({ change: [{ row: 'Paint', price: 9 }], rows: [{ description: 'Gloss', price: 'cheap' }] })).toThrowError('the price «cheap»');
    expect(s.proposals.rows.value).toEqual(before);
  });

  it('what was accepted or written by hand is the document: a change does not find it, and the model hears it changes by hand', () => {
    const s = setup();
    s.run(PAINT);
    s.proposals.accept(s.proposals.rows.value[0].id);
    const accepted = s.lines.value;
    for (const row of ['Paint', accepted[0].description]) {
      expect(() => s.run({ change: [{ row, remove: true }] })).toThrowError(`Change 1: no row waiting is «${row}»; none waits. What the person already accepted is changed by hand on the sheet.`);
    }
    expect(s.lines.value).toEqual(accepted);
    expect(accepted.map((line) => line.description)).toContain('Paint');
  });

  it('a change it cannot make is heard at once, before Customers is searched for the customer that comes with it', () => {
    const customer = quoteCustomer();
    const s = setup({ customer });
    expect(() => s.run({ customer: WEDDINGS, change: [{ row: 'Walls', price: 9 }] })).toThrowError('Change 1: no row waiting is «Walls»');
    expect(customer.find).not.toHaveBeenCalled();
  });

  it('a row accepted while Customers is searched is no longer changed, and nothing that came with the change waits', async () => {
    let found!: (card: CustomerSnapshot | null) => void;
    const s = setup({ customer: quoteCustomer(() => new Promise((resolve) => (found = resolve))) });
    s.run(PAINT);
    const asked = s.run({ customer: WEDDINGS, change: [{ row: 'Paint', price: 9 }] });
    s.proposals.accept(s.proposals.rows.value[0].id);
    found(CARD);
    await expect(asked).rejects.toThrowError(
      'Change 1: no row waiting is «Paint»; none waits. What the person already accepted is changed by hand on the sheet. ' +
        'Nothing in this call was done, neither this nor the rest: send all of it again, with this put right or left out.',
    );
    expect(s.proposals.count.value).toBe(0);
  });

  it('its tool says what still waits: «Accept» and «Undo» take a proposal off, and it says which of the two', () => {
    const s = setup();
    s.run(PAINT);
    expect(s.proposals.tool.now?.()).toMatchObject({ waiting_to_be_accepted: ['row «Paint»'] });
    s.proposals.accept(s.proposals.rows.value[0].id);
    s.run({ rows: [{ kind: 'note', description: 'No tips' }] });
    s.proposals.undo(s.proposals.rows.value[0].id);
    expect(s.proposals.tool.now?.()).toEqual({
      document: 'invoice',
      waiting_to_be_accepted: [],
      accepted_by_the_person: ['row «Paint»'],
      undone_by_the_person: ['note «No tips»'],
      total: '€296.45',
    });
    expect(s.proposals.tool.description).toBe(SHEET_PROPOSE.description);
  });

  it('opened again, its sheet starts with nothing accepted nor undone', () => {
    const s = setup();
    s.run(PAINT);
    s.proposals.accept(s.proposals.rows.value[0].id);
    s.run({ rows: [{ kind: 'note', description: 'No tips' }] });
    s.proposals.undo(s.proposals.rows.value[0].id);
    s.proposals.clear();
    expect(s.proposals.tool.now?.()).toEqual({ document: 'invoice', waiting_to_be_accepted: [], accepted_by_the_person: [], undone_by_the_person: [], total: '€296.45' });
  });
});
