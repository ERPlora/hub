import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import { useSheetBlocks } from '../composables/useSheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import type { SheetBlock } from '../lib/sheetBlocks';
import type { DraftLine } from './lines';
import SheetBody from './SheetBody.vue';
import SheetLinesEditor from './SheetLinesEditor.vue';

const MONEY = { currency: 'EUR', decimals: 2 };

async function setup(extra: Record<string, unknown> = {}, proposed?: Record<string, unknown>) {
  const lines = ref<DraftLine[]>([{ uid: 1, kind: 'item', description: 'Course', quantity: '1', price: '100', taxRate: '21' }]);
  const blocks = ref<SheetBlock[]>([{ uid: 1, kind: 'text', title: 'Scope', body: 'Two days' }, { uid: 2, kind: 'lines' }]);
  const { proposals, propose } = sheetProposals(lines, blocks);
  if (proposed) propose(proposed);
  const notes = ref('Thanks');
  const noteShown = ref(true);
  const Host = defineComponent(() => {
    const sheet = useSheetBlocks({ blocks, noteShown, notes }, { t: (key: string) => key });
    return () =>
      h(
        SheetBody,
        {
          sheet,
          lines: lines.value,
          'onUpdate:lines': (now: DraftLine[]) => (lines.value = now),
          notes: notes.value,
          'onUpdate:notes': (now: string) => (notes.value = now),
          figures: sheetFigures(lines.value, MONEY),
          totals: sheetFigures(lines.value, MONEY),
          money: MONEY,
          rateLabel: 'VAT %',
          defaultRate: '21',
          errors: { 'row-1': 'Write its description, quantity, price and rate.' },
          proposals,
          ...extra,
        },
        { totals: () => h('div', { 'data-testid': 'after-totals' }) },
      );
  });
  const m = await mountInvoice(Host);
  return { ...m, lines };
}

describe('SheetBody', () => {
  it('paints the blocks above the table, the table, its totals, what goes after them and the footnote, in that order', async () => {
    const s = await setup();
    const order = ['sheet-block-1', 'sheet-row-1', 'sheet-totals', 'after-totals', 'sheet-block-footnote'].map((testid) => s.find(testid).element);
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(s.find('sheet-row-1-error').text()).toBe('Write its description, quantity, price and rate.');
  });

  it('paints what the assistant proposes where it would go: above the table, in it, under the totals and at the end', async () => {
    const blocks = [{ title: 'Before', body: 'A', place: 'before' }, { title: 'After', body: 'B' }, { kind: 'annex', title: 'Annex', body: 'C' }];
    const s = await setup({}, { rows: [{ description: 'Extra day', price: 50 }], blocks });
    const order = ['sheet-block-1', 'sheet-proposal-2', 'sheet-row-1', 'sheet-proposal-1', 'sheet-totals', 'after-totals', 'sheet-proposal-3', 'sheet-block-footnote', 'sheet-proposal-4'];
    const nodes = order.map((testid) => s.find(testid).element);
    for (let i = 1; i < nodes.length; i++) expect(nodes[i - 1].compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING, order[i]).toBeTruthy();
  });

  it('hands the rows written to the sheet', async () => {
    const s = await setup();
    s.wrapper.findComponent(SheetLinesEditor).vm.$emit('update:lines', []);
    expect(s.lines.value).toEqual([]);
  });

  it('with its rows fixed (an accepted quote’s, on its invoice), the rows and the footnote are read and the blocks written', async () => {
    const s = await setup({ fixedRows: true });
    expect(s.wrapper.findComponent(SheetLinesEditor).props('readonly')).toBe(true);
    expect(s.find('sheet-block-1-title').exists()).toBe(true);
    expect(s.find('sheet-footnote-text').text()).toBe('Thanks');
  });

  it('says what an invoice withholds under its total', async () => {
    const s = await setup({ withheld: { label: 'IRPF withholding 15%', amount: -1500, payable: 10600 } });
    expect(s.find('sheet-totals-payable').exists()).toBe(true);
  });
});
