// The thread of a conversation (EMAIL_INBOX-F09, F17): its emails and its internal notes from the oldest to the most
// recent, the older emails folded to one line (the last one, and any not sent yet or refused, open), «In reply to…» on
// an email that answers an earlier one than the email before it, «View earlier» while there are more, and its loading
// and error states.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';

import { click, message, mountInbox } from '../__tests__/mount-inbox';
import ThreadView from './ThreadView.vue';

const NEWEST_FIRST = [
  message({ id: 'm3', sent_at: '2026-12-03T10:00:00Z', subject: 'Re: Cambiar mi cita del viernes' }),
  message({ id: 'm2', sent_at: '2026-12-02T10:00:00Z', direction: 'outbound', origin: 'hub', status: 'failed', subject: 'Otra cosa' }),
  message({ id: 'm1', sent_at: '2026-12-01T10:00:00Z' }),
];
const NOTE = { id: 'n1', conversation_id: 'c1', text: 'Prefiere tardes', author_id: 'p1', author_name: 'Marta', created_at: '2026-12-02T12:00:00Z', can_delete: true };

async function mountThread(props: Record<string, unknown> = {}) {
  return mountInbox(
    { render: () => h(ThreadView, { conversationId: 'c1', subject: 'Cambiar mi cita del viernes', zone: 'Europe/Madrid', messages: NEWEST_FIRST, notes: [NOTE], loading: false, hasMore: false, ...props }, { note: ({ note }: { note: typeof NOTE }) => h('p', { 'data-testid': 'note' }, note.text) }) },
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('ThreadView', () => {
  it('puts the emails and the notes from the oldest to the most recent', async () => {
    const { wrapper } = await mountThread();
    const order = wrapper.findAll('[data-testid="email-inbox-message"], [data-testid="note"]').map((el) => el.attributes('data-testid'));
    expect(order).toEqual(['email-inbox-message', 'email-inbox-message', 'note', 'email-inbox-message']);
  });

  it('keeps the server’s order between emails of the same instant, the newest last and open', async () => {
    const same = '2026-12-03T10:00:00Z';
    const { wrapper } = await mountThread({
      messages: [message({ id: 'm3', sent_at: same, text: 'Tercero' }), message({ id: 'm2', sent_at: same, text: 'Segundo' }), message({ id: 'm1', sent_at: same, text: 'Primero' })],
      notes: [],
    });
    const shown = wrapper.findAll('[data-testid="email-inbox-message"]');
    expect(shown.map((el) => el.attributes('data-message-id'))).toEqual(['m1', 'm2', 'm3']);
    expect(shown.map((el) => el.classes().includes('ei-message--folded'))).toEqual([true, true, false]);
  });

  it('folds the older emails, and keeps open the last one and one that was refused', async () => {
    const { wrapper } = await mountThread();
    const folded = wrapper.findAll('[data-testid="email-inbox-message"]').map((el) => el.classes().includes('ei-message--folded'));
    expect(folded).toEqual([true, false, false]);
  });

  it('says the subject of an email only when it is not the thread’s', async () => {
    const { wrapper } = await mountThread();
    const subjects = wrapper.findAll('[data-testid="email-inbox-message-subject"]').map((el) => el.text());
    expect(subjects).toEqual(['Otra cosa']);
  });

  it('says which earlier email a reply answers when it is not the one before it, and takes the person there', async () => {
    const forked = [
      message({ id: 'm3', sent_at: '2026-12-03T10:00:00Z', answers_id: 'm1', text: 'Otra cosa' }),
      message({ id: 'm2', sent_at: '2026-12-02T10:00:00Z', direction: 'outbound', origin: 'hub', status: 'sent', from_name: 'Lucía', answers_id: 'm1' }),
      message({ id: 'm1', sent_at: '2026-12-01T10:00:00Z' }),
    ];
    const { find, wrapper } = await mountThread({ messages: forked, notes: [] });
    const lines = wrapper.findAll('[data-testid="email-inbox-message-reply-to"]').map((el) => el.text());
    expect(lines).toEqual(['In reply to Carmen Ruiz · Tue 11:00 AM']);
    const first = wrapper.findAll('[data-testid="email-inbox-message"]')[0];
    expect(first.classes()).toContain('ei-message--folded');
    const scrolled = vi.fn();
    const focused = vi.fn();
    Object.assign(first.element, { scrollIntoView: scrolled, focus: focused });
    await click(find('email-inbox-message-reply-to').element);
    expect(first.classes()).not.toContain('ei-message--folded');
    expect([scrolled.mock.calls.length, focused.mock.calls.length]).toEqual([1, 1]);
  });

  it('leaves the line out when the email it answers is not among those loaded', async () => {
    const { wrapper } = await mountThread({ messages: [message({ id: 'm9', answers_id: 'm0' }), ...NEWEST_FIRST.slice(1)], notes: [] });
    expect(wrapper.find('[data-testid="email-inbox-message-reply-to"]').exists()).toBe(false);
  });

  it('asks for the earlier emails while there are more', async () => {
    const { find, wrapper } = await mountThread({ hasMore: true });
    await click(find('email-inbox-earlier').element);
    expect(wrapper.findComponent(ThreadView).emitted('earlier')).toHaveLength(1);
    const all = await mountThread({ hasMore: false });
    expect(all.find('email-inbox-earlier').exists()).toBe(false);
  });

  it('asks to send again a refused email', async () => {
    const { find, wrapper } = await mountThread();
    await click(find('email-inbox-message-retry').element);
    expect(wrapper.findComponent(ThreadView).emitted('retry')).toEqual([[NEWEST_FIRST[1]]]);
  });

  it('says it is loading, or why it could not load', async () => {
    const loading = await mountThread({ messages: [], notes: [], loading: true });
    expect(loading.find('email-inbox-thread-loading').text()).toBe('Loading…');
    const failed = await mountThread({ messages: [], notes: [], error: 'Boom' });
    expect(failed.find('email-inbox-thread-error').text()).toContain('Boom');
  });
});

describe('ThreadView: answering and moving each email', () => {
  it('offers its actions to whoever may answer, moving only while the conversation has more than one email', async () => {
    const answers: unknown[][] = [];
    const { wrapper } = await mountInbox({
      render: () =>
        h(ThreadView, {
          conversationId: 'c1', subject: 'Cambiar mi cita del viernes', zone: 'Europe/Madrid', messages: NEWEST_FIRST, notes: [],
          loading: false, hasMore: false, actions: true,
          onAnswer: (...args: unknown[]) => answers.push(['answer', ...args]),
          onMove: (...args: unknown[]) => answers.push(['move', ...args]),
        }),
    });
    const last = wrapper.findAll('[data-testid="email-inbox-message"]').at(-1)!;
    await click(last.find('[data-testid="email-inbox-message-forward"]').element);
    expect(answers).toEqual([['answer', NEWEST_FIRST[0], 'forward']]);
    const alone = await mountThread({ messages: [NEWEST_FIRST[0]], actions: true });
    expect(alone.find('email-inbox-message-reply').exists()).toBe(true);
    expect(alone.find('email-inbox-message-more').exists()).toBe(false);
  });
});
