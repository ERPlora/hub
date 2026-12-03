import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, mountInvoice } from '../__tests__/mount-invoice';
import { useSheetBlocks } from '../composables/useSheetBlocks';
import type { SheetBlock } from '../lib/sheetBlocks';
import BlockInserter from './BlockInserter.vue';
import SheetBlocksGroup from './SheetBlocksGroup.vue';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<object>()), toast: vi.fn(() => 'toast-1') }));

const START: SheetBlock[] = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'text', title: 'Not included', body: 'Hosting' }, { uid: 3, kind: 'annex', title: 'Annex', body: 'Report' }];

async function setup(group: 'before' | 'after', extra: Record<string, unknown> = {}) {
  const blocks = ref<SheetBlock[]>(START.map((block) => ({ ...block })));
  const noteShown = ref(true);
  const notes = ref('Thanks');
  const t = (key: string) => key;
  let sheet!: ReturnType<typeof useSheetBlocks>;
  const Host = defineComponent(() => {
    sheet = useSheetBlocks({ blocks, noteShown, notes }, { t, payment: () => '' });
    return () => h(SheetBlocksGroup, { sheet, group, notes: notes.value, 'onUpdate:notes': (now: string) => (notes.value = now), errors: {}, ...extra });
  });
  const m = await mountInvoice(Host);
  return { ...m, blocks, notes, noteShown, sheet: () => sheet };
}

describe('SheetBlocksGroup', () => {
  it('paints the blocks under the totals with the footnote above the first annex, each followed by its «+»', async () => {
    const s = await setup('after');
    expect(s.wrapper.findAll('.document-block').map((block) => block.attributes('data-testid'))).toEqual([
      'sheet-block-2',
      'sheet-block-footnote',
      'sheet-block-3',
    ]);
    expect((s.find('sheet-footnote').element as HTMLTextAreaElement).value).toBe('Thanks');
    expect(s.find('sheet-insert-after-2').exists()).toBe(true);
    expect(s.find('sheet-insert-after-footnote').exists()).toBe(true);
  });

  it('keeps what is typed into a block and into the footnote', async () => {
    const s = await setup('after');
    await s.find('sheet-block-2-title').setValue('Excluded');
    await s.find('sheet-footnote').setValue('Thank you');
    expect(s.blocks.value[1]).toMatchObject({ title: 'Excluded' });
    expect(s.notes.value).toBe('Thank you');
  });

  it('takes the order of a drop from Ionic, counting the footnote it paints', async () => {
    const s = await setup('after');
    let completed: unknown = null;
    s.wrapper.findComponent({ name: 'IonReorderGroup' }).vm.$emit('ionItemReorder', { detail: { from: 2, to: 0, complete: (arg: unknown) => (completed = arg) } });
    await flush();
    expect(s.blocks.value.map((block) => block.uid)).toEqual([1, 3, 2]);
    expect(completed).toBe(false);
  });

  it('says under a block what it lacks', async () => {
    const s = await setup('after', { errors: { 'block-2': 'Write the text of the block.' } });
    expect(s.find('sheet-block-2-error').text()).toBe('Write the text of the block.');
  });

  it('says under the footnote what the server refused of it', async () => {
    const s = await setup('after', { errors: { notes: 'Ensure this value has at most 2000 characters.' } });
    expect(s.find('sheet-footnote-error').text()).toBe('Ensure this value has at most 2000 characters.');
    expect(s.find('sheet-footnote').attributes('aria-invalid')).toBe('true');
    expect((await setup('after')).find('sheet-footnote-error').exists()).toBe(false);
  });

  it('with its footnote fixed, the blocks are written and the footnote only read; «+» offers none', async () => {
    const s = await setup('after', { fixedFootnote: true });
    expect(s.find('sheet-block-2-title').exists()).toBe(true);
    expect(s.find('sheet-insert-after-2').exists()).toBe(true);
    expect(s.find('sheet-footnote').exists()).toBe(false);
    expect(s.find('sheet-footnote-text').text()).toBe('Thanks');
    expect(s.find('sheet-block-footnote-more').exists()).toBe(false);
    s.noteShown.value = false;
    await flush();
    expect(s.wrapper.findAllComponents(BlockInserter).map((inserter) => inserter.props('footnote'))).not.toContain(true);
  });

  it('paints nothing to move nor to insert once the quote can no longer change', async () => {
    const s = await setup('after', { readonly: true });
    expect(s.find('sheet-block-2-handle').exists()).toBe(false);
    expect(s.find('sheet-insert-after-2').exists()).toBe(false);
    expect(s.find('sheet-footnote-text').text()).toBe('Thanks');
  });
});
