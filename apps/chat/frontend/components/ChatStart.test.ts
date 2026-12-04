// ChatStart (CHAT-F06, CHAT-F11): the first step of the chat page, «Write to us» with the customer's name and email and
// «Start», and under it who uses those details, linking the privacy policy. What a field lacks is said under it, with
// what was written kept; a personal link that opens nothing is said above.
import { describe, expect, it, vi } from 'vitest';

import { pressEnter } from '../../../../base/frontend/__tests__/settings-form';
import { ionValue, mountChat, VISITOR } from '../__tests__/mount-chat';
import ChatStart from './ChatStart.vue';

const openExternalLink = vi.hoisted(() => vi.fn((_url: string, event: Event) => event.preventDefault()));
vi.mock('@erplora/ui/shell', async (original) => ({ ...(await original<object>()), openExternalLink }));

const PRIVACY = 'https://erplora.com/legal/privacy/';
const LOST = 'This link no longer opens any conversation. You can start another.';

type Field = HTMLElement & { value?: unknown; label?: string; type?: string; errorText?: string; fill?: string };

async function start(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountChat(ChatStart, {
    props: { businessName: 'Salón Aurora', privacyPolicyUrl: PRIVACY, lost: '', initial: null, refused: null, ...props },
    session: VISITOR,
    locale,
  });
  const field = (name: string) => m.inDoc(`chat-start-${name}`) as Field | null;
  /** «Start», or Enter in a field: the form is submitted. */
  const begin = () => pressEnter(m.inDoc('chat-start'));
  return { ...m, field, begin };
}

describe('ChatStart', () => {
  it('asks for the name and the email, with an outlined field in Material mode', async () => {
    const s = await start();
    expect(s.find('chat-start').find('h2').text()).toBe('Write to us');
    expect([s.field('name')?.label, s.field('email')?.label]).toEqual(['Name', 'Email']);
    expect(s.field('email')?.type).toBe('email');
    for (const name of ['name', 'email']) {
      expect([s.field(name)?.fill, s.field(name)?.getAttribute('mode')]).toEqual(['outline', 'md']);
    }
    expect(s.field('begin')?.textContent?.trim()).toBe('Start');
    expect(s.field('begin')?.type).toBe('submit');
    expect(s.field('lost')).toBeNull();
  });

  it('says who uses the details, and opens the privacy policy outside the page', async () => {
    const s = await start();
    expect(s.field('privacy')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Your details will be used by Salón Aurora to answer you, and ERPlora will process them on behalf of Salón Aurora. ' +
        'Read the privacy policy.',
    );
    const link = s.field('privacy')?.querySelector('a');
    expect(link?.getAttribute('href')).toBe(PRIVACY);
    link?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(openExternalLink).toHaveBeenCalledWith(PRIVACY, expect.any(MouseEvent));
  });

  it('starts with the name and the email as written, without the spaces around them', async () => {
    const s = await start();
    await ionValue(s.field('name'), ' Carmen Ruiz ', 'ionInput');
    await ionValue(s.field('email'), 'carmen@example.com ', 'ionInput');
    await s.begin();
    expect(s.wrapper.emitted('start')).toEqual([[{ name: 'Carmen Ruiz', email: 'carmen@example.com', website: '' }]]);
  });

  it('says under each field what it lacks, keeping what was written, and starts nothing', async () => {
    const s = await start();
    await s.begin();
    expect([s.field('name')?.errorText, s.field('email')?.errorText]).toEqual(['Enter your name.', 'Enter your email.']);
    expect(s.field('name')?.classList.contains('ion-invalid')).toBe(true);
    await ionValue(s.field('name'), 'Carmen', 'ionInput');
    expect(s.field('name')?.errorText).toBeFalsy();
    await ionValue(s.field('email'), 'carmen@', 'ionInput');
    await s.begin();
    expect(s.field('email')?.errorText).toBe('Enter a valid email address.');
    expect(s.field('email')?.value).toBe('carmen@');
    expect(s.wrapper.emitted('start')).toBeUndefined();
  });

  it('carries the hidden field a person leaves empty and a robot fills', async () => {
    const s = await start();
    const trap = s.field('trap-input') as HTMLInputElement;
    expect(s.field('trap')?.hidden).toBe(true);
    trap.value = 'http://spam.example';
    trap.dispatchEvent(new Event('input'));
    await ionValue(s.field('name'), 'Bot', 'ionInput');
    await ionValue(s.field('email'), 'bot@example.com', 'ionInput');
    await s.begin();
    expect(s.wrapper.emitted('start')).toEqual([[{ name: 'Bot', email: 'bot@example.com', website: 'http://spam.example' }]]);
  });

  it('comes back with what was written and, under its field, why the server refused it', async () => {
    const refused = { email: 'Enter a valid email address.' };
    const s = await start({ initial: { name: 'Carmen', email: 'carmen@gmail', website: '' }, refused });
    expect([s.field('name')?.value, s.field('email')?.value]).toEqual(['Carmen', 'carmen@gmail']);
    expect([s.field('name')?.errorText, s.field('email')?.errorText]).toEqual([undefined, refused.email]);
    expect(s.field('email')?.classList.contains('ion-invalid')).toBe(true);
    await ionValue(s.field('email'), 'carmen@gmail.com', 'ionInput');
    expect(s.field('email')?.errorText).toBeFalsy();
    await s.begin();
    expect(s.wrapper.emitted('start')).toEqual([[{ name: 'Carmen', email: 'carmen@gmail.com', website: '' }]]);
  });

  it('says above that a personal link opens nothing any more', async () => {
    const s = await start({ lost: LOST });
    expect(s.field('lost')?.textContent).toContain(LOST);
  });

  it('speaks Spanish', async () => {
    const s = await start({}, 'es');
    expect(s.find('chat-start').find('h2').text()).toBe('Escríbenos');
    expect([s.field('name')?.label, s.field('email')?.label]).toEqual([
      'Nombre',
      'Correo electrónico',
    ]);
    expect(s.field('begin')?.textContent?.trim()).toBe('Empezar');
    expect(s.field('privacy')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Tus datos los usará Salón Aurora para contestarte, y ERPlora los tratará por encargo de Salón Aurora. Lee la ' +
        'política de privacidad.',
    );
  });
});
