// A demo item is a record opened in its own page (DEMO-F02): its address is `/demo/items/:id`, which a reload, a link or
// a new tab opens again, and «Copy link» in the bar copies it for anyone who sees the item, not only whoever manages
// it. Back of the bar closes it as the shell does for every screen (back to the list, or to it from a link).
import { CopyLinkButton } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, type MountOptions, mountDemo } from '../__tests__/mount-demo';
import ItemDetailPage from './ItemDetailPage.vue';

const ITEM = { id: 'i1', name: 'Table 4', status: 'open' as const, note: '', line_count: 0, updated_at: '2026-10-13T10:00:00Z', lines: [] };

async function setup(options: MountOptions = {}) {
  const m = await mountDemo(ItemDetailPage, { props: { id: 'i1' }, path: '/demo/items/i1', ...options });
  const call = await m.live();
  await m.result(call, 'demo.item.detail', ITEM);
  const copy = () => m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton);
  return { ...m, copy };
}

describe('ItemDetailPage: the item at its own address', () => {
  it('«Copy link» is in the bar, beside what whoever manages the item can do', async () => {
    const s = await setup();
    expect(s.copy().attributes('data-testid')).toBe('demo-detail-copy-link');
    expect(s.wrapper.find('[data-testid="demo-detail-edit"]').exists()).toBe(true);
  });

  it('whoever only reads the item copies its link too', async () => {
    const s = await setup({ session: EMPLOYEE });
    expect(s.copy().exists()).toBe(true);
    expect(s.wrapper.find('[data-testid="demo-detail-edit"]').exists()).toBe(false);
  });
});
