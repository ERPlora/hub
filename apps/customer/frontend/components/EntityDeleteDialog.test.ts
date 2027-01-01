// «Delete» of a group or a tag (CUSTOMER-F27, F28): the dialog asks with the
// consequence («The customers who have it lose it.»); confirmed, it deletes and says «Group {name} deleted». A refusal stays in the dialog.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { flush, json, mountCustomer, refusal, sent } from '../__tests__/mount-customer';
import EntityDeleteDialog from './EntityDeleteDialog.vue';

async function setup(kind: 'groups' | 'tags') {
  const target = ref<{ id: string; name: string } | null>({ id: 'x1', name: 'VIP' });
  const Host = defineComponent({
    setup: () => () =>
      h(EntityDeleteDialog, { kind, target: target.value, 'onUpdate:target': (v: { id: string; name: string } | null) => (target.value = v) }),
  });
  const m = await mountCustomer(Host, { attachTo: document.body });
  await flush();
  const el = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  return { ...m, target, el };
}

describe('EntityDeleteDialog', () => {
  it('asks with the consequence; Delete deletes the group and says so', async () => {
    const s = await setup('groups');
    const dialog = s.el('customer-groups-delete')!;
    expect(dialog.getAttribute('aria-label')).toBe('Delete group');
    expect(dialog.textContent).toContain('Delete VIP? The customers who have it lose it.');
    s.net.onApi(() => json({ id: 'x1' }));
    s.el('customer-groups-delete-submit')!.click();
    await flush();
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/groups/delete', body: { id: 'x1' } });
    expect(toastSuccess).toHaveBeenCalledWith('Group VIP deleted');
    expect(s.target.value).toBeNull();
  });

  it('the tag has its own words and operation', async () => {
    const tag = await setup('tags');
    expect(tag.el('customer-tags-delete')!.getAttribute('aria-label')).toBe('Delete tag');
    tag.net.onApi(() => json({ id: 'x1' }));
    tag.el('customer-tags-delete-submit')!.click();
    await flush();
    expect(sent(tag.net.api[0]).path).toBe('/api/customer/tags/delete');
  });

  it('a refusal stays in the dialog', async () => {
    const s = await setup('groups');
    s.net.onApi(() => refusal(403, 'permission_denied', 'You do not have permission to do that.'));
    s.el('customer-groups-delete-submit')!.click();
    await flush();
    expect(s.el('customer-groups-delete-error')?.textContent).toContain('You do not have permission to do that.');
    expect(s.target.value).not.toBeNull();
  });
});
