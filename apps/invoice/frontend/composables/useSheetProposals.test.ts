import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';

import { PAGE_CALL } from '../__tests__/page-tools';
import { EUR, PAINTING } from '../__tests__/proposals';
import { say as t } from '../__tests__/sheet';
import type { DraftLine } from '../components/lines';
import type { Money } from '../lib/format';
import type { SheetBlock } from '../lib/sheetBlocks';
import type { ProposalReport } from '../lib/sheetProposalTool';
import { sheetFigures } from '../lib/sheetFigures';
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
    { t, locale: () => 'en', ...(payment === undefined ? {} : { payment: () => payment }) },
  );
  const run = (args: Record<string, unknown>, stop = signal) => proposals.tool.run(args, stop, PAGE_CALL);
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
    expect(said).toMatchObject({ proposed: [{ rows: [{ description: 'Paint' }] }, { customer: { name: 'Bodas Mar SL', from_customers: true } }], proposals_waiting: 2 });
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
    expect(said).toMatchObject({ proposed: [], changed: [{ changed: 'row «Paint»' }, { changed: 'block «Closing note»', removed: true }], proposals_waiting: 1 });
    expect(s.proposals.rows.value.map((waiting) => [waiting.id, waiting.lines[0].price, waiting.bases.get(1)])).toEqual([[rows.id, '50', 5000]]);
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
    expect(() => s.run({ change: [{ row: 'Paint', price: 9 }, { row: 'Ceiling', remove: true }] })).toThrowError('Change 2: no row waiting or on the sheet is «Ceiling»');
    expect(() => s.run({ change: [{ row: 'Paint', price: 9 }], rows: [{ description: 'Gloss', price: 'cheap' }] })).toThrowError('the price «cheap»');
    expect(s.proposals.rows.value).toEqual(before);
  });

  it('what was accepted is changed by talking as a proposal over it: nothing changes until «Accept», and «Undo» leaves the sheet', () => {
    const s = setup();
    s.run(PAINT);
    s.proposals.accept(s.proposals.rows.value[0].id);
    const said = s.run({ change: [{ row: 'Paint', price: 50 }] }) as ProposalReport;
    expect(said).toMatchObject({ proposed: [], changed: [{ changed: 'row «Paint»', over: true }], proposals_waiting: 1 });
    expect(said.sheet.total_once_accepted).not.toBe(said.sheet.total);
    expect([s.lines.value.map((line) => [line.description, line.price]), s.total()]).toEqual([[['Painting', ''], ['Walls', '100'], ['Paint', '45'], ['Upkeep', '']], 29645]);
    const [edit] = s.proposals.edits.value;
    expect([edit.id, edit.now?.price, s.proposals.nameOf(edit)]).toEqual([edit.id, '50', 'Paint']);
    s.proposals.accept(edit.id);
    expect([s.lines.value[2].price, s.total(), s.proposals.count.value]).toEqual(['50', 30250, 0]);
    s.run({ change: [{ row: 'Paint', remove: true }] });
    s.proposals.undo(s.proposals.edits.value[0].id);
    expect(s.proposals.edits.value).toEqual([]);
    expect(s.lines.value.map((line) => line.description)).toEqual(['Painting', 'Walls', 'Paint', 'Upkeep']);
  });

  it('a row or a section typed by hand is changed or taken off the same way, its rows kept', () => {
    const s = setup();
    s.run({ change: [{ row: 'Walls', quantity: 3 }, { row: 'Upkeep', remove: true }] });
    expect([s.lines.value, s.total(), s.proposals.count.value]).toEqual([ROWS, 24200, 2]);
    s.proposals.accept(s.proposals.edits.value[0].id);
    expect([s.lines.value[1].quantity, s.lines.value.map((line) => line.description)]).toEqual(['3', ['Painting', 'Walls', 'Upkeep']]);
    s.proposals.accept(s.proposals.edits.value[0].id);
    expect(s.lines.value.map((line) => line.description)).toEqual(['Painting', 'Walls']);
  });

  it('a block of the sheet is changed in its place or taken off once accepted', () => {
    const s = setup();
    s.run({ change: [{ block: 'Terms', body: 'All now' }, { block: 'Terms', remove: true }] });
    expect([s.blocks.value, s.proposals.count.value]).toEqual([BLOCKS, 1]);
    s.proposals.accept(s.proposals.blockEdits.value[0].id);
    expect(s.blocks.value).toEqual([{ uid: 1, kind: 'lines' }]);
  });

  it('a change over a row that left the sheet meanwhile waits no more', () => {
    const s = setup();
    s.run({ change: [{ row: 'Walls', remove: true }] });
    s.lines.value = s.lines.value.filter((line) => line.uid !== 2);
    expect([s.proposals.edits.value, s.proposals.count.value]).toEqual([[], 0]);
    s.proposals.accept(1);
    expect(s.lines.value.map((line) => line.description)).toEqual(['Painting', 'Upkeep']);
  });

  it('a change over a row taken off by hand is neither kept nor counted: the row put back comes without it, and the model hears what is seen', () => {
    const s = setup();
    s.run({ change: [{ row: 'Walls', price: 50 }] });
    const walls = s.lines.value[1];
    s.lines.value = s.lines.value.filter((line) => line !== walls);
    expect(() => s.run({ change: [{ row: 'Walls', price: 60 }] })).toThrowError('Change 1: no row waiting or on the sheet is «Walls»');
    expect(s.run(PAINT)).toMatchObject({ proposals_waiting: 1 });
    s.lines.value = [...s.lines.value.slice(0, 1), walls, ...s.lines.value.slice(1)];
    expect([s.proposals.edits.value, s.proposals.count.value]).toEqual([[], 1]);
  });

  it('a change over a block taken off by hand is neither kept nor counted, and the model hears what is seen', () => {
    const s = setup();
    s.run({ change: [{ block: 'Terms', body: 'All now' }] });
    const terms = s.blocks.value[1];
    s.blocks.value = s.blocks.value.filter((block) => block !== terms);
    expect([s.proposals.blockEdits.value, s.proposals.count.value]).toEqual([[], 0]);
    expect(() => s.run({ change: [{ block: 'Terms', body: 'Later' }] })).toThrowError('Change 1: no block waiting or on the sheet is «Terms»');
    expect(s.run({ blocks: [{ body: 'Thanks' }] })).toMatchObject({ proposals_waiting: 1 });
    s.blocks.value = [...s.blocks.value, terms];
    expect([s.proposals.blockEdits.value, s.proposals.count.value]).toEqual([[], 1]);
  });

  it('a sheet loaded again, as after «Save», keeps each change over the row or the block in its place, laid over what the load gives it', () => {
    const s = setup();
    const [painting, walls, upkeep] = s.lines.value;
    s.lines.value = [{ ...walls, description: 'Walls ' }, painting, upkeep];
    s.blocks.value = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'text', title: 'Terms ', body: 'Half now ' }];
    s.run({ change: [{ row: 'Walls', quantity: 3 }, { block: 'Terms', body: 'All now' }] });
    const [row, block] = [s.proposals.edits.value[0].id, s.proposals.blockEdits.value[0].id];
    s.lines.value = [s.lines.value[0], upkeep, painting];
    expect(s.proposals.count.value).toBe(2);
    s.lines.value = [{ ...walls, uid: 1 }, { ...upkeep, uid: 2 }, { ...painting, uid: 3 }];
    s.blocks.value = [{ uid: 5, kind: 'lines' }, { uid: 6, kind: 'text', title: 'Terms', body: 'Half now' }];
    expect(s.proposals.edits.value.map((edit) => [edit.id, edit.was === s.lines.value[0], edit.now?.uid])).toEqual([[row, true, 1]]);
    expect(s.proposals.blockEdits.value.map((edit) => [edit.id, edit.was === s.blocks.value[1], edit.uid])).toEqual([[block, true, 6]]);
    s.proposals.accept(row);
    s.proposals.accept(block);
    expect(s.lines.value.map((line) => [line.uid, line.description, line.quantity])).toEqual([[1, 'Walls', '3'], [2, 'Upkeep', ''], [3, 'Painting', '']]);
    expect(s.blocks.value).toEqual([{ uid: 5, kind: 'lines' }, { uid: 6, kind: 'text', title: 'Terms', body: 'All now' }]);
  });

  it('a change keeps waiting, with its id, over its row or block while others are moved or added by hand', () => {
    const s = setup();
    s.run({ change: [{ row: 'Walls', quantity: 3 }, { block: 'Terms', body: 'All now' }] });
    const [row, block] = [s.proposals.edits.value[0].id, s.proposals.blockEdits.value[0].id];
    const [painting, walls, upkeep] = s.lines.value;
    const [mark, terms] = s.blocks.value;
    s.lines.value = [upkeep, painting, walls];
    s.lines.value = [...s.lines.value, { uid: 4, kind: 'note', description: 'More', quantity: '', price: '', taxRate: '' }];
    s.blocks.value = [terms, mark];
    s.blocks.value = [...s.blocks.value, { uid: 3, kind: 'annex', title: '', body: 'Plan' }];
    expect(s.proposals.edits.value.map((edit) => [edit.id, edit.was === walls])).toEqual([[row, true]]);
    expect(s.proposals.blockEdits.value.map((edit) => [edit.id, edit.was === terms])).toEqual([[block, true]]);
  });

  it('rows proposed at the end of a section stay at its end once the sheet is loaded again after its rows were moved', () => {
    const s = setup();
    s.lines.value = [s.lines.value[2], s.lines.value[0], s.lines.value[1]];
    s.run({ rows: [{ description: 'Paint', price: 45 }], section: 'Painting' });
    s.lines.value = s.lines.value.map((line, index) => ({ ...line, uid: index + 1 }));
    s.proposals.accept(s.proposals.rows.value[0].id);
    expect(s.lines.value.map((line) => line.description)).toEqual(['Upkeep', 'Painting', 'Walls', 'Paint']);
  });

  it('a sheet loaded again with something else in the place of its row or block, or with more or fewer of them, takes the change away', () => {
    const s = setup();
    const ask = () => s.run({ change: [{ row: 'Walls', quantity: 3 }, { block: 'Terms', body: 'All now' }] });
    const copied = <T>(list: T[], at: number, other: Partial<T>) => list.map((item, index) => ({ ...item, ...(index === at ? other : {}) }));
    const loaded = (row: Partial<DraftLine>, block: Partial<SheetBlock>) => {
      s.lines.value = copied(s.lines.value, 1, row);
      s.blocks.value = copied(s.blocks.value, 1, block as Partial<SheetBlock>);
    };
    ask();
    loaded({ description: 'Doors' }, { body: 'Changed elsewhere' });
    expect(s.proposals.count.value).toBe(0);
    loaded({ description: 'Walls' }, { body: 'Half now' });
    ask();
    loaded({ kind: 'section' }, { title: 'Other terms' });
    expect(s.proposals.count.value).toBe(0);
    loaded({ kind: 'item' }, { title: 'Terms' });
    ask();
    loaded({ kind: 'item' }, { kind: 'annex' });
    expect(s.proposals.count.value).toBe(1);
    loaded({}, { kind: 'text' });
    ask();
    s.lines.value = [...copied(s.lines.value, 0, {}), { uid: 9, kind: 'note', description: 'More', quantity: '', price: '', taxRate: '' }];
    s.blocks.value = [...copied(s.blocks.value, 0, {}), { uid: 8, kind: 'annex', title: '', body: 'Plan' }];
    expect(s.proposals.count.value).toBe(0);
  });

  it('one change waits over a row or a block, with the id of the first: renamed and named again by its old name, or taken off and changed', () => {
    const s = setup();
    s.run({ change: [{ row: 'Walls', description: 'Ceiling walls' }, { block: 'Terms', title: 'Payment' }] });
    const [row, block] = [s.proposals.edits.value[0].id, s.proposals.blockEdits.value[0].id];
    s.run({ change: [{ row: 'Walls', quantity: 3 }, { block: 'Terms', body: 'All now' }] });
    s.run({ change: [{ row: 'Upkeep', remove: true }] });
    s.run({ change: [{ row: 'Upkeep', description: 'Care' }] });
    expect(s.proposals.edits.value.map((edit) => [edit.was.description, edit.now?.description, edit.now?.quantity])).toEqual([['Walls', 'Ceiling walls', '3'], ['Upkeep', 'Care', '']]);
    expect([s.proposals.edits.value[0].id, s.proposals.blockEdits.value.map((edit) => [edit.id, edit.now?.title, edit.now?.body]), s.proposals.count.value]).toEqual([row, [[block, 'Payment', 'All now']], 3]);
    s.proposals.accept(row);
    expect([s.lines.value[1].description, s.lines.value[1].quantity, s.proposals.count.value]).toEqual(['Ceiling walls', '3', 2]);
  });

  it('a change it cannot make is heard at once, before Customers is searched for the customer that comes with it', () => {
    const customer = quoteCustomer();
    const s = setup({ customer });
    expect(() => s.run({ customer: WEDDINGS, change: [{ row: 'Ceiling', price: 9 }] })).toThrowError('Change 1: no row waiting or on the sheet is «Ceiling»');
    expect(customer.find).not.toHaveBeenCalled();
  });
});

