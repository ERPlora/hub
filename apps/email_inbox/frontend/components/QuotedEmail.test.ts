// The email the composer quotes behind «…» (EMAIL_INBOX-F12, F32): the one a reply answers, with who wrote it and when,
// and the one a forward carries, with who wrote it, when, its subject and to whom, then its text; the sender's address
// only to whoever may see it.
import { describe, expect, it } from 'vitest';

import { message, mountInbox } from '../__tests__/mount-inbox';
import QuotedEmail from './QuotedEmail.vue';

async function mountQuote(over = {}, locale: 'en' | 'es' = 'es', forward = true) {
  return mountInbox(QuotedEmail, {
    locale,
    props: { message: message({ quoted: '> Antes', ...over }), zone: 'Europe/Madrid', testid: 'fw', forward },
  });
}

const lines = (m: Awaited<ReturnType<typeof mountQuote>>) =>
  m.find('fw-forwarded').findAll('p').map((line) => line.text());

describe('QuotedEmail', () => {
  it('quotes the email a reply answers with who wrote it and when, then its text', async () => {
    const m = await mountQuote({}, 'en', false);
    expect(m.find('fw-quote').find('small').text()).toMatch(/^Carmen Ruiz · /);
    expect(m.find('fw-quote').find('p').text()).toBe('¿Podría pasar la cita del viernes a las 17:00?');
    expect(m.find('fw-forwarded').exists()).toBe(false);
  });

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
