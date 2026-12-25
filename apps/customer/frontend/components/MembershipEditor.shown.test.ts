// How the card shows its groups and tags (CUSTOMER-F06): the groups in the «Order» the business gave them in Groups
// (lowest first), not by name, and each tag with the colour it was given in Tags, as its list paints it.
import { IonCheckbox } from '@ionic/vue';
import { describe, expect, it } from 'vitest';

import { mountCustomer } from '../__tests__/mount-customer';
import { pageOf } from '../__tests__/fixtures';
import MembershipEditor from './MembershipEditor.vue';

async function setup(kind: 'groups' | 'tags') {
  const m = await mountCustomer(MembershipEditor, { props: { kind, customerId: 'c1', selected: [], editable: true } });
  const call = await m.live();
  const dotOf = (index: number) => m.wrapper.findAllComponents(IonCheckbox)[index].find('.customer-color-dot');
  return { ...m, call, dotOf };
}

describe('MembershipEditor: the order of the groups and the colour of the tags', () => {
  it('asks for the groups in their «Order» and shows them so, the lowest first', async () => {
    const s = await setup('groups');
    expect(s.params('customer.group.list')).toEqual([{ limit: 100, sort: 'sort_order' }]);
    const group = (id: string, name: string, sort_order: number) => ({ id, name, description: '', color: 'warning', sort_order, is_active: true, customer_count: 1 });
    await s.result(s.call, 'customer.group.list', pageOf([group('g2', 'Self-employed', 2), group('g9', 'Public sector', 9)]));
    expect(s.wrapper.findAllComponents(IonCheckbox).map((box) => box.text())).toEqual(['Self-employed', 'Public sector']);
    expect(s.dotOf(0).exists(), 'a group has no colour on the card').toBe(false);
  });

  it('the tags still go by name, each with the dot of its colour', async () => {
    const s = await setup('tags');
    expect(s.params('customer.tag.list')).toEqual([{ limit: 100, sort: 'name' }]);
    const tag = (id: string, name: string, color: string) => ({ id, name, color, is_active: true, customer_count: 1 });
    await s.result(s.call, 'customer.tag.list', pageOf([tag('t1', 'Loyal', 'success'), tag('t2', 'New', 'danger'), tag('t3', 'Old', '#ff00aa')]));
    expect(s.wrapper.findAllComponents(IonCheckbox).map((box) => box.text())).toEqual(['Loyal', 'New', 'Old']);
    expect(s.dotOf(0).classes()).toContain('customer-color-dot--success');
    expect(s.dotOf(1).classes()).toContain('customer-color-dot--danger');
    expect(s.dotOf(2).classes()).toEqual(['customer-color-dot']);
  });
});
