import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import { plain } from '../lib/format';
import { sheetFigures } from '../lib/sheetFigures';
import { INVOICE_SHEET } from '../lib/sheetReads';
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
      figures: sheetFigures(lines.value, EUR, 'en'),
      money: EUR,
      rateLabel: 'VAT %',
      defaultRate: '21',
      catalog: INVOICE_SHEET.catalog,
      errors: {},
      proposals,
      ...extra,
    }),
  );
  const m = await mountInvoice(Host);
  const text = (testid: string) => plain(m.find(testid).text());
  return { ...m, lines, text };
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

  it('«Undo» takes the proposed rows away and leaves the table as it was', async () => {
    const s = await setup({}, { rows: [{ kind: 'section', description: 'Upkeep' }, { description: 'Visit', price: 30 }] });
    expect(s.text('sheet-proposal-1-row-1')).toBe('Upkeep');
    await click(s.find('sheet-proposal-1-undo').element);
    await flush();
    expect(s.lines.value).toEqual(ROWS);
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
  });

  it('gives the focus back to the handle of a row the keyboard moved and Escape put back', async () => {
    const lines = ref<DraftLine[]>(ROWS.map((row) => ({ ...row })));
    const Host = defineComponent(() => () =>
      h(SheetLinesEditor, { lines: lines.value, 'onUpdate:lines': (now: DraftLine[]) => (lines.value = now), figures: sheetFigures(lines.value, EUR, 'en'), money: EUR, rateLabel: 'VAT %', defaultRate: '21', catalog: INVOICE_SHEET.catalog, errors: {} }),
    );
    const m = await mountInvoice(Host, { attachTo: document.body } as never);
    const focused = () => document.activeElement?.getAttribute('data-testid');
    const press = async (key: string) => {
      const target = document.activeElement as HTMLElement;
      target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      // Chrome takes the focus off a row that moves, and jsdom does not: the handle loses it here as it does there.
      if (key !== ' ') target.blur();
      await flush();
    };
    (m.find('sheet-row-4-handle').element as HTMLElement).focus();
    await press(' ');
    await press('ArrowUp');
    expect(lines.value.map((line) => line.uid)).toEqual([1, 2, 4, 3]);
    expect(focused()).toBe('sheet-row-4-handle');
    await press('Escape');
    expect(lines.value.map((line) => line.uid)).toEqual([1, 2, 3, 4]);
    expect(focused()).toBe('sheet-row-4-handle');
    m.wrapper.unmount();
  });
});
