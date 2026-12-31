import { describe, expect, it } from 'vitest';

import { AUTOMATIONS, errorFrame, ionChecked, mountAgent, READER, subId, flush, WHATSAPP } from '../__tests__/mount-agent';
import AgentAssignments from './AgentAssignments.vue';

const OP = 'agent.assignment.list';

async function setup(options: Parameters<typeof mountAgent>[1] = {}) {
  const m = await mountAgent(AgentAssignments, options);
  const call = await m.live();
  const toggle = (app: string) => m.inDoc(`agent-assign-${app}`) as (Element & { checked?: boolean; disabled?: boolean }) | null;
  const posted = () => m.sent().filter((sent) => sent.method === 'POST').map((sent) => [sent.path, sent.body]);
  return { ...m, call, toggle, posted };
}

describe('AgentAssignments', () => {
  it('waits with its shape, then shows each app with what the agent does there and whether it is assigned', async () => {
    const s = await setup();
    expect(s.find('agent-assignments-loading').exists()).toBe(true);
    expect(s.find('agent-assignments').attributes('aria-busy')).toBe('true');
    await s.result(OP, { rows: [WHATSAPP, AUTOMATIONS] });
    expect(s.find('agent-assignments-loading').exists()).toBe(false);
    expect(s.find('agent-assignments').attributes('aria-busy')).toBe('false');
    const row = s.find('agent-app-whatsapp_inbox').text();
    expect(row).toContain('WhatsApp inbox');
    expect(row).toContain('Answers your customers.');
    expect([s.toggle('whatsapp_inbox')?.checked, s.toggle('flow')?.checked]).toEqual([false, true]);
    expect(s.toggle('whatsapp_inbox')?.getAttribute('aria-label')).toBe('The agent works in WhatsApp inbox');
  });

  it('its switch assigns the agent to the app and takes it off', async () => {
    const s = await setup();
    await s.result(OP, { rows: [WHATSAPP, AUTOMATIONS] });
    s.answer(200, { ...WHATSAPP, assigned: true });
    await ionChecked(s.toggle('whatsapp_inbox'), true);
    s.answer(200, { ...AUTOMATIONS, assigned: false });
    await ionChecked(s.toggle('flow'), false);
    expect(s.posted()).toEqual([
      ['/api/agent/assignments', { app: 'whatsapp_inbox' }],
      ['/api/agent/assignments/unassign', { app: 'flow' }],
    ]);
    expect(s.find('agent-assignments-refused').exists()).toBe(false);
  });

  it('a change the server refuses says why and paints the switch again as it was', async () => {
    const s = await setup();
    await s.result(OP, { rows: [WHATSAPP] });
    const before = s.toggle('whatsapp_inbox');
    s.answer(404, { error: { code: 'app_inactive', message: 'WhatsApp inbox is turned off.' } });
    await ionChecked(before, true);
    expect(s.find('agent-assignments-refused').text()).toContain('The change could not be saved.');
    expect(s.find('agent-assignments-refused').text()).toContain('WhatsApp inbox is turned off.');
    expect(s.toggle('whatsapp_inbox')).not.toBe(before);
    expect(s.toggle('whatsapp_inbox')?.checked).toBe(false);
  });

  it('an app the business has off says so and cannot be switched', async () => {
    const s = await setup();
    await s.result(OP, { rows: [{ ...WHATSAPP, active: false }, AUTOMATIONS] });
    expect(s.find('agent-app-off-whatsapp_inbox').text()).toBe('App not turned on');
    expect(s.find('agent-app-off-flow').exists()).toBe(false);
    expect([s.toggle('whatsapp_inbox')?.disabled, s.toggle('flow')?.disabled]).toEqual([true, false]);
  });

  it('whoever may only look sees the switches and cannot change them', async () => {
    const s = await setup({ session: READER });
    await s.result(OP, { rows: [WHATSAPP, AUTOMATIONS] });
    expect([s.toggle('whatsapp_inbox')?.disabled, s.toggle('flow')?.disabled]).toEqual([true, true]);
    expect(s.toggle('flow')?.checked).toBe(true);
  });

  it('says when no app gives it work', async () => {
    const s = await setup();
    await s.result(OP, { rows: [] });
    expect(s.find('agent-assignments-empty').text()).toContain('No app gives the agent work yet.');
  });

  it('a load that fails says so and tries again', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, OP), 'boom'));
    await flush();
    expect(s.find('agent-assignments-error').text()).toContain('The apps could not be loaded.');
    const streams = s.net.streams.length;
    await s.find('agent-assignments-retry').trigger('click');
    await flush();
    expect(s.net.streams.length).toBeGreaterThan(streams);
  });
});
