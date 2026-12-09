// ChatPageCard (CHAT-F04, CHAT-F13): the chat page's state, said with words, and, while it is open, its address and QR
// handed to the platform's `QrShare` with the chat's words: «Scan to write to us», the business's name and logo. How
// `QrShare` copies, draws, prints and downloads is `base/frontend/components/QrShare.test.ts`'s.
import { describe, expect, it } from 'vitest';

import QrShare from '../../../../base/frontend/components/QrShare.vue';
import { mountChat } from '../__tests__/mount-chat';
import ChatPageCard from './ChatPageCard.vue';

const PAGE_URL = 'http://salon-aurora.localhost/p/salon-aurora/chat';
const PROPS = { open: true, url: PAGE_URL, businessName: 'Salón Aurora', logoUrl: '/media/logo.png' };

async function card(props: Partial<typeof PROPS> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountChat(ChatPageCard, { props: { ...PROPS, ...props }, locale, stubs: { QrShare: true } });
  return { ...m, status: () => m.find('chat-page-status').text(), share: () => m.wrapper.findComponent(QrShare) };
}

describe('ChatPageCard', () => {
  it('says the page is open and shares its address with the chat’s words, the business’s name and its logo', async () => {
    const s = await card();
    expect(s.find('chat-page-card').find('h2').text()).toBe('Chat page');
    expect(s.status()).toBe('Open');
    expect(s.share().props()).toEqual({
      url: PAGE_URL,
      scan: 'Scan to write to us',
      label: 'Salón Aurora',
      logo: '/media/logo.png',
      paperTitle: 'Chat page',
      alt: 'QR code of the chat page',
      fileName: 'chat-qr.png',
      testid: 'chat-page',
      sheetTestid: 'chat-qr-sheet',
    });
  });

  it('prints no logo the business does not have', async () => {
    expect((await card({ logoUrl: '' })).share().props('logo')).toBeUndefined();
  });

  it('says a closed page with words, and shares nothing until it opens', async () => {
    const s = await card({ open: false });
    expect(s.status()).toBe('Closed');
    expect(s.share().exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const open = await card({}, 'es');
    expect([open.status(), open.share().props('scan'), open.share().props('fileName')]).toEqual([
      'Abierta',
      'Escanea para escribirnos',
      'qr-chat.png',
    ]);
    expect((await card({ open: false }, 'es')).status()).toBe('Cerrada');
  });
});
