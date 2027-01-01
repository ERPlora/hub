import { describe, expect, it } from 'vitest';

import { flush, mountAgent } from '../__tests__/mount-agent';
import AgentQuota from './AgentQuota.vue';

const USAGE = '/api/agent/usage';
const month = (used: number, spent = false) => ({ used, limit: 1000, resets_at: '2027-01-01T00:00:00Z', spent });

async function setup(answer: [number, unknown], locale: 'en' | 'es' = 'es') {
  const m = await mountAgent(AgentQuota, { locale, answers: { [USAGE]: answer } });
  await flush();
  return m;
}

describe('AgentQuota', () => {
  it('says how many replies were used this month and how many there are', async () => {
    const m = await setup([200, month(340)]);
    const card = m.find('agent-quota');
    expect(card.text()).toContain('Respuestas este mes');
    expect(card.text()).toContain('340 / 1000');
    expect(card.text()).toContain('Usadas de las que tienes al mes');
    expect(card.text()).not.toContain('Agotadas');
  });

  it('says when there is none left', async () => {
    const m = await setup([200, month(1000, true)], 'en');
    expect(m.find('agent-quota').text()).toContain('All used');
  });

  it('says when what is left is not enough for a deep reply', async () => {
    const m = await setup([200, month(999, true)]);
    expect(m.find('agent-quota').text()).toContain('999 / 1000');
    expect(m.find('agent-quota').text()).toContain('Solo queda una normal');
  });

  it('a month that cannot be read is an error with its retry, never a figure', async () => {
    const m = await setup([503, { error: { code: 'agent.usage_unavailable', message: 'No' } }]);
    const card = m.find('agent-quota');
    expect(card.text()).not.toContain('/');
    const asked = () => m.sent().filter((call) => call.path === USAGE).length;
    const before = asked();
    await card.get('.ep-stat-card__retry').trigger('click');
    await flush();
    expect(asked()).toBe(before + 1);
  });
});
