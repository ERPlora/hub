// One email of the thread (EMAIL_INBOX-F09, F10, F12, F14): who sent it, to whom, when (on the business clock) and its
// subject when it changes; its body and its files; what was sent from the Hub with its state (Sending…, Sent, or Not
// sent with the server's reason and «Retry»); «From another program» for a reply sent from the mailbox's own program;
// «In reply to…» when it answers an earlier email than the one before it; an older email folded to one line until it
// is opened.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { click, message, mountInbox, words } from '../__tests__/mount-inbox';
import ThreadMessage from './ThreadMessage.vue';

async function mountMessage(over: Parameters<typeof message>[0] = {}, props: Record<string, unknown> = {}) {
  const m = await mountInbox(ThreadMessage, {
    props: { message: message(over), conversationId: 'c1', zone: 'Europe/Madrid', showSubject: false, collapsed: false, ...props },
  });
  return { ...m, said: (testid: string) => words(m.find(testid).element) };
}

// Thursday 3 December 2026, 13:00 in Madrid: the emails of the 3rd are of today.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('ThreadMessage', () => {
  it('says who sent it, from which address, to whom and when, on the business clock', async () => {
    const { said, find } = await mountMessage({ cc: [{ address: 'marta@salon.example', name: 'Marta' }] });
    expect(said('email-inbox-message-from')).toBe('Carmen Ruiz carmen@correo.example');
    expect(said('email-inbox-message-to')).toBe('To: citas@salon.example');
    expect(said('email-inbox-message-cc')).toBe('Cc: Marta <marta@salon.example>');
    expect(said('email-inbox-message-when')).toBe('10:42 AM');
    expect(find('email-inbox-message-when').attributes('title'), 'the whole date, at a hover').toBe('Dec 3, 2026, 10:42 AM');
  });

  it('says its subject only when it changes in the thread', async () => {
    const changed = await mountMessage({ subject: 'Otra cosa' }, { showSubject: true });
    expect(changed.said('email-inbox-message-subject')).toBe('Otra cosa');
    const same = await mountMessage();
    expect(same.find('email-inbox-message-subject').exists()).toBe(false);
  });

  it('says what was sent from the Hub is on its way, and then that it was sent', async () => {
    const sending = await mountMessage({ direction: 'outbound', origin: 'hub', status: 'sending', from_name: 'Lucía' });
    expect(sending.said('email-inbox-message-state')).toBe('Sending…');
    const sent = await mountMessage({ direction: 'outbound', origin: 'hub', status: 'sent', from_name: 'Lucía' });
    expect(sent.said('email-inbox-message-state')).toBe('Sent');
  });

  it('says why an email was not sent, with «Retry»', async () => {
    const { said, find, wrapper } = await mountMessage({
      direction: 'outbound',
      origin: 'hub',
      status: 'failed',
      error_message: '552 Message size exceeds maximum',
    });
    expect(said('email-inbox-message-state')).toBe('Not sent');
    expect(said('email-inbox-message-error')).toBe('552 Message size exceeds maximum');
    await click(find('email-inbox-message-retry').element);
    expect(wrapper.emitted('retry')).toHaveLength(1);
  });

  it('marks a reply sent from another program', async () => {
    const other = await mountMessage({ direction: 'outbound', origin: 'mailbox', status: 'received', from_name: 'Salón' });
    expect(other.said('email-inbox-message-origin')).toBe('From another program');
    expect(other.find('email-inbox-message-state').exists()).toBe(false);
    const mail = await mountMessage();
    expect(mail.find('email-inbox-message-origin').exists()).toBe(false);
  });

  it('shows its files and says when it could not be read whole', async () => {
    const { find } = await mountMessage({
      incomplete: true,
      attachments: [{ id: 'f1', name: 'cita.pdf', content_type: 'application/pdf', size: 2048, content_id: '' }],
    });
    expect(find('email-inbox-file-f1').exists()).toBe(true);
    expect(find('email-inbox-message-incomplete').text()).toBe('This email could not be read whole: this is what could be read.');
  });

  it('says where a folded email came from, on its one line', async () => {
    const { said } = await mountMessage({ direction: 'outbound', origin: 'mailbox', from_name: 'Salón' }, { collapsed: true });
    expect(said('email-inbox-message-origin')).toBe('From another program');
  });

  it('says which earlier email it answers, and asks to be taken there', async () => {
    const reply = { id: 'm1', name: 'Marta Sanz', at: '2026-12-01T08:05:00Z' };
    const { find, said, wrapper } = await mountMessage({}, { replyTo: reply });
    expect(said('email-inbox-message-reply-to')).toBe('In reply to Marta Sanz · Tue 9:05 AM');
    expect(find('email-inbox-message-reply-to').attributes('title')).toBe('Dec 1, 2026, 9:05 AM');
    await click(find('email-inbox-message-reply-to').element);
    expect(wrapper.emitted('goto')).toEqual([['m1']]);
    const plain = await mountMessage();
    expect(plain.find('email-inbox-message-reply-to').exists()).toBe(false);
  });

  it('opens when it is asked to, as a reply leads to it', async () => {
    const { find, wrapper } = await mountMessage({}, { collapsed: true });
    await wrapper.setProps({ collapsed: false });
    expect(find('email-inbox-body').exists()).toBe(true);
  });

  it('folds an older email to one line, and opens it at a tap', async () => {
    const { find, said } = await mountMessage({}, { collapsed: true });
    expect(said('email-inbox-message-summary')).toBe('CR Carmen Ruiz ¿Podría pasar la cita del viernes a las 17:00? 10:42 AM');
    expect(find('email-inbox-body').exists()).toBe(false);
    await click(find('email-inbox-message-summary').element);
    expect(find('email-inbox-body').exists()).toBe(true);
  });
});

describe('ThreadMessage: its Bcc and its actions', () => {
  it('says its Bcc to whoever may see it, and nothing to whoever may not', async () => {
    const seen = await mountMessage({ direction: 'outbound', origin: 'hub', status: 'sent', bcc: [{ address: 'jefa@salon.example', name: 'Marta' }] });
    expect(seen.said('email-inbox-message-bcc')).toBe('Bcc: Marta <jefa@salon.example>');
    const hidden = await mountMessage({ bcc: null });
    expect(hidden.find('email-inbox-message-bcc').exists()).toBe(false);
  });

  it('offers to answer it, answer all, forward it and move it, and tells the thread', async () => {
    const m = await mountMessage({}, { actions: true, canMove: true });
    await click(m.find('email-inbox-message-reply-all').element);
    expect(m.wrapper.emitted('answer')).toEqual([['replyAll']]);
    expect(m.find('email-inbox-message-more').exists()).toBe(true);
    const reader = await mountMessage();
    expect(reader.find('email-inbox-message-reply').exists()).toBe(false);
  });
});
