import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInvoice } from '../__tests__/mount-invoice';
import type { FreeSheetBlock } from '../lib/sheetBlocks';
import SheetTextBlock from './SheetTextBlock.vue';

const TEXT: FreeSheetBlock = { uid: 2, kind: 'text', title: 'Not included', body: 'Hosting\nDesign changes' };

async function setup(block: FreeSheetBlock, extra: Record<string, unknown> = {}) {
  const shown = ref(block);
  const Host = defineComponent(() => () =>
    h(SheetTextBlock, { block: shown.value, testid: 'block-2', 'onUpdate:block': (now: FreeSheetBlock) => (shown.value = now), ...extra }),
  );
  const m = await mountInvoice(Host);
  return { ...m, shown };
}

describe('SheetTextBlock', () => {
  it('writes its title and its text where they print', async () => {
    const s = await setup(TEXT);
    const title = s.find('block-2-title');
    expect((title.element as HTMLInputElement).value).toBe('Not included');
    expect(title.attributes('aria-label')).toBe('Title');
    await title.setValue('Excluded');
    await s.find('block-2-body').setValue('Hosting');
    expect(s.shown.value).toEqual({ ...TEXT, title: 'Excluded', body: 'Hosting' });
  });

  it('marks an annex with the page break it starts', async () => {
    const s = await setup({ ...TEXT, kind: 'annex' });
    expect(s.find('block-2-break').text()).toBe('Page break');
    const text = await setup(TEXT);
    expect(text.find('block-2-break').exists()).toBe(false);
  });

  it('says under it what is missing', async () => {
    const s = await setup({ ...TEXT, body: '' }, { error: 'Write the text of the block.' });
    expect(s.find('block-2-error').text()).toBe('Write the text of the block.');
    expect(s.find('block-2-body').attributes('aria-invalid')).toBe('true');
  });

  it('reads as the paper prints it once it can no longer change', async () => {
    const s = await setup(TEXT, { readonly: true });
    expect(s.find('block-2-title').exists()).toBe(false);
    expect(s.find('block-2-heading').text()).toBe('Not included');
    expect(s.find('block-2-text').text()).toBe('Hosting\nDesign changes');
  });
});

describe('SheetTextBlock struck', () => {
  it('a block taken off by a change is struck', async () => {
    const s = await setup(TEXT, { readonly: true, struck: true });
    expect(s.wrapper.find('.sheet-text').classes()).toContain('sheet-text--struck');
  });
});
