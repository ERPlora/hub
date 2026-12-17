// The email a forward carries below its text (EMAIL_INBOX-F32), as the composer shows it behind «…»: who wrote it,
// when, its subject and to whom, then its text; the sender's address only to whoever may see it.
import { describe, expect, it } from 'vitest';

import { message, mountInbox } from '../__tests__/mount-inbox';
import ForwardedQuote from './ForwardedQuote.vue';

async function mountQuote(over = {}, locale: 'en' | 'es' = 'es') {
  return mountInbox(ForwardedQuote, {
    locale,
    props: { message: message({ quoted: '> Antes', ...over }), zone: 'Europe/Madrid', testid: 'fw' },
  });
}

const lines = (m: Awaited<ReturnType<typeof mountQuote>>) =>
  m.find('fw-forwarded').findAll('p').map((line) => line.text());

describe('ForwardedQuote', () => {
  it('says who wrote it, when, its subject and to whom, then its text, in the reader’s language', async () => {
    const m = await mountQuote();
    const [first, sender, date, subject, to, text] = lines(m);
    expect([first, sender, subject, to]).toEqual([
      '---------- Mensaje reenviado ----------',
      'De: Carmen Ruiz <carmen@correo.example>',
      'Asunto: Cambiar mi cita del viernes',
      'Para: citas@salon.example',
    ]);
    expect(date).toMatch(/^Fecha: .*2026/);
    expect(text).toBe('¿Podría pasar la cita del viernes a las 17:00?\n\n> Antes');
  });

  it('names the sender without the address to whoever may not see it', async () => {
    const m = await mountQuote({ from_address: null, to: null }, 'en');
    expect(lines(m).slice(0, 2)).toEqual(['---------- Forwarded message ----------', 'From: Carmen Ruiz']);
    expect(lines(m).some((line) => line.startsWith('To:'))).toBe(false);
  });
});
