// What a customer asked the agent for that waits for the yes of the team, over the thread (WHATSAPP_INBOX-F22, F25).
import { describe, expect, it } from 'vitest';

import { click, errorFrame, flush, type MountOptions, mountInbox, settle } from '../__tests__/mount-inbox';
import ProposalsWaiting from './ProposalsWaiting.vue';

const LIST = 'whatsapp_inbox.proposal.list';
const CHANGE = {
  id: 'p1',
  conversation_id: 'c1',
  action: 'Cancel a reservation',
  about: 'Lucía · 18 Oct 2026 · 21:00',
  may_approve: true,
  expires_at: '2026-10-18T10:00:00Z',
  created_at: '2026-10-15T10:00:00Z',
};

async function mount(rows: object[], options: MountOptions = {}) {
  const page = await mountInbox(ProposalsWaiting, { props: { conversationId: 'c1' }, ...options });
  await page.live();
  await page.result(LIST, { rows }, { conversation_id: 'c1' });
  return page;
}
const button = (page: Awaited<ReturnType<typeof mount>>, which: 'yes' | 'no') => page.find(`whatsapp-inbox-proposal-${which}`).element as HTMLElement;

describe('ProposalsWaiting', () => {
  it('says what waits and takes the yes or the no with an icon alone, named', async () => {
    const page = await mount([CHANGE], { locale: 'es' });
    const text = page.find('whatsapp-inbox-proposal').text();
    expect(text).toContain('Cancel a reservation');
    expect(text).toContain('Lucía · 18 Oct 2026 · 21:00');
    expect(button(page, 'yes').getAttribute('aria-label')).toBe('Aprobar');
    expect(button(page, 'yes').textContent?.trim()).toBe('');
    await click(button(page, 'yes'));
    await settle();
    await click(button(page, 'no'));
    await settle();
    const sent = page.sent().filter((call) => call.method === 'POST');
    expect(sent.map((call) => call.body)).toEqual([{ id: 'p1', approve: true }, { id: 'p1', approve: false }]);
  });

  it('who may not cancel it can only say no, and reads who can', async () => {
    const page = await mount([{ ...CHANGE, may_approve: false }]);
    expect(page.find('whatsapp-inbox-proposal-yes').exists()).toBe(false);
    expect(page.find('whatsapp-inbox-proposal').text()).toContain('Someone who may cancel it has to approve it.');
    expect(page.find('whatsapp-inbox-proposal-no').exists()).toBe(true);
  });

  it('says why an answer was refused', async () => {
    const api = () => Response.json({ error: { code: 'x', message: 'This was already answered.' } }, { status: 409 });
    const page = await mount([CHANGE], { api });
    await click(button(page, 'no'));
    await settle();
    expect(page.find('whatsapp-inbox-proposal-refused').text()).toContain('This was already answered.');
  });

  it('is not there when nothing waits, and says so when it could not be read', async () => {
    const page = await mount([]);
    expect(page.find('whatsapp-inbox-proposal').exists()).toBe(false);
    page.net.lastStream().push(errorFrame(page.subId(LIST), 'internal_error'));
    await flush();
    expect(page.find('whatsapp-inbox-proposal-error').exists()).toBe(true);
  });
});
