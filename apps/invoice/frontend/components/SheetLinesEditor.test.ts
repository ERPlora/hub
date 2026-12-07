import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import { plain } from '../lib/format';
import { sheetFigures } from '../lib/sheetFigures';
import CatalogPicker from './CatalogPicker.vue';
import type { DraftLine } from './lines';
import SheetLinesEditor from './SheetLinesEditor.vue';

const EUR = { currency: 'EUR', decimals: 2 };
const ROWS: DraftLine[] = [
  { uid: 1, kind: 'section', description: 'Migration', quantity: '', price: '', taxRate: '' },
  { uid: 2, kind: 'item', description: 'Analysis', quantity: '4', price: '45', taxRate: '21' },
  { uid: 3, kind: 'note', description: 'Ask for root access', quantity: '', price: '', taxRate: '' },
  { uid: 4, kind: 'item', description: 'Server', quantity: '6', price: '45', taxRate: '21' },
];

async function setup(extra: Record<string, unknown> = {}, proposed?: Record<string, unknown>) {
  const lines = ref<DraftLine[]>(ROWS.map((row) => ({ ...row })));
  const { proposals, propose } = sheetProposals(lines);
  if (proposed) propose(proposed);
  const Host = defineComponent(() => () =>
    h(SheetLinesEditor, {
      lines: lines.value,
      'onUpdate:lines': (now: DraftLine[]) => (lines.value = now),
      figures: sheetFigures(lines.value, EUR),
      money: EUR,
      rateLabel: 'VAT %',
      defaultRate: '21',
      errors: {},
      proposals,
      ...extra,
    }),
  );
  const m = await mountInvoice(Host);
  const text = (testid: string) => plain(m.find(testid).text());
  return { ...m, lines, text, propose };
}

describe('SheetLinesEditor', () => {
  it('paints each row by its kind, each item with its amount and each section closed by its subtotal', async () => {
    const s = await setup();
    expect((s.find('sheet-row-1-description').element as HTMLInputElement).value).toBe('Migration');
    expect((s.find('sheet-row-3-description').element as HTMLInputElement).value).toBe('Ask for root access');
    expect(s.find('sheet-row-3-qty').exists()).toBe(false);
    expect((s.find('sheet-row-2-qty').element as HTMLInputElement).value).toBe('4');
    expect(s.text('sheet-row-2-amount')).toBe('€180.00');
    expect(s.text('sheet-subtotal-1')).toMatch(/^Subtotal\s*€450\.00$/);
  });

  it('writes what is typed into its row', async () => {
    const s = await setup();
    await s.find('sheet-row-2-qty').setValue('5');
    await s.find('sheet-row-2-description').setValue('Analysis and review');
    expect(s.lines.value[1]).toMatchObject({ quantity: '5', description: 'Analysis and review' });
  });

  it('adds an item, a section and a note at the end of the table', async () => {
    const s = await setup();
    await click(s.find('sheet-add-item').element);
    await click(s.find('sheet-add-section').element);
    await click(s.find('sheet-add-note').element);
    await flush();
    expect(s.lines.value.slice(4).map((line) => [line.kind, line.taxRate])).toEqual([
      ['item', '21'],
      ['section', ''],
      ['note', ''],
    ]);
    expect(s.find('sheet-add-item').text()).toBe('Item');
  });

  it('adds what is chosen in the catalog as an item at the end of the table', async () => {
    const s = await setup();
    const shampoo = { kind: 'item' as const, description: 'Shampoo', quantity: '1', price: '10', taxRate: '21', taxCategoryKey: 'product.generic', productId: 'p1' };
    expect(s.wrapper.findComponent(CatalogPicker).props('money')).toEqual(EUR);
    s.wrapper.findComponent(CatalogPicker).vm.$emit('pick', shampoo);
    await flush();
    expect(s.lines.value.at(-1)).toEqual({ ...shampoo, uid: 5 });
  });

  it('an item from the catalog loses its tax category once another rate is typed, and keeps it for anything else', async () => {
    const s = await setup();
    s.lines.value = s.lines.value.map((line) => (line.uid === 2 ? { ...line, productId: 'p1', taxCategoryKey: 'product.generic' } : line));
    await flush();
    await s.find('sheet-row-2-description').setValue('Analysis, first week');
    expect(s.lines.value[1]).toMatchObject({ description: 'Analysis, first week', taxCategoryKey: 'product.generic', productId: 'p1' });
    await s.find('sheet-row-2-rate').setValue('10');
    expect(s.lines.value[1]).toMatchObject({ taxRate: '10', taxCategoryKey: undefined, productId: 'p1' });
  });

  it('says under a row what it lacks, and under the table that it needs an item', async () => {
    const s = await setup({ errors: { 'row-3': 'Write the text of the note.', lines: 'Add at least one item.' } });
    expect(s.text('sheet-row-3-error')).toBe('Write the text of the note.');
    expect(s.text('sheet-lines-error')).toBe('Add at least one item.');
  });

  it('takes the order of a drop from Ionic, counting the subtotals it paints', async () => {
    const s = await setup();
    let completed: unknown = null;
    s.wrapper.findComponent({ name: 'IonReorderGroup' }).vm.$emit('ionItemReorder', { detail: { from: 3, to: 1, complete: (arg: unknown) => (completed = arg) } });
    await flush();
    expect(s.lines.value.map((line) => line.uid)).toEqual([1, 4, 2, 3]);
    expect(completed).toBe(false);
  });

  it('reads as the paper prints it once the quote can no longer change, with no handle nor «⋮»', async () => {
    const s = await setup({ readonly: true });
    expect(s.find('sheet-row-2-description').exists()).toBe(false);
    expect(s.text('sheet-row-2')).toContain('Analysis');
    expect(s.find('sheet-row-2-handle').exists()).toBe(false);
    expect(s.find('sheet-add-item').exists()).toBe(false);
    expect(s.wrapper.findComponent(CatalogPicker).exists()).toBe(false);
  });

  it('paints the rows the assistant proposes at the end of their section, out of its subtotal, until accepted', async () => {
    const s = await setup({}, { section: 'Migration', rows: [{ description: 'Backup', quantity: 2, price: 45 }] });
    const painted = s.wrapper.findAll('[data-testid]').map((node) => node.attributes('data-testid')).filter((id) => /^sheet-(row-\d+|subtotal-\d+|proposal-\d+)$/.test(id ?? ''));
    expect(painted).toEqual(['sheet-row-1', 'sheet-row-2', 'sheet-row-3', 'sheet-row-4', 'sheet-proposal-1', 'sheet-subtotal-1']);
    expect(s.text('sheet-proposal-1-row-1')).toMatch(/^Backup\s*2\s*€45\.00\s*21 %\s*€90\.00$/);
    expect(s.text('sheet-subtotal-1')).toMatch(/€450\.00$/);
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect(s.lines.value.map((line) => line.description)).toEqual(['Migration', 'Analysis', 'Ask for root access', 'Server', 'Backup']);
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
    expect(s.text('sheet-subtotal-1')).toMatch(/€540\.00$/);
  });


  it('paints a change over a row of the sheet in its place, the old one struck and the new one as proposed, until accepted', async () => {
    const s = await setup();
    s.propose({ change: [{ row: 'Analysis', price: 50 }] });
    await flush();
    const painted = s.wrapper.findAll('[data-testid]').map((node) => node.attributes('data-testid')).filter((id) => /^sheet-(row-\d+|subtotal-\d+|proposal-\d+)$/.test(id ?? ''));
    expect(painted).toEqual(['sheet-row-1', 'sheet-proposal-1', 'sheet-row-3', 'sheet-row-4', 'sheet-subtotal-1']);
    expect(s.find('sheet-proposal-1-was').classes()).toContain('sheet-row--struck');
    expect(s.text('sheet-proposal-1-was')).toBe('Analysis4€45.0021 %€180.00');
    expect(s.text('sheet-proposal-1-now')).toBe('Analysis4€50.0021 %€200.00');
    expect(s.find('sheet-proposal-1-now').classes()).not.toContain('sheet-row--struck');
    expect(s.text('sheet-subtotal-1')).toMatch(/€450\.00$/);
    expect(s.lines.value[1].price).toBe('45');
    await click(s.find('sheet-proposal-1-accept').element);
    await flush();
    expect(s.lines.value[1].price).toBe('50');
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
    expect(s.text('sheet-subtotal-1')).toMatch(/€470\.00$/);
  });

  it('a row the assistant takes off waits struck alone, and «Undo» leaves it on the sheet', async () => {
    const s = await setup();
    s.propose({ change: [{ row: 'Ask for root access', remove: true }] });
    await flush();
    expect(s.text('sheet-proposal-1-was')).toBe('Ask for root access');
    expect(s.find('sheet-proposal-1-now').exists()).toBe(false);
    expect(s.find('sheet-row-3').exists()).toBe(false);
    await click(s.find('sheet-proposal-1-undo').element);
    await flush();
    expect(s.lines.value).toEqual(ROWS);
    expect(s.find('sheet-row-3').exists()).toBe(true);
  });
  it('«Undo» takes the proposed rows away and leaves the table as it was', async () => {
    const s = await setup({}, { rows: [{ kind: 'section', description: 'Upkeep' }, { description: 'Visit', price: 30 }] });
    expect(s.text('sheet-proposal-1-row-1')).toBe('Upkeep');
    await click(s.find('sheet-proposal-1-undo').element);
    await flush();
    expect(s.lines.value).toEqual(ROWS);
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
  });
});
