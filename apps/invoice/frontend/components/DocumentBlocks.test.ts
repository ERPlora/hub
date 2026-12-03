import { describe, expect, it } from 'vitest';

import { mountInvoice } from '../__tests__/mount-invoice';
import type { FreeBlock } from '../lib/sheet';
import DocumentBlocks from './DocumentBlocks.vue';

const OBJECT: FreeBlock = { kind: 'text', title: 'Object', body: 'Renovating the kitchen' };
const PLANS: FreeBlock = { kind: 'annex', title: 'Plans', body: 'Floor 1\nFloor 2' };

async function setup(blocks: FreeBlock[], locale: 'en' | 'es' = 'en') {
  const m = await mountInvoice(DocumentBlocks, { props: { blocks, testid: 'sheet-blocks' }, locale });
  const shown = () => m.wrapper.findAll('[data-testid="document-block"]');
  return { ...m, shown };
}

describe('DocumentBlocks', () => {
  it('paints each block in its order: its title and its text', async () => {
    const s = await setup([OBJECT, { kind: 'text', title: 'Payment', body: 'On delivery' }]);
    expect(s.shown().map((block) => [block.find('[data-testid="document-block-title"]').text(), block.find('[data-testid="document-block-body"]').text()])).toEqual([
      ['Object', 'Renovating the kitchen'],
      ['Payment', 'On delivery'],
    ]);
  });

  it('keeps the text’s line breaks and never reads it as HTML', async () => {
    const s = await setup([PLANS, { kind: 'text', title: '', body: '<b>Not bold</b>' }]);
    expect(s.shown()[0].find('[data-testid="document-block-body"]').element.textContent).toBe('Floor 1\nFloor 2');
    expect(s.shown()[1].find('b').exists()).toBe(false);
    expect(s.shown()[1].find('[data-testid="document-block-body"]').text()).toBe('<b>Not bold</b>');
  });

  it('marks an annex, and a block without a title shows only its text', async () => {
    const s = await setup([OBJECT, PLANS, { kind: 'text', title: '', body: 'Thanks' }]);
    expect(s.shown().map((block) => block.find('[data-testid="document-block-annex"]').exists())).toEqual([false, true, false]);
    expect(s.shown()[1].find('[data-testid="document-block-annex"]').text()).toBe('Annex');
    expect(s.shown()[1].classes()).toContain('document-blocks__block--annex');
    expect(s.shown()[2].find('[data-testid="document-block-title"]').exists()).toBe(false);
  });

  it('without blocks paints nothing', async () => {
    const s = await setup([]);
    expect(s.find('sheet-blocks').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup([PLANS], 'es');
    expect(s.find('sheet-blocks').find('[data-testid="document-block-annex"]').text()).toBe('Anexo');
  });
});
