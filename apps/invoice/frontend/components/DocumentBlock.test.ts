import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import DocumentBlock from './DocumentBlock.vue';

async function setup(props: Record<string, unknown> = {}) {
  const acts: string[] = [];
  const Host = defineComponent(() => () =>
    h(DocumentBlock, { name: 'Not included', testid: 'block-3', onAct: (id: string) => acts.push(id), ...props }, () => h('p', { 'data-testid': 'inside' }, 'Hosting')),
  );
  const m = await mountInvoice(Host);
  return { ...m, acts };
}

describe('DocumentBlock', () => {
  it('holds its block with its handle and its «⋮» beside it', async () => {
    const s = await setup();
    expect(s.find('inside').text()).toBe('Hosting');
    expect(s.find('block-3-handle').exists()).toBe(true);
    expect(s.find('block-3-more').exists()).toBe(true);
    expect(s.find('block-3').classes()).not.toContain('document-block--lifted');
  });

  it('stands out while it is lifted', async () => {
    const s = await setup({ lifted: true });
    expect(s.find('block-3').classes()).toContain('document-block--lifted');
  });

  it('has neither handle nor «⋮» once the quote can no longer change', async () => {
    const s = await setup({ readonly: true });
    expect(s.find('inside').exists()).toBe(true);
    expect(s.find('block-3-handle').exists()).toBe(false);
    expect(s.find('block-3-more').exists()).toBe(false);
  });
});
