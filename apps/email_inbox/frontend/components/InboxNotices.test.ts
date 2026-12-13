// The notices above the inbox (the WORKBOOK's «Bandeja de entrada» and its states): «Reconnecting…» while the live
// connection comes back; the app off or no permission in place of the list; per account whose server refused its
// password (or Microsoft account whose permission stopped working), why nothing arrives, with «Go to Settings» for
// whoever configures (EMAIL_INBOX-F03); per account whose server has not answered for over an hour, that it is tried
// again by itself (F05).
import { describe, expect, it } from 'vitest';

import { account, click, EMPLOYEE, mountInbox } from '../__tests__/mount-inbox';
import InboxNotices from './InboxNotices.vue';

const NOW = new Date('2026-12-03T12:00:00Z');

async function mountNotices(props: Record<string, unknown>, session?: typeof EMPLOYEE, locale: 'en' | 'es' = 'en') {
  return mountInbox(InboxNotices, { session, locale, props: { status: 'live', error: null, accounts: [], now: NOW, ...props } });
}

describe('InboxNotices', () => {
  it('says «Reconnecting…» while the live connection comes back', async () => {
    const { find } = await mountNotices({ status: 'reconnecting' });
    expect(find('email-inbox-reconnecting').text()).toBe('Reconnecting…');
  });

  it('says the app is off, or that the person may not look', async () => {
    const off = await mountNotices({ error: { code: 'app_inactive', message: 'Off', status: 409 } });
    expect(off.find('email-inbox-inactive').text()).toContain('This app is not active in this business');
    const no = await mountNotices({ error: { code: 'permission_denied', message: 'No', status: 403 } });
    expect(no.find('email-inbox-forbidden').text()).toContain('You do not have permission');
  });

  it('says why nothing arrives from an account whose password was refused, with «Go to Settings» to who configures', async () => {
    const accounts = [account({ id: 'a2', address: 'info@salon.example', status: 'password_rejected' })];
    const { find, router } = await mountNotices({ accounts });
    expect(find('email-inbox-password-a2').text()).toContain(
      'The account info@salon.example no longer takes its password: until it is corrected, its email does not arrive and nothing is sent from it.',
    );
    await click(find('email-inbox-go-to-settings').element);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(router.currentRoute.value.path).toBe('/email_inbox/settings');
    const employee = await mountNotices({ accounts }, EMPLOYEE);
    expect(employee.find('email-inbox-password-a2').exists()).toBe(true);
    expect(employee.find('email-inbox-go-to-settings').exists()).toBe(false);
  });

  it('says why nothing arrives from a Microsoft account whose permission stopped working', async () => {
    const accounts = [account({ id: 'a3', address: 'ana@outlook.com', transport: 'graph', status: 'password_rejected' })];
    const { find } = await mountNotices({ accounts }, undefined, 'es');
    expect(find('email-inbox-password-a3').text()).toContain(
      'La cuenta ana@outlook.com ha perdido el permiso de Microsoft: hasta que se vuelva a iniciar sesión con Microsoft no llega su correo ni sale nada desde ella.',
    );
    expect(find('email-inbox-go-to-settings').exists()).toBe(true);
  });

  it('says an account could not be read only once its server has not answered for over an hour', async () => {
    const accounts = [
      account({ id: 'late', status: 'unreachable', unreachable_since: '2026-12-03T10:30:00Z' }),
      account({ id: 'recent', status: 'unreachable', unreachable_since: '2026-12-03T11:30:00Z' }),
    ];
    const { find } = await mountNotices({ accounts });
    expect(find('email-inbox-unreachable-late').text()).toBe(
      'The account citas@salon.example could not be read: its server does not answer. It is tried again by itself.',
    );
    expect(find('email-inbox-unreachable-recent').exists()).toBe(false);
  });
});
