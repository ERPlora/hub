// The inbox says when there is no agent to answer by itself, and why (WHATSAPP_INBOX-F20).
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { ADMIN, type MountOptions, mountInbox, OWNER, settle } from '../__tests__/mount-inbox';
import NoAgent from './NoAgent.vue';

vi.mock('../../../../base/frontend/lib/embedded', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../../base/frontend/lib/embedded')>()),
  readJsonBlock: () => ({ plan_url: 'https://erplora.com/plans' }),
}));

const NOTICE = 'whatsapp-inbox-no-agent';
const PLAN = { included: true, replies_per_month: 1000, missing: null as string | null };
const HERE = { app: 'whatsapp_inbox', name: 'WhatsApp inbox', icon: '', work: '', active: true, assigned: true };
const seesTheAgent = (session: SessionMe): SessionMe => ({
  ...session,
  permissions: [...session.permissions, 'agent.view'],
});

async function mount(state: { plan?: object; app?: object; spent?: boolean } = {}, options: MountOptions = {}) {
  const usage = { used: 999, limit: 1000, resets_at: null, spent: state.spent ?? false };
  const page = await mountInbox(NoAgent, { session: seesTheAgent(OWNER), api: () => Response.json(usage), ...options });
  await page.live();
  await page.result('agent.plan.get', { ...PLAN, ...state.plan });
  await page.result('agent.assignment.list', { rows: [{ ...HERE, ...state.app }] });
  await settle();
  return page;
}

describe('NoAgent', () => {
  it('says nothing while the agent works here', async () => {
    expect((await mount()).find(NOTICE).exists()).toBe(false);
  });

  it('says that the plan has none and leads the owner to the plans', async () => {
    const page = await mount({ plan: { included: false, missing: 'plan' } }, { locale: 'es' });
    expect(page.find(NOTICE).text()).toContain('No hay agente para contestar solo');
    expect(page.find(NOTICE).text()).toContain('Tu plan no lo incluye. Quien escribe no recibe ninguna respuesta automática');
    expect(page.find('whatsapp-inbox-no-agent-plans').attributes('href')).toBe('https://erplora.com/plans');
  });

  it('offers no plan to who does not buy for the business', async () => {
    const page = await mount({ plan: { included: false, missing: 'plan' } }, { session: seesTheAgent(ADMIN) });
    expect(page.find(NOTICE).exists()).toBe(true);
    expect(page.find('whatsapp-inbox-no-agent-plans').exists()).toBe(false);
  });

  it('a demo has none and buys none', async () => {
    const page = await mount({ plan: { included: false, missing: 'demo' } });
    expect(page.find(NOTICE).text()).toContain('A demo has no agent.');
    expect(page.find('whatsapp-inbox-no-agent-plans').exists()).toBe(false);
  });

  it('removed from WhatsApp, leads to where it is put back', async () => {
    const page = await mount({ app: { assigned: false } });
    expect(page.find(NOTICE).text()).toContain('You removed it from WhatsApp. Whoever writes gets no automatic answer');
    expect(page.find('whatsapp-inbox-no-agent-open').exists()).toBe(true);
  });

  it('says that its answers of the month are spent, with the plans', async () => {
    const page = await mount({ spent: true });
    expect(page.find(NOTICE).text()).toContain('It has no replies left to answer with this month. Whoever writes gets an apology');
    expect(page.find('whatsapp-inbox-no-agent-plans').exists()).toBe(true);
  });
});
