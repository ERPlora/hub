import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { overlayStub } from '../__tests__/sheet';
import BlockInserter from './BlockInserter.vue';


async function setup(footnote: boolean, payment = true) {
  const inserted: string[] = [];
  const Host = defineComponent(() => () => h(BlockInserter, { testid: 'insert-2', footnote, payment, onInsert: (kind: string) => inserted.push(kind) }));
  const m = await mountInvoice(Host, { stubs: { IonPopover: overlayStub('IonPopover') } });
  return { ...m, inserted };
}

describe('BlockInserter', () => {
  it('is a «+» with no words, named for what it does', async () => {
    const s = await setup(true);
    const plus = s.find('insert-2');
    expect(plus.attributes('aria-label')).toBe('Add a block');
    expect(plus.attributes('title')).toBe('Add a block');
    expect(plus.text()).toBe('');
  });

  it('offers only the free blocks, the footnote while the sheet has none, and says which one was picked', async () => {
    const s = await setup(true);
    await click(s.find('insert-2').element);
    await flush();
    expect(['text', 'payment', 'footnote', 'annex'].map((kind) => s.find(`insert-2-menu-${kind}`).exists())).toEqual([true, true, true, true]);
    await click(s.find('insert-2-menu-annex').element);
    await flush();
    expect(s.inserted).toEqual(['annex']);
  });

  it('leaves out the footnote once the sheet has one', async () => {
    const s = await setup(false);
    await click(s.find('insert-2').element);
    await flush();
    expect(s.find('insert-2-menu-footnote').exists()).toBe(false);
  });

  it('leaves out the payment terms on a sheet whose payment is its own (an invoice)', async () => {
    const s = await setup(true, false);
    await click(s.find('insert-2').element);
    await flush();
    expect(['text', 'payment', 'footnote', 'annex'].map((kind) => s.find(`insert-2-menu-${kind}`).exists())).toEqual([true, false, true, true]);
  });
});
