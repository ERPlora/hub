// Google's app password in «Connect an account» (EMAIL_INBOX-F01): the steps in their order, under why it is asked, and
// the button that opens Google's page where one is created, in another tab and in Spanish too.
import { describe, expect, it } from 'vitest';

import { mountInbox } from '../__tests__/mount-inbox';
import GoogleAppPassword from './GoogleAppPassword.vue';

const PAGE = 'https://myaccount.google.com/apppasswords';

type Link = HTMLElement & { href?: string; target?: string; rel?: string };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountInbox(GoogleAppPassword, { locale });
  const steps = () => m.find('email-inbox-connect-google').findAll('ol > li').map((step) => step.text());
  const button = () => m.find('email-inbox-connect-google-app-passwords').element as Link;
  return { ...m, steps, button };
}

describe('GoogleAppPassword', () => {
  it('says why, and the four steps in their order', async () => {
    const s = await setup();
    expect(s.find('email-inbox-connect-google').text()).toContain('Google needs an app password');
    expect(s.steps()).toEqual([
      'Turn on 2-Step Verification in your Google account.',
      "Open the app passwords page signed in with this mailbox's Google account.",
      'Create an app password.',
      'Paste it here.',
    ]);
  });

  it('reads as a numbered list with its button under it, with the theme’s look and none of its own', async () => {
    const s = await setup();
    const notice = s.find('email-inbox-connect-google');
    expect(notice.classes()).toContain('ep-prose');
    expect(notice.find('ol + ion-button').attributes('data-testid')).toBe('email-inbox-connect-google-app-passwords');
  });

  it('opens Google’s app passwords page in another tab, from a button that says so', async () => {
    const s = await setup();
    const { href, target, rel } = s.button();
    expect([href, target, rel]).toEqual([PAGE, '_blank', 'noopener noreferrer']);
    expect(s.button().textContent?.trim()).toBe('Create an app password');
    // Its words say what it does: no icon beside them, which would only repeat them.
    expect(s.button().querySelector('[slot]')).toBeNull();
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect(s.find('email-inbox-connect-google').text()).toContain('Google pide una contraseña de aplicación');
    expect(s.steps()).toEqual([
      'Enciende la verificación en dos pasos de tu cuenta de Google.',
      'Abre la página de contraseñas de aplicación con la cuenta de Google de este buzón.',
      'Crea una contraseña de aplicación.',
      'Pégala aquí.',
    ]);
    expect(s.button().textContent?.trim()).toBe('Crear una contraseña de aplicación');
  });
});
