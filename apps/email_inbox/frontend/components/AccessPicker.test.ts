// «Who sees it» (EMAIL_INBOX-F02): the business's team, each person by their name with their switch; whoever connected
// the account is on and cannot be turned off; the team is asked once as the window opens (it is no live list), with its
// loading and error states and «Retry».
import { describe, expect, it } from 'vitest';
import { h, ref } from 'vue';

import { click, flush, ionChecked, markupText, mountInbox } from '../__tests__/mount-inbox';
import AccessPicker from './AccessPicker.vue';

const TEAM = {
  rows: [
    { id: 'p1', name: 'Lucía', role: 'hub_owner' },
    { id: 'p2', name: 'Marta', role: 'hub_employee' },
    { id: 'p3', name: 'Diego', role: 'hub_employee' },
  ],
  total: 3,
  limit: 100,
  offset: 0,
};

async function mountPicker(selected: string[] = ['p1'], answer: () => Response = () => Response.json(TEAM)) {
  const chosen = ref(selected);
  const m = await mountInbox({
    render: () => h(AccessPicker, { modelValue: chosen.value, 'onUpdate:modelValue': (now: string[]) => (chosen.value = now), fixed: 'p1' }),
  }, { api: answer });
  await flush();
  await flush();
  const toggle = (id: string) => m.find(`email-inbox-access-${id}`).element as HTMLElement & { checked?: boolean; disabled?: boolean };
  return { ...m, chosen, toggle };
}

describe('AccessPicker', () => {
  it('asks the whole team, up to 100 people', async () => {
    const m = await mountPicker();
    expect(m.sent()).toEqual([{ method: 'GET', path: '/api/email_inbox/agents', query: { limit: '100' }, body: undefined }]);
  });

  it('lists each person with their switch; whoever connected it, on and fixed', async () => {
    const m = await mountPicker(['p1', 'p3']);
    expect([m.toggle('p1').checked, m.toggle('p2').checked, m.toggle('p3').checked]).toEqual([true, false, true]);
    expect(m.toggle('p1').disabled).toBe(true);
    expect(markupText(m.find('email-inbox-access-person-p1').html())).toContain('Connected it · always sees it');
  });

  it('turns a person on and off', async () => {
    const m = await mountPicker();
    await ionChecked(m.find('email-inbox-access-p2').element, true);
    expect(m.chosen.value).toEqual(['p1', 'p2']);
    await ionChecked(m.find('email-inbox-access-p2').element, false);
    expect(m.chosen.value).toEqual(['p1']);
  });

  it('says it is loading until the team comes', async () => {
    const m = await mountPicker(['p1'], () => new Promise<Response>(() => undefined) as unknown as Response);
    expect(m.find('email-inbox-access-loading').exists()).toBe(true);
  });

  it('says the team could not be loaded, and asks again with «Retry»', async () => {
    let calls = 0;
    const m = await mountPicker(['p1'], () => {
      calls += 1;
      return calls === 1 ? Response.json({ error: { code: 'boom', message: 'Down.' } }, { status: 503 }) : Response.json(TEAM);
    });
    expect(m.find('email-inbox-access-error').text()).toContain('The team could not be loaded');
    await click(m.find('email-inbox-access-retry').element);
    await flush();
    await flush();
    expect(m.find('email-inbox-access-error').exists()).toBe(false);
    expect(m.toggle('p2').checked).toBe(false);
  });
});
