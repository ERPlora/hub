import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type Ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import { useSheetBlocks } from '../composables/useSheetBlocks';
import type { SheetBlock } from '../lib/sheetBlocks';
import SheetBlocksGroup from './SheetBlocksGroup.vue';

vi.mock('@erplora/ui/shell', async (importOriginal) => ({ ...(await importOriginal<object>()), toast: vi.fn(() => 'toast-1') }));

const START: SheetBlock[] = [{ uid: 1, kind: 'lines' }, { uid: 2, kind: 'text', title: 'Not included', body: 'Hosting' }, { uid: 3, kind: 'annex', title: 'Annex', body: 'Report' }];

async function setup(group: 'before' | 'after', extra: Record<string, unknown> = {}, of: (blocks: Ref<SheetBlock[]>) => Record<string, unknown> = () => ({})) {
  const blocks = ref<SheetBlock[]>(START.map((block) => ({ ...block })));
  const noteShown = ref(true);
  const notes = ref('Thanks');
  const t = (key: string) => key;
  let sheet!: ReturnType<typeof useSheetBlocks>;
  const Host = defineComponent(() => {
    sheet = useSheetBlocks({ blocks, noteShown, notes }, { t, payment: () => '' });
    return () => h(SheetBlocksGroup, { sheet, group, notes: notes.value, 'onUpdate:notes': (now: string) => (notes.value = now), errors: {}, ...extra, ...of(blocks) });
  });
  const m = await mountInvoice(Host);
  return { ...m, blocks, notes, noteShown, sheet: () => sheet };
}

/** The group with the sheet’s proposals, and a way to make one as the page does. */
async function withProposals() {
  let propose!: (args: Record<string, unknown>) => unknown;
  const s = await setup('after', {}, (blocks) => {
    const made = sheetProposals(ref([]), blocks);
    propose = made.propose;
    return { proposals: made.proposals };
  });
  return { s, propose: (args: Record<string, unknown>) => propose(args) };
}

/** The free blocks painted inside a change waiting over a block of the sheet. */
const painted = (s: Awaited<ReturnType<typeof setup>>) => s.wrapper.findAll('[data-testid=sheet-proposal-1] .sheet-text');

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

  it('paints nothing to move nor to insert once the quote can no longer change', async () => {
    const s = await setup('after', { readonly: true });
    expect(s.find('sheet-block-2-handle').exists()).toBe(false);
    expect(s.find('sheet-insert-after-2').exists()).toBe(false);
    expect(s.find('sheet-footnote-text').text()).toBe('Thanks');
  });

  it('paints a change over a block of the sheet in its place, the old one struck and the new one as proposed, until accepted', async () => {
    const { s, propose } = await withProposals();
    propose({ change: [{ block: 'Not included', body: 'All included' }] });
    await flush();
    expect(s.wrapper.findAll('.document-block, .sheet-proposal').map((node) => node.attributes('data-testid'))).toEqual(['sheet-proposal-1', 'sheet-block-footnote', 'sheet-block-3']);
    expect(painted(s)[0].classes()).toContain('sheet-text--struck');
    expect(painted(s)[0].text()).toBe('Not includedHosting');
    expect([painted(s).length, painted(s)[1].classes()]).toEqual([2, ['sheet-text']]);
    expect(painted(s)[1].text()).toBe('Not includedAll included');
    await click(s.find('sheet-proposal-1-accept').element);
    expect(s.blocks.value[1]).toMatchObject({ body: 'All included' });
    expect(s.find('sheet-proposal-1').exists()).toBe(false);
  });

  it('a block the assistant takes off waits struck alone, and moves with a drop that counts each block once', async () => {
    const { s, propose } = await withProposals();
    propose({ change: [{ block: 'Annex', remove: true }] });
    await flush();
    expect([painted(s).length, painted(s)[0].text()]).toEqual([1, 'Page breakAnnexReport']);
    s.wrapper.findComponent({ name: 'IonReorderGroup' }).vm.$emit('ionItemReorder', { detail: { from: 2, to: 0, complete: () => undefined } });
    await flush();
    expect(s.blocks.value.map((block) => block.uid)).toEqual([1, 3, 2]);
    expect(s.wrapper.findAll('.document-block, .sheet-proposal').map((node) => node.attributes('data-testid'))).toEqual(['sheet-block-footnote', 'sheet-proposal-1', 'sheet-block-2']);
  });
});
