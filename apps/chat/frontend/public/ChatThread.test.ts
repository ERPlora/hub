// The conversation on the chat page, painted with Bootstrap: oldest first, by days, the customer's messages on the right
// and the business's on the left with who answered on the first of each row; the time on each one, the web addresses of
// a text as links, the photos and videos in place and any other file as a link with its name and size. Above, «See
// earlier messages» while there are; while the first messages come, that they are coming; with none, the empty heading;
// a load that failed says so with «Try again». The support chat's own rules (`ui-parts`) group and label it.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { chatMessage as message, mountPage, PDF, PHOTO } from '../__tests__/mount-page';
import type { SupportChatAttachment } from '../lib/ui-parts';
import ChatThread from './ChatThread.vue';

const CLIP = { id: 'a2', name: 'pelo.mp4', content_type: 'video/mp4', size: 9000 };

const urls: Record<string, string> = { a1: 'blob:hub/photo', a2: 'blob:hub/clip', a3: '' };

async function thread(props: Record<string, unknown> = {}, locale = 'en') {
  return mountPage(ChatThread, {
    props: {
      messages: [],
      loading: false,
      failed: false,
      hasMore: false,
      label: 'Chat with Salón Aurora',
      emptyHeading: 'How can we help you?',
      agentName: 'Salón Aurora',
      attachmentUrl: (attachment: SupportChatAttachment) => urls[attachment.id] ?? '',
      ...props,
    },
    locale,
  });
}

afterEach(() => vi.restoreAllMocks());

describe('ChatThread', () => {
  it('with no message yet, says the empty heading, or that the conversation is coming', async () => {
    expect((await thread()).text('support-chat-empty')).toBe('How can we help you?');
    const coming = await thread({ loading: true });
    expect(coming.text('support-chat-loading')).toBe('Loading the conversation…');
    expect(coming.find('support-chat-empty').exists()).toBe(false);
  });

  it('puts the customer’s messages on the right and the business’s on the left, naming who answered once a row', async () => {
    const s = await thread({
      messages: [
        message('m1', { text: 'Hola' }),
        message('m2', { author: 'agent', author_name: 'Marta', text: 'Buenas' }),
        message('m3', { author: 'agent', author_name: 'Marta', text: '¿Qué necesitas?' }),
        message('m4', { author: 'agent', text: 'Sin nombre' }),
      ],
    });
    const rows = s.wrapper.findAll('[data-testid="support-chat-message"]');
    expect(rows.map((row) => row.attributes('data-author'))).toEqual(['customer', 'agent', 'agent', 'agent']);
    expect(rows.map((row) => row.classes('justify-content-end'))).toEqual([true, false, false, false]);
    expect(s.wrapper.findAll('[data-testid="support-chat-author"]').map((name) => name.text())).toEqual(['Marta', 'Salón Aurora']);
    expect(rows[0].text()).toContain('You');
    expect(s.wrapper.findAll('[data-testid="support-chat-day"]').map((day) => day.text())).toEqual(['Today']);
    expect(rows[0].find('time').text()).toMatch(/^\d{1,2}:\d{2}/);
  });

  it('makes a text’s web addresses links that open apart', async () => {
    const s = await thread({ messages: [message('m1', { author: 'agent', text: 'Mira https://salon.example/precios.' })] });
    const link = s.find('support-chat-text').find('a');
    expect([link.attributes('href'), link.attributes('target'), link.attributes('rel')]).toEqual([
      'https://salon.example/precios',
      '_blank',
      'noopener noreferrer',
    ]);
  });

  it('shows a photo and a video in place and any other file as a link with its name and size', async () => {
    const s = await thread({ messages: [message('m1', { text: '', attachments: [PHOTO, CLIP, PDF] })] });
    expect(s.find('support-chat-image').find('img').attributes()).toMatchObject({ src: 'blob:hub/photo', alt: 'color.jpg' });
    expect(s.find('support-chat-video').attributes('src')).toBe('blob:hub/clip');
    expect(s.find('support-chat-file').findAll('span').map((part) => part.text())).toEqual(['', 'cuidados.pdf', '179.7 kB']);
    expect([s.find('support-chat-file').attributes('target'), s.find('support-chat-file').attributes('download')]).toEqual(['_blank', undefined]);
  });

  it('shows as a file a photo that does not load', async () => {
    const s = await thread({ messages: [message('m1', { attachments: [PHOTO] })] });
    await s.find('support-chat-image').find('img').trigger('error');
    expect(s.find('support-chat-image').exists()).toBe(false);
    expect(s.text('support-chat-file')).toContain('color.jpg');
  });

  it('tells the page which file was pressed', async () => {
    const s = await thread({ messages: [message('m1', { attachments: [PDF] })] });
    // As the page does with a file still to bring: the link opens nothing by itself.
    document.addEventListener('click', (event) => event.preventDefault(), { capture: true, once: true });
    await s.find('support-chat-file').trigger('click');
    const [[attachment, event]] = s.wrapper.emitted('openAttachment') as [[SupportChatAttachment, MouseEvent]];
    expect([attachment.id, event instanceof MouseEvent]).toEqual(['a3', true]);
  });

  it('offers the earlier messages while there are, not while they come', async () => {
    const s = await thread({ messages: [message('m1')], hasMore: true });
    await s.press('support-chat-earlier');
    expect(s.wrapper.emitted('loadMore')).toHaveLength(1);
    await s.wrapper.setProps({ loading: true });
    expect(s.find('support-chat-earlier').attributes('disabled')).toBeDefined();
  });

  it('says a load that failed, keeping what was there, and «Try again» asks again', async () => {
    const s = await thread({ messages: [message('m1')], failed: true });
    expect(s.text('support-chat-failed')).toContain('The conversation could not be loaded.');
    expect(s.wrapper.findAll('[data-testid="support-chat-message"]')).toHaveLength(1);
    await s.press('support-chat-retry');
    expect(s.wrapper.emitted('retry')).toHaveLength(1);
  });

  it('is a log a screen reader follows, named after the business', async () => {
    const log = (await thread({ messages: [message('m1')] })).find('support-chat');
    expect([log.attributes('role'), log.attributes('aria-live'), log.attributes('aria-label')]).toEqual([
      'log',
      'polite',
      'Chat with Salón Aurora',
    ]);
  });

  it('speaks Spanish', async () => {
    const s = await thread({ messages: [message('m1')], hasMore: true }, 'es');
    expect(s.text('support-chat-day')).toBe('Hoy');
    expect(s.text('support-chat-earlier')).toBe('Ver mensajes anteriores');
  });
});
