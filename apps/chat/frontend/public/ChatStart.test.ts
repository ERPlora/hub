// ChatStart (CHAT-F06, CHAT-F11): what the first message of a conversation carries above the box, the customer's email,
// with the hidden field a person leaves empty and a robot fills. What the email lacks is said under it; a personal link
// that opens nothing, and where the link of an email's conversation went, are said above.
import { describe, expect, it } from 'vitest';

import { mountPage } from '../__tests__/mount-page';
import ChatStart from './ChatStart.vue';

const LOST = 'This link no longer opens any conversation. You can start another.';

async function start(props: Record<string, unknown> = {}, locale = 'en') {
  const m = await mountPage(ChatStart, { props: { email: '', website: '', error: '', lost: '', emailed: '', ...props }, locale });
  const field = (name: string) => m.find(`chat-start-${name}`);
  const label = () => m.wrapper.find(`label[for="${field('email').attributes('id')}"]`).text();
  const follows = (first: string, then: string) =>
    !!(field(first).element.compareDocumentPosition(field(then).element) & Node.DOCUMENT_POSITION_FOLLOWING);
  return { ...m, field, label, follows };
}

describe('ChatStart', () => {
  it('asks only for the email, in a field of its own with its label, and no step of its own', async () => {
    const s = await start();
    expect(s.label()).toBe('Email');
    expect(s.field('email').attributes()).toMatchObject({ type: 'email', autocomplete: 'email', name: 'email' });
    expect(s.find('chat-start').findAll('h2, button, form')).toHaveLength(0);
    expect([s.field('lost').exists(), s.field('emailed').exists()]).toEqual([false, false]);
  });

  it('gives the email as it is written', async () => {
    const s = await start({ email: 'carmen@' });
    expect((s.field('email').element as HTMLInputElement).value).toBe('carmen@');
    await s.type('chat-start-email', 'carmen@example.com');
    expect(s.wrapper.emitted('update:email')).toEqual([['carmen@example.com']]);
  });

  it('says under the field what the email lacks, for a screen reader too', async () => {
    const s = await start({ email: 'carmen@', error: 'Enter a valid email address.' });
    const email = s.field('email');
    expect(email.classes('is-invalid')).toBe(true);
    expect(email.attributes('aria-invalid')).toBe('true');
    expect(s.wrapper.find(`#${email.attributes('aria-describedby')}`).text()).toBe('Enter a valid email address.');
    const fine = await start({ email: 'carmen@example.com' });
    expect([fine.field('email').classes('is-invalid'), fine.field('email').attributes('aria-invalid')]).toEqual([false, undefined]);
  });

  it('carries the hidden field a person leaves empty and a robot fills', async () => {
    const s = await start();
    expect(s.field('trap').classes('visually-hidden')).toBe(true);
    expect(s.field('trap').attributes('aria-hidden')).toBe('true');
    expect((s.field('trap-input').element as HTMLInputElement).tabIndex).toBe(-1);
    await s.type('chat-start-trap-input', 'http://spam.example');
    expect(s.wrapper.emitted('update:website')).toEqual([['http://spam.example']]);
  });

  it('says above that a personal link opens nothing any more', async () => {
    const s = await start({ lost: LOST });
    expect(s.text('chat-start-lost')).toBe(LOST);
    expect(s.field('lost').attributes('role')).toBe('alert');
    expect(s.follows('lost', 'email')).toBe(true);
  });

  it('says above that the message went and where the link of its email’s conversation went', async () => {
    const s = await start({ email: 'carmen@example.com', emailed: 'carmen@example.com' });
    expect(s.text('chat-start-emailed')).toBe('Message sent. We have emailed carmen@example.com the link to continue this conversation.');
    expect(s.field('emailed').attributes('role')).toBe('status');
    expect(s.follows('emailed', 'email')).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await start({ emailed: 'carmen@example.com' }, 'es');
    expect(s.label()).toBe('Correo electrónico');
    expect(s.text('chat-start-emailed')).toBe(
      'Mensaje enviado. Te hemos enviado a carmen@example.com el enlace para seguir esta conversación.',
    );
  });
});
