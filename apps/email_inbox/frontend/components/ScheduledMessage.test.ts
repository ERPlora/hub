// A scheduled email (EMAIL_INBOX-F28 to F30), at the end of its thread or on a new email's page: who scheduled it, to
// whom, its text and «Scheduled for 16/12 at 8:00» on the business clock; for whoever scheduled it, «Send now», «Change
// the time» and «Cancel the send», each an icon with its name. One that could not leave says «Not sent» with why,
// «Retry» and «Change the time». Everyone else only reads it.
import { SendLaterDialog } from '@erplora/ui/components';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { draftOut } from '../__tests__/draft-out';
import { click, mountInbox, prop, words } from '../__tests__/mount-inbox';
import ScheduledMessage from './ScheduledMessage.vue';

const LATER = draftOut({ status: 'scheduled', send_at: '2026-12-16T07:00:00Z', text: 'Hola, Lucía:\nOs lo reservo.' });
const FAILED = draftOut({ status: 'failed', send_at: '2026-12-15T07:00:00Z', error: 'La cuenta pide revisar la contraseña.' });

async function mountOne(draft = LATER, props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'es') {
  const m = await mountInbox(ScheduledMessage, { locale, props: { draft, zone: 'Europe/Madrid', ...props } });
  const said = (testid: string) => words(m.find(testid).element);
  const icon = (testid: string) => m.find(testid);
  return { ...m, said, icon };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('ScheduledMessage', () => {
  it('says who scheduled it, to whom, what it says and when it leaves, on the business clock', async () => {
    const m = await mountOne();
    expect(m.said('email-inbox-scheduled-from')).toBe('Luis Gil');
    expect(m.said('email-inbox-scheduled-to')).toBe('Para: Lucía Ferrer');
    expect(m.said('email-inbox-scheduled-text')).toBe('Hola, Lucía: Os lo reservo.');
    expect(m.said('email-inbox-scheduled-state')).toBe('Programado para el 16/12 a las 8:00');
  });

  it('names whom it goes to as the conversation does when its addresses are not shown', async () => {
    const m = await mountOne(draftOut({ ...LATER, to: null }), { contact: 'Lucía Ferrer' });
    expect(m.said('email-inbox-scheduled-to')).toBe('Para: Lucía Ferrer');
  });

  it('gives whoever scheduled it «Send now», «Change the time» and «Cancel the send», icons with their names', async () => {
    const m = await mountOne(LATER, {}, 'en');
    const names = ['send-now', 'reschedule', 'cancel'].map((id) => {
      const button = m.icon(`email-inbox-scheduled-${id}`);
      expect(words(button.element), 'an icon alone').toBe('');
      return [button.attributes('aria-label'), button.attributes('title')];
    });
    expect(names).toEqual([
      ['Send now', 'Send now'],
      ['Change the time', 'Change the time'],
      ['Cancel the send', 'Cancel the send'],
    ]);
    const when = m.find('email-inbox-scheduled-when').element.parentElement;
    expect(when?.contains(m.icon('email-inbox-scheduled-send-now').element), 'together with when, so both go under the name').toBe(true);
    await click(m.icon('email-inbox-scheduled-send-now').element);
    await click(m.icon('email-inbox-scheduled-cancel').element);
    expect(Object.keys(m.wrapper.emitted())).toEqual(expect.arrayContaining(['send-now', 'cancel']));
  });

  it('changes the time with «Send later», from now on', async () => {
    const m = await mountOne();
    const dialog = () => m.wrapper.findComponent(SendLaterDialog as unknown as Component);
    expect(prop(dialog(), 'open')).toBe(false);
    await click(m.icon('email-inbox-scheduled-reschedule').element);
    expect([prop(dialog(), 'open'), prop(dialog(), 'timeZone')]).toEqual([true, 'Europe/Madrid']);
    dialog().vm.$emit('schedule', '2026-12-16T08:00:00.000Z');
    expect(m.wrapper.emitted('reschedule')).toEqual([['2026-12-16T08:00:00.000Z']]);
  });

  it('says why one was not sent, with «Retry» and «Change the time»', async () => {
    const m = await mountOne(FAILED);
    expect(m.said('email-inbox-scheduled-state')).toBe('No enviado La cuenta pide revisar la contraseña. Reintentar');
    expect(m.icon('email-inbox-scheduled-send-now').exists()).toBe(false);
    await click(m.icon('email-inbox-scheduled-retry').element);
    expect(m.wrapper.emitted('send-now')).toHaveLength(1);
    expect(m.icon('email-inbox-scheduled-reschedule').exists()).toBe(true);
  });

  it('offers «Take the draft», with its words, on one whose author is gone or lost the account', async () => {
    for (const draft of [LATER, FAILED]) {
      const m = await mountOne(draftOut({ ...draft, mine: false, orphan: true }));
      const take = m.icon('email-inbox-scheduled-take');
      expect(words(take.element)).toBe('Tomar el borrador');
      expect(['send-now', 'reschedule', 'cancel', 'retry'].filter((id) => m.icon(`email-inbox-scheduled-${id}`).exists())).toEqual([]);
      await click(take.element);
      expect(m.wrapper.emitted('take')).toHaveLength(1);
    }
    const reader = await mountOne(draftOut({ ...LATER, mine: false, orphan: true }), { canTake: false });
    expect(reader.icon('email-inbox-scheduled-take').exists()).toBe(false);
  });

  it('leaves somebody else’s to read, without its buttons', async () => {
    for (const draft of [LATER, FAILED]) {
      const m = await mountOne(draftOut({ ...draft, mine: false }));
      const buttons = ['send-now', 'reschedule', 'cancel', 'retry', 'take'].filter((id) => m.icon(`email-inbox-scheduled-${id}`).exists());
      expect(buttons).toEqual([]);
    }
  });

  it('keeps its buttons still while what was asked is on its way', async () => {
    const m = await mountOne(LATER, { busy: true });
    const still = ['send-now', 'reschedule', 'cancel'].map((id) => (m.icon(`email-inbox-scheduled-${id}`).element as HTMLButtonElement).disabled);
    expect(still).toEqual([true, true, true]);
  });
});
