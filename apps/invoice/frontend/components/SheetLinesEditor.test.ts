import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { plain } from '../lib/format';
import { sheetFigures } from '../lib/sheetFigures';
import type { DraftLine } from './lines';
import SheetLinesEditor from './SheetLinesEditor.vue';

const EUR = { currency: 'EUR', decimals: 2 };
const ROWS: DraftLine[] = [
  { uid: 1, kind: 'section', description: 'Migration', quantity: '', price: '', taxRate: '' },
  { uid: 2, kind: 'item', description: 'Analysis', quantity: '4', price: '45', taxRate: '21' },
  { uid: 3, kind: 'note', description: 'Ask for root access', quantity: '', price: '', taxRate: '' },
  { uid: 4, kind: 'item', description: 'Server', quantity: '6', price: '45', taxRate: '21' },
];

async function setup(extra: Record<string, unknown> = {}) {
  const lines = ref<DraftLine[]>(ROWS.map((row) => ({ ...row })));
  const Host = defineComponent(() => () =>
    h(SheetLinesEditor, {
      lines: lines.value,
      'onUpdate:lines': (now: DraftLine[]) => (lines.value = now),
      figures: sheetFigures(lines.value, EUR),
      money: EUR,
      rateLabel: 'VAT %',
      defaultRate: '21',
      errors: {},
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
  });
});
