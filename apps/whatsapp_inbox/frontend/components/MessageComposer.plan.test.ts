// The composer when the plan's WhatsApp messages stop a send (WHATSAPP_INBOX-F13), or the number needs reconnecting
// (WHATSAPP_INBOX-F02): it says why, and «Upgrade plan» goes to the owner, on the web, with the pass.
import { applySurface } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { type Control, setupComposer as setup } from '../__tests__/composer';
import { ADMIN, click, EMPLOYEE, followUpgrade, ionValue, SIGNED } from '../__tests__/mount-inbox';
import type { ChannelOut } from '../operations/channel';

describe('MessageComposer: the plan’s messages (WHATSAPP_INBOX-F13)', () => {
  const CHANNEL: ChannelOut = {
    status: 'connected',
    phone_number: '+34910000000',
    display_name: 'Peluquería Ana',
    monthly_limit: 0,
    monthly_usage: 0,
    cap_reached: true,
    synced_at: '2026-10-15T09:00:00Z',
    manage_url: 'http://localhost:8001',
    plans_url: 'http://localhost:8001/store/plans',
  };
  const BLOCKED = { can_send: false, send_blocked: 'cap_reached' as const };

  it('a plan without WhatsApp messages: «Send» says so instead of sending, «Upgrade plan» for the owner', async () => {
    const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
    const blocked = s.find('whatsapp-inbox-composer-blocked');
    expect(blocked.attributes('data-code')).toBe('cap_reached');
    expect(blocked.text()).toContain('Your plan does not include WhatsApp messages: nothing can be sent.');
    expect(blocked.text()).not.toContain('next month');
    expect(s.send().disabled).toBe(true);
    expect((s.inDoc('whatsapp-inbox-composer-template') as Control).disabled).toBe(true);
    expect(s.find('whatsapp-inbox-composer-upgrade').attributes()).toMatchObject({
      href: 'http://localhost:8001/store/plans',
      target: '_blank',
      rel: 'noopener',
    });
    const employee = await setup(BLOCKED, 'en', { channel: CHANNEL, session: EMPLOYEE });
    expect(employee.find('whatsapp-inbox-composer-blocked').text()).toContain('Your plan does not include WhatsApp messages');
    expect(employee.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
    const admin = await setup(BLOCKED, 'en', { channel: CHANNEL, session: ADMIN });
    expect(admin.find('whatsapp-inbox-composer-blocked').exists()).toBe(true);
    expect(admin.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
  });

  it('the reason stays in sight with the composer folded', async () => {
    const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
    await ionValue(s.inDoc('whatsapp-inbox-composer-mode'), 'note');
    await click(s.inDoc('whatsapp-inbox-composer-cancel-note'));
    expect(s.find('whatsapp-inbox-composer-invite').exists()).toBe(true);
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('Your plan does not include WhatsApp messages');
  });

  // «Upgrade plan» sells, and everything that sells is web only (surface.ts): in the installed app the link opened
  // nothing, so there the box says why it cannot send, without the link.
  it('«Upgrade plan» sells: never on the app surfaces, where the box still says why it cannot send', async () => {
    applySurface('mobile');
    try {
      const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
      expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('Your plan does not include WhatsApp messages: nothing can be sent.');
      expect(s.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
    } finally {
      applySurface('web');
    }
  });

  it('«Upgrade plan» goes with the pass: already signed in on erplora.com (BASE-F11, hub#723)', async () => {
    const s = await setup(BLOCKED, 'en', { channel: CHANNEL });
    s.answer(200, { url: SIGNED });
    expect(await followUpgrade(s.find('whatsapp-inbox-composer-upgrade').element)).toBe(SIGNED);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/saas-pass', query: {}, body: { next: 'plan' } }]);
  });

  it('the month spent keeps its own words, with «Upgrade plan»; without the channel, only the words', async () => {
    const spent = await setup(BLOCKED, 'en', { channel: { ...CHANNEL, monthly_limit: 150, monthly_usage: 150 } });
    expect(spent.find('whatsapp-inbox-composer-blocked').text()).toContain("This month's WhatsApp messages of your plan are spent");
    expect(spent.find('whatsapp-inbox-composer-upgrade').text()).toBe('Upgrade plan');
    const unknown = await setup(BLOCKED);
    expect(unknown.find('whatsapp-inbox-composer-blocked').text()).toContain("This month's WhatsApp messages of your plan are spent");
    expect(unknown.find('whatsapp-inbox-composer-upgrade').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const s = await setup(BLOCKED, 'es', { channel: CHANNEL });
    expect(s.find('whatsapp-inbox-composer-blocked').text()).toContain('Tu plan no incluye mensajes de WhatsApp: no se puede enviar nada.');
    expect(s.find('whatsapp-inbox-composer-upgrade').text()).toBe('Mejorar el plan');
  });

  it('while the number needs reconnecting, «Send» says so as «Your number» does, never «not connected» (WHATSAPP_INBOX-F02)', async () => {
    const reconnect = { ...CHANNEL, status: 'reconnect_needed' as const, monthly_limit: 150, monthly_usage: 3, cap_reached: false };
    const off = { can_send: false, send_blocked: 'not_connected' as const };
    for (const [locale, said] of [
      ['en', 'The number needs reconnecting in Settings to send.'],
      ['es', 'Hay que reconectar el número en Ajustes para enviar.'],
    ] as const) {
      const s = await setup(off, locale, { channel: reconnect });
      const blocked = s.find('whatsapp-inbox-composer-blocked');
      expect(blocked.text(), locale).toBe(said);
      expect(blocked.text(), locale).not.toMatch(/not connected|no está conectado/);
      expect(s.send().disabled, locale).toBe(true);
    }
    // Disconnected for good, it is still «not connected».
    const gone = await setup(off, 'en', { channel: { ...reconnect, status: 'not_connected' } });
    expect(gone.find('whatsapp-inbox-composer-blocked').text()).toContain('WhatsApp is not connected');
  });
});
