import { applySurface } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import type { AgentPlanOut } from '../../../../frontend/generated/operation-types/agent';
import { BYE, errorFrame, flush, mountAgent, NEVER, PAID, READER, subId, WHATSAPP } from '../__tests__/mount-agent';
import AgentPage from './AgentPage.vue';

const PLAN = 'agent.plan.get';
const PLAN_URL = 'http://localhost:8001/store/plans?business=1';

async function setup(plan?: AgentPlanOut, options: Parameters<typeof mountAgent>[1] = {}) {
  document.head.innerHTML = `<script id="hub-home" type="application/json">${JSON.stringify({ name: 'Bar', plan_url: PLAN_URL })}</script>`;
  const m = await mountAgent(AgentPage, {
    answers: { '/api/agent/prohibitions': [200, { groups: NEVER }], '/api/agent/usage': [200, { used: 340, limit: 1500, resets_at: null, spent: false }] },
    ...options,
  });
  const call = await m.live();
  if (plan) await m.result(PLAN, plan);
  return { ...m, call };
}

afterEach(() => {
  applySurface('web');
  document.head.innerHTML = '';
});

describe('AgentPage', () => {
  it('waits for the plan before it says anything', async () => {
    const m = await setup();
    expect(m.find('agent-loading').exists()).toBe(true);
    expect(m.find('agent-assignments').exists()).toBe(false);
    expect(m.find('agent-missing').exists()).toBe(false);
  });

  it('with the agent in the plan: where it works, its replies a month and what it never does', async () => {
    const m = await setup(PAID, { locale: 'es' });
    await m.reopen();
    await m.result('agent.assignment.list', { rows: [WHATSAPP] });
    expect(m.find('agent-loading').exists()).toBe(false);
    expect(m.find('agent-app-whatsapp_inbox').exists()).toBe(true);
    expect(m.find('agent-quota').text()).toContain('Respuestas este mes');
    expect(m.find('agent-quota').text()).toContain('340 / 1500');
    expect(m.find('agent-never-money').exists()).toBe(true);
    expect(m.find('agent-missing').exists()).toBe(false);
  });

  it('once it thinks more, reads again what is left', async () => {
    const m = await setup(PAID, {
      answers: {
        '/api/agent/prohibitions': [200, { groups: NEVER }],
        '/api/agent/usage': [200, { used: 340, limit: 1500, resets_at: null, spent: false }],
        '/api/agent/settings': [200, { level: 'deep' }],
      },
    });
    await m.reopen();
    await m.result('agent.settings.get', { level: 'normal' });
    const asked = () => m.sent().filter((call) => call.path === '/api/agent/usage').length;
    const before = asked();
    await m.find('agent-level-deep').trigger('click');
    await flush();
    expect(asked()).toBe(before + 1);
  });

  it('the business of ERPlora, whose plan carries no figure, sees its month too', async () => {
    const m = await setup({ ...PAID, replies_per_month: null });
    expect(m.find('agent-quota').text()).toContain('340 / 1,500');
  });

  it('a plan that could not be read says so in its place, and the rest is there', async () => {
    const m = await setup();
    m.call.push(errorFrame(subId(m.client, PLAN), 'boom'));
    await flush();
    expect(m.find('agent-assignments').exists()).toBe(true);
    const streams = m.net.streams.length;
    await m.find('agent-quota').get('.ep-stat-card__retry').trigger('click');
    await flush();
    expect(m.net.streams.length).toBeGreaterThan(streams);
  });

  it('says it is reconnecting and keeps what it painted', async () => {
    const m = await setup(PAID);
    m.net.lastStream().push(BYE);
    await flush();
    expect(m.find('agent-reconnecting').exists()).toBe(true);
    expect(m.find('agent-assignments').exists()).toBe(true);
  });
});

describe('AgentPage without the agent', () => {
  const NO_PLAN: AgentPlanOut = { included: false, replies_per_month: 0, missing: 'plan' };

  it('a plan without it says what the agent does and offers the owner the plans', async () => {
    const m = await setup(NO_PLAN);
    const missing = m.find('agent-missing');
    expect(missing.text()).toContain('Your plan does not include the agent');
    expect(missing.text()).toContain('works for your business when nobody is there');
    expect(missing.get('a[data-testid="agent-see-plans"]').attributes('href')).toBe(PLAN_URL);
    expect(missing.get('a[data-testid="agent-see-plans"]').text()).toBe('See plans');
    expect(m.find('agent-assignments').exists()).toBe(false);
    expect(m.find('agent-quota').exists()).toBe(false);
  });

  it('offers nothing to whoever does not buy, nor inside the installed app', async () => {
    expect((await setup(NO_PLAN, { session: READER })).find('agent-see-plans').exists()).toBe(false);
    applySurface('mobile');
    expect((await setup(NO_PLAN)).find('agent-see-plans').exists()).toBe(false);
  });

  it('a demo says demos have no agent, without any plan', async () => {
    const m = await setup({ included: false, replies_per_month: 0, missing: 'demo' });
    expect(m.find('agent-missing').text()).toContain('Demos do not have the agent');
    expect(m.find('agent-see-plans').exists()).toBe(false);
  });
});
