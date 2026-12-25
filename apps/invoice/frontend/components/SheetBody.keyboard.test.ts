import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, mountInvoice } from '../__tests__/mount-invoice';
import { say } from '../__tests__/sheet';
import { useSheetBlocks } from '../composables/useSheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import { INVOICE_SHEET } from '../lib/sheetReads';
import type { SheetBlock } from '../lib/sheetBlocks';
import type { DraftLine } from './lines';
import SheetBody from './SheetBody.vue';

const MONEY = { currency: 'EUR', decimals: 2 };
const MOVES = new Set(['ArrowUp', 'ArrowDown', 'Escape']);
let unmount: (() => void) | undefined;

afterEach(() => unmount?.());

/** A sheet with «Scope» above the table and «Payment» and «Not included» under the totals, mounted in the page so its handles take focus. */
async function setup() {
  const lines = ref<DraftLine[]>([{ uid: 1, kind: 'item', description: 'Course', quantity: '1', price: '100', taxRate: '21' }]);
  const blocks = ref<SheetBlock[]>([
    { uid: 1, kind: 'text', title: 'Scope', body: 'Two days' },
    { uid: 2, kind: 'lines' },
    { uid: 3, kind: 'text', title: 'Payment', body: 'Transfer' },
    { uid: 4, kind: 'text', title: 'Not included', body: 'Hosting' },
  ]);
  const Host = defineComponent(() => {
    const sheet = useSheetBlocks({ blocks, noteShown: ref(false), notes: ref('') }, { t: say });
    return () =>
      h(SheetBody, {
        sheet,
        lines: lines.value,
        notes: '',
        figures: sheetFigures(lines.value, MONEY, 'en'),
        totals: sheetFigures(lines.value, MONEY, 'en'),
        money: MONEY,
        rateLabel: 'VAT %',
        defaultRate: '21',
        catalog: INVOICE_SHEET.catalog,
        errors: {},
      });
  });
  const m = await mountInvoice(Host, { attachTo: document.body } as never);
  unmount = () => m.wrapper.unmount();
  /** A key pressed on whatever holds the focus, as a keyboard does. */
  const press = async (key: string) => {
    const target = document.activeElement as HTMLElement;
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    // Chrome takes the focus off a node that moves, and jsdom does not: the handle loses it here as it does there.
    if (MOVES.has(key)) target.blur();
    await flush();
  };
  const focused = () => document.activeElement?.getAttribute('data-testid');
  const order = () => blocks.value.map((block) => block.uid);
  const said = () => m.find('sheet-blocks-live').text();
  return { ...m, press, focused, order, said };
}

describe('SheetBody, moving a block with the keyboard', () => {
  it('keeps the focus on the handle when the block goes under the totals, and Space drops it there', async () => {
    const s = await setup();
    (s.find('sheet-block-1-handle').element as HTMLElement).focus();
    await s.press(' ');
    await s.press('ArrowDown');
    expect(s.order()).toEqual([2, 1, 3, 4]);
    expect(s.focused()).toBe('sheet-block-1-handle');
    await s.press(' ');
    expect(s.said()).toBe('invoice.sheet.move.dropped {"name":"Scope","position":2,"count":4}');
    expect(s.focused()).toBe('sheet-block-1-handle');
  });

  it('keeps the focus on the handle when the block goes back above the table', async () => {
    const s = await setup();
    (s.find('sheet-block-3-handle').element as HTMLElement).focus();
    await s.press(' ');
    await s.press('ArrowUp');
    expect(s.order()).toEqual([1, 3, 2, 4]);
    expect(s.focused()).toBe('sheet-block-3-handle');
    await s.press(' ');
    expect(s.said()).toBe('invoice.sheet.move.dropped {"name":"Payment","position":2,"count":4}');
  });

  it('gives the focus back to the handle when Escape puts the block back on its side of the table', async () => {
    const s = await setup();
    (s.find('sheet-block-1-handle').element as HTMLElement).focus();
    await s.press(' ');
    await s.press('ArrowDown');
    await s.press('Escape');
    expect(s.order()).toEqual([1, 2, 3, 4]);
    expect(s.said()).toBe('invoice.sheet.move.cancelled {"name":"Scope","position":1}');
    expect(s.focused()).toBe('sheet-block-1-handle');
  });

  it('gives the focus back to the handle when Escape puts the block back on the same side', async () => {
    const s = await setup();
    (s.find('sheet-block-4-handle').element as HTMLElement).focus();
    await s.press(' ');
    await s.press('ArrowUp');
    expect(s.order()).toEqual([1, 2, 4, 3]);
    expect(s.focused()).toBe('sheet-block-4-handle');
    await s.press('Escape');
    expect(s.order()).toEqual([1, 2, 3, 4]);
    expect(s.focused()).toBe('sheet-block-4-handle');
  });
});
