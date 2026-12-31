import { describe, expect, it } from 'vitest';

import { flush, mountAgent, NEVER } from '../__tests__/mount-agent';
import AgentProhibitions from './AgentProhibitions.vue';

const PATH = '/api/agent/prohibitions';

describe('AgentProhibitions', () => {
  it('lists each group with what the agent never does there and why, with nothing to press', async () => {
    const m = await mountAgent(AgentProhibitions, { answers: { [PATH]: [200, { groups: NEVER }] } });
    expect(m.find('agent-never-loading').exists()).toBe(true);
    await flush();
    expect(m.find('agent-never-loading').exists()).toBe(false);
    const money = m.find('agent-never-money');
    expect(money.get('h3').text()).toBe('Money');
    expect(money.findAll('li').map((item) => item.text())).toEqual(['ChargeTaking money needs a person.']);
    expect(m.find('agent-never-data').findAll('li')).toHaveLength(2);
    expect(m.wrapper.findAll('button, ion-button, ion-toggle')).toHaveLength(0);
  });

  it('a load that fails says so and asks again', async () => {
    const m = await mountAgent(AgentProhibitions, { answers: { [PATH]: [500, { error: { code: 'boom', message: 'It broke.' } }] } });
    await flush();
    expect(m.find('agent-never-error').text()).toContain('This list could not be loaded.');
    m.answer(200, { groups: NEVER });
    await m.find('agent-never-retry').trigger('click');
    await flush();
    expect(m.find('agent-never-error').exists()).toBe(false);
    expect(m.find('agent-never-money').exists()).toBe(true);
  });

  it('an empty list says so', async () => {
    const m = await mountAgent(AgentProhibitions, { answers: { [PATH]: [200, { groups: [] }] } });
    await flush();
    expect(m.find('agent-never-empty').text()).toContain('Nothing is on this list.');
  });
});
