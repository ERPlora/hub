// ChatStart (CHAT-F06, CHAT-F11): what the first message of a conversation carries above the box, the customer's email,
// with the hidden field a person leaves empty and a robot fills. What the email lacks is said under it; a personal link
// that opens nothing, and where the link of an email's conversation went, are said above.
import { describe, expect, it } from 'vitest';

import { ionValue, mountChat, VISITOR } from '../__tests__/mount-chat';
import ChatStart from './ChatStart.vue';

const LOST = 'This link no longer opens any conversation. You can start another.';

type Field = HTMLElement & { value?: unknown; label?: string; type?: string; errorText?: string; fill?: string };

async function start(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountChat(ChatStart, {
    props: { email: '', website: '', error: '', lost: '', emailed: '', ...props },
    session: VISITOR,
    locale,
  });
  const field = (name: string) => m.inDoc(`chat-start-${name}`) as Field | null;
  return { ...m, field };
}

describe('ChatStart', () => {
  it('asks only for the email, with an outlined field in Material mode and no step of its own', async () => {
    const s = await start();
    expect(s.field('email')?.label).toBe('Email');
    expect(s.field('email')?.type).toBe('email');
    expect([s.field('email')?.fill, s.field('email')?.getAttribute('mode')]).toEqual(['outline', 'md']);
    expect(s.find('chat-start').findAll('h2, button, ion-button, form')).toHaveLength(0);
    expect(s.field('lost')).toBeNull();
    expect(s.field('emailed')).toBeNull();
  });

  it('gives the email as it is written', async () => {
    const s = await start({ email: 'carmen@' });
    expect(s.field('email')?.value).toBe('carmen@');
    await ionValue(s.field('email'), 'carmen@example.com', 'ionInput');
    expect(s.wrapper.emitted('update:email')).toEqual([['carmen@example.com']]);
  });

  it('says under the field what the email lacks', async () => {
    const s = await start({ email: 'carmen@', error: 'Enter a valid email address.' });
    expect(s.field('email')?.errorText).toBe('Enter a valid email address.');
    expect(s.field('email')?.classList.contains('ion-invalid')).toBe(true);
    const fine = await start({ email: 'carmen@example.com' });
    expect(fine.field('email')?.classList.contains('ion-invalid')).toBe(false);
  });

  it('carries the hidden field a person leaves empty and a robot fills', async () => {
    const s = await start();
    const trap = s.field('trap-input') as HTMLInputElement;
    expect(s.field('trap')?.hidden).toBe(true);
    expect(trap.tabIndex).toBe(-1);
    trap.value = 'http://spam.example';
    trap.dispatchEvent(new Event('input'));
    expect(s.wrapper.emitted('update:website')).toEqual([['http://spam.example']]);
  });

  it('says above that a personal link opens nothing any more', async () => {
    const s = await start({ lost: LOST });
    const lost = s.field('lost')!;
    expect(lost.textContent).toContain(LOST);
    expect(lost.compareDocumentPosition(s.field('email')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says above that the message went and where the link of its email’s conversation went', async () => {
    const s = await start({ email: 'carmen@example.com', emailed: 'carmen@example.com' });
    const emailed = s.field('emailed')!;
    expect(emailed.textContent?.trim()).toBe('Message sent. We have emailed carmen@example.com the link to continue this conversation.');
    expect(emailed.querySelector('[role]')?.getAttribute('role')).toBe('status');
    expect(emailed.compareDocumentPosition(s.field('email')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('speaks Spanish', async () => {
    const s = await start({ emailed: 'carmen@example.com' }, 'es');
    expect(s.field('email')?.label).toBe('Correo electrónico');
    expect(s.field('emailed')?.textContent?.trim()).toBe(
      'Mensaje enviado. Te hemos enviado a carmen@example.com el enlace para seguir esta conversación.',
    );
  });
});
