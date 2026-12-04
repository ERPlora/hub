import { describe, expect, it } from 'vitest';
import { ref } from 'vue';

import { click, flush, mountInvoice } from '../__tests__/mount-invoice';
import { sheetProposals } from '../__tests__/proposals';
import type { DraftLine } from './lines';
import type { SheetBlock } from '../lib/sheetBlocks';
import SheetProposedBlocks from './SheetProposedBlocks.vue';

async function setup(place: 'before' | 'after' | 'end') {
  const blocks = ref<SheetBlock[]>([{ uid: 1, kind: 'lines' }]);
  const { proposals, propose } = sheetProposals(ref<DraftLine[]>([]), blocks);
  propose({ blocks: [{ title: 'Scope', body: 'Two rooms', place: 'before' }, { title: 'Terms', body: 'Half now' }, { kind: 'annex', title: 'Plan', body: 'Rooms' }] });
  const m = await mountInvoice(SheetProposedBlocks, { props: { proposals, place } });
  return { ...m, blocks, proposals };
}

describe('SheetProposedBlocks', () => {
  it('paints the blocks waiting for one place, as the paper prints them', async () => {
    const s = await setup('before');
    expect(s.wrapper.findAll('.sheet-proposal')).toHaveLength(1);
    expect(s.find('sheet-proposal-1-block-heading').text()).toBe('Scope');
    expect(s.find('sheet-proposal-1-block-text').text()).toBe('Two rooms');
    expect(s.find('sheet-proposal-1-accept').attributes('aria-label')).toBe('Accept: Scope');
    expect(s.wrapper.find('textarea').exists()).toBe(false);
  });

  it('«Accept» puts the block on the sheet and «Undo» takes it away', async () => {
    const after = await setup('after');
    await click(after.find('sheet-proposal-2-accept').element);
    await flush();
    expect(after.blocks.value.map((block) => block.kind)).toEqual(['lines', 'text']);
    expect(after.wrapper.findAll('.sheet-proposal')).toHaveLength(0);
    const end = await setup('end');
    expect(end.find('sheet-proposal-3-block-break').exists()).toBe(true);
    await click(end.find('sheet-proposal-3-undo').element);
    await flush();
    expect(end.blocks.value).toEqual([{ uid: 1, kind: 'lines' }]);
    expect(end.proposals.count.value).toBe(2);
  });
});
