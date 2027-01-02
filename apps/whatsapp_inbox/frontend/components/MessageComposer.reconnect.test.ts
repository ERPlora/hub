// The composer while the number needs reconnecting (WHATSAPP_INBOX-F02): «Send» says so as «Your number» does.
import { describe, expect, it } from 'vitest';

import { setupComposer as setup } from '../__tests__/composer';
import type { ChannelOut } from '../../../../frontend/generated/operation-types/whatsapp_inbox';

describe('MessageComposer: a number to reconnect (WHATSAPP_INBOX-F02)', () => {
  const CHANNEL: ChannelOut = {
    status: 'connected',
    phone_number: '+34910000000',
    display_name: 'Peluquería Ana',
    synced_at: '2026-10-15T09:00:00Z',
    manage_url: 'http://localhost:8001',
  };

  it('while the number needs reconnecting, «Send» says so as «Your number» does, never «not connected» (WHATSAPP_INBOX-F02)', async () => {
    const reconnect = { ...CHANNEL, status: 'reconnect_needed' as const };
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
