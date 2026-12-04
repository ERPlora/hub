// «Who sees it» of a connected account (EMAIL_INBOX-F02): the team with the people who see it on, whoever connected it
// fixed; «Save» sends the whole list and closes; a refusal is said in the window and nothing changes.
import { FormModal } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { account, flush, ionChecked, mountInbox, prop } from '../__tests__/mount-inbox';
import AccessModal from './AccessModal.vue';

const TEAM = { rows: [{ id: 'p1', name: 'Lucía', role: 'hub_owner' }, { id: 'p2', name: 'Marta', role: 'hub_employee' }, { id: 'p3', name: 'Diego', role: 'hub_employee' }], total: 3, limit: 100, offset: 0 };
const ROW = account({ people: [{ id: 'p1', name: 'Lucía' }, { id: 'p3', name: 'Diego' }], connected_by: { id: 'p1', name: 'Lucía' } });

async function mountAccess(answer: [number, unknown] = [200, { id: 'a1', people: [] }]) {
  const m = await mountInbox(AccessModal, {
    props: { open: true, account: ROW },
    api: ({ url }) => (url.includes('/agents') ? Response.json(TEAM) : Response.json(answer[1], { status: answer[0] })),
  });
  await flush();
  await flush();
  const modal = () => m.wrapper.findComponent(FormModal as unknown as Component);
  return { ...m, modal };
}

describe('AccessModal', () => {
  it('starts from who sees the account now, with «Save»', async () => {
    const m = await mountAccess();
    expect(m.modal().props()).toMatchObject({ title: 'Who sees it', submitLabel: 'Save' });
    const on = (id: string) => (m.find(`email-inbox-access-${id}`).element as HTMLElement & { checked?: boolean }).checked;
    expect([on('p1'), on('p2'), on('p3')]).toEqual([true, false, true]);
  });

  it('saves the whole list and closes', async () => {
    const m = await mountAccess();
    await ionChecked(m.find('email-inbox-access-p2').element, true);
    await ionChecked(m.find('email-inbox-access-p3').element, false);
    m.modal().vm.$emit('submit');
    await flush();
    const saved = m.sent().filter((call) => call.method === 'POST');
    expect(saved.map((call) => [call.path, call.body])).toEqual([['/api/email_inbox/accounts/access', { account_id: 'a1', people: ['p1', 'p2'] }]]);
    expect(m.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('says a refusal in the window and stays open', async () => {
    const m = await mountAccess([422, { error: { code: 'email_inbox.not_in_team', message: 'Only people of the business can see an account.' } }]);
    m.modal().vm.$emit('submit');
    await flush();
    expect(prop(m.modal(), 'error')).toMatchObject({ message: 'Only people of the business can see an account.' });
    expect(m.wrapper.emitted('update:open')).toBeUndefined();
  });
});
