// ChatPageCard (CHAT-F01, F04, F13): the chat page's switch «Open to customers», with its state said under it, its
// address to copy and «QR code of the chat page», its icon alone, which opens the window every QR of the Hub opens with
// the page's card (`chat.page.cards`), its link to copy and its image as PNG or SVG.
import { describe, expect, it } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import QrCardsWindow from '../../../../base/frontend/components/QrCardsWindow.vue';
import QrShareActions from '../../../../base/frontend/components/QrShareActions.vue';
import { flush, ionChecked, mountChat } from '../__tests__/mount-chat';
import ChatPageCard from './ChatPageCard.vue';

const PAGE_URL = 'http://salon-aurora.localhost/chat';
const PROPS = { open: true, url: PAGE_URL };

type Toggle = HTMLElement & { checked?: boolean };

async function card(props: Partial<typeof PROPS> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountChat(ChatPageCard, { props: { ...PROPS, ...props }, locale });
  return {
    ...m,
    toggle: () => m.inDoc('chat-page-toggle') as Toggle,
    status: () => m.find('chat-page-status').text(),
    part: (name: string) => m.find(`chat-page-${name}`),
    qrWindow: () => m.wrapper.findComponent(QrCardsWindow),
  };
}

describe('ChatPageCard', () => {
  it('says the page is open, with its address to copy and the button of its QR, its icon alone', async () => {
    const s = await card();
    expect(s.part('card').find('h2').text()).toBe('Chat page');
    expect([s.toggle().textContent?.trim(), s.toggle().checked]).toEqual(['Open to customers', true]);
    expect(s.status()).toBe('Open');
    expect(s.part('url').text()).toBe(PAGE_URL);
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copy link'));
    expect(iconOnly(s.part('qr'))).toEqual(iconOnlyNamed('QR code of the chat page'));
    expect(s.qrWindow().props('open')).toBe(false);
  });

  it('opens the window of the page’s QR card, with its address to copy and its image', async () => {
    const s = await card();
    await s.part('qr').trigger('click');
    await flush();
    expect(s.qrWindow().props()).toMatchObject({
      open: true,
      source: 'chat.page.cards',
      params: undefined,
      title: 'QR code of the chat page',
      testid: 'chat-page-qr',
    });
    expect(s.wrapper.findComponent(QrShareActions).props()).toEqual({
      url: PAGE_URL,
      qr: { png: '/api/chat/page/qr?format=png', svg: '/api/chat/page/qr?format=svg' },
      testid: 'chat-page-qr',
    });
  });

  it('says a closed page with words, and keeps its address, which does not change', async () => {
    const s = await card({ open: false });
    expect([s.toggle().checked, s.status()]).toEqual([false, 'Closed']);
    expect(s.part('url').text()).toBe(PAGE_URL);
  });

  it('tells the page when the switch moves', async () => {
    const s = await card();
    await ionChecked(s.toggle(), false);
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('speaks Spanish', async () => {
    const open = await card({}, 'es');
    expect([open.toggle().textContent?.trim(), open.status()]).toEqual(['Abierta a los clientes', 'Abierta']);
    expect(iconOnly(open.part('qr'))).toEqual(iconOnlyNamed('Código QR de la página del chat'));
    expect(iconOnly(open.part('copy'))).toEqual(iconOnlyNamed('Copiar enlace'));
    expect((await card({ open: false }, 'es')).status()).toBe('Cerrada');
  });
});
