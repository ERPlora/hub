// Where the customer writes on the chat page, in the website's Bootstrap: a text, files or both, sent in one go with the
// send button (its icon alone, its words in its label) or Enter on a keyboard. What is written leaves the box only once
// the server kept it; a refusal says why above the box and leaves everything as it was. Up to 5 files and 20 MB a
// message (the support chat's own limits); a file can be taken off before it goes. While the page does not let it send,
// nothing leaves and what is written waits. What the page asks with the message (the email) goes above the box.
import { ApiError } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { type MountedPage, mountPage, settle } from '../__tests__/mount-page';
import type { SupportChatDraft } from '../lib/ui-parts';
import ChatComposer from './ChatComposer.vue';

type Send = (draft: SupportChatDraft) => Promise<unknown>;

async function box(send: Send, { canSend = true, locale = 'en' } = {}) {
  const host = defineComponent({
    props: { canSend: Boolean },
    setup: (props) => () =>
      h(ChatComposer, { send, canSend: props.canSend }, { fields: () => h('p', { 'data-testid': 'fields' }, 'Email') }),
  });
  return mountPage(host, { props: { canSend }, locale });
}

const textOf = (s: MountedPage) => (s.find('support-chat-input').find('textarea').element as HTMLTextAreaElement).value;
const sendDisabled = (s: MountedPage) => s.find('support-chat-send').attributes('disabled') !== undefined;

async function attach(s: MountedPage, files: File[]): Promise<void> {
  const input = s.find('support-chat-attach-input').element as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: files, configurable: true });
  input.dispatchEvent(new Event('change'));
  await settle();
}

const photo = (name = 'color.jpg', size = 4) => new File([new Uint8Array(size)], name, { type: 'image/jpeg' });

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:hub/draft');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe('ChatComposer', () => {
  it('puts what the page asks above the box', async () => {
    expect((await box(vi.fn())).text('fields')).toBe('Email');
  });

  it('sends the text once written, empties the box once kept and tells the page', async () => {
    const send = vi.fn(async () => ({}));
    const s = await box(send);
    expect(sendDisabled(s)).toBe(true);
    await s.type('support-chat-input', '  ¿Tenéis hueco el sábado?  ');
    expect(sendDisabled(s)).toBe(false);
    await s.press('support-chat-send');
    expect(send).toHaveBeenCalledWith({ text: '¿Tenéis hueco el sábado?', attachments: [] });
    expect(textOf(s)).toBe('');
    expect(s.wrapper.findComponent(ChatComposer).emitted('sent')).toHaveLength(1);
  });

  it('sends with Enter on a keyboard, and Shift+Enter is a new line', async () => {
    const send = vi.fn(async () => ({}));
    const s = await box(send);
    await s.type('support-chat-input', 'Hola');
    const field = s.find('support-chat-input').find('textarea');
    await field.trigger('keydown', { key: 'Enter', shiftKey: true });
    expect(send).not.toHaveBeenCalled();
    await field.trigger('keydown', { key: 'Enter' });
    await settle();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('says above the box why a message did not leave, keeping what was written', async () => {
    const send = vi.fn(async () => Promise.reject(new ApiError(429, 'chat.too_many', 'Too many messages. Try again later.')));
    const s = await box(send);
    await s.type('support-chat-input', 'Hola');
    await s.press('support-chat-send');
    expect(s.text('support-chat-send-failed')).toBe('Too many messages. Try again later.');
    expect(textOf(s)).toBe('Hola');
    await s.type('support-chat-input', 'Hola otra vez');
    expect(s.find('support-chat-send-failed').exists()).toBe(false);
  });

  it('keeps what was written without a word when the page holds the message back', async () => {
    const s = await box(vi.fn(async () => false));
    await s.type('support-chat-input', 'Hola');
    await s.press('support-chat-send');
    expect([textOf(s), s.find('support-chat-send-failed').exists()]).toEqual(['Hola', false]);
  });

  it('while the page does not let it send, sends nothing and keeps what was written', async () => {
    const send = vi.fn(async () => ({}));
    const s = await box(send, { canSend: false });
    await s.type('support-chat-input', 'Hola');
    expect(sendDisabled(s)).toBe(true);
    await s.find('support-chat-input').find('textarea').trigger('keydown', { key: 'Enter' });
    await settle();
    expect([send.mock.calls.length, textOf(s)]).toEqual([0, 'Hola']);
    await s.wrapper.setProps({ canSend: true });
    expect(sendDisabled(s)).toBe(false);
  });

  it('sends the files attached, in base64, and one can be taken off before', async () => {
    const send = vi.fn(async () => ({}));
    const s = await box(send);
    await attach(s, [photo('a.jpg'), photo('b.jpg')]);
    expect(s.wrapper.findAll('[data-testid="support-chat-draft-file"]').map((file) => file.text())).toEqual(['a.jpg', 'b.jpg']);
    const remove = s.wrapper.findAll('[data-testid="support-chat-draft-remove"]')[0];
    expect([remove.attributes('aria-label'), remove.attributes('title')]).toEqual(['Remove a.jpg', 'Remove a.jpg']);
    await remove.trigger('click');
    await s.press('support-chat-send');
    expect(send).toHaveBeenCalledWith({ text: '', attachments: [{ name: 'b.jpg', content_type: 'image/jpeg', data: 'AAAAAA==' }] });
    expect(s.find('support-chat-draft-file').exists()).toBe(false);
  });

  it('takes up to 5 files a message and says which one it left out', async () => {
    const s = await box(vi.fn());
    await attach(s, ['1', '2', '3', '4', '5', '6'].map((n) => photo(`${n}.jpg`)));
    expect(s.wrapper.findAll('[data-testid="support-chat-draft-file"]')).toHaveLength(5);
    expect(s.text('support-chat-limit')).toBe('A message takes up to 5 files. 6.jpg was not attached.');
  });

  it('says what it does by the icon of each of its buttons, with no words of its own', async () => {
    const s = await box(vi.fn());
    for (const [testid, label] of [['support-chat-attach', 'Attach files'], ['support-chat-send', 'Send']]) {
      const button = s.find(testid);
      expect([button.text(), button.attributes('aria-label'), button.attributes('title')]).toEqual(['', label, label]);
    }
    expect(s.find('support-chat-input').find('textarea').attributes('aria-label')).toBe('Write a message…');
  });

  it('speaks Spanish', async () => {
    const s = await box(vi.fn(), { locale: 'es' });
    expect(s.find('support-chat-send').attributes('aria-label')).toBe('Enviar');
    expect(s.find('support-chat-input').find('textarea').attributes('placeholder')).toBe('Escribe un mensaje…');
  });
});
