import { describe, expect, it } from 'vitest';
import { defineComponent, h, watch } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import BlockInserter from './BlockInserter.vue';

const Overlay = defineComponent({
  name: 'IonPopover',
  props: { isOpen: Boolean, event: { type: null, default: undefined } },
  emits: ['didDismiss'],
  setup(props, { emit }) {
    watch(() => props.isOpen, (now) => !now && emit('didDismiss'));
  },
  template: '<div v-if="isOpen"><slot /></div>',
});

async function setup(footnote: boolean) {
  const inserted: string[] = [];
  const Host = defineComponent(() => () => h(BlockInserter, { testid: 'insert-2', footnote, onInsert: (kind: string) => inserted.push(kind) }));
  const m = await mountInvoice(Host, { stubs: { IonPopover: Overlay } });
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
});
