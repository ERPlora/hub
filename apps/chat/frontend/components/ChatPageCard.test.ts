// ChatPageCard (CHAT-F04, CHAT-F13): the chat page's state, said with words, and, while it is open, its address to copy
// and its QR to print («Scan to write to us», the business's logo and name) or download. Copying, drawing and printing
// are the platform's `QrShare`.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { flush, mountChat } from '../__tests__/mount-chat';
import ChatPageCard from './ChatPageCard.vue';

const mocks = vi.hoisted(() => ({ print: vi.fn() }));
vi.mock('../../../../base/frontend/lib/print', () => ({ printPaper: mocks.print }));

const PAGE_URL = 'http://salon-aurora.localhost/p/salon-aurora/chat';
const PROPS = { open: true, url: PAGE_URL, businessName: 'Salón Aurora', logoUrl: '/media/logo.png' };

afterEach(() => mocks.print.mockReset());

async function card(props: Partial<typeof PROPS> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountChat(ChatPageCard, { props: { ...PROPS, ...props }, locale });
  const part = (name: string) => m.find(`chat-page-${name}`);
  return { ...m, part };
}

describe('ChatPageCard', () => {
  it('says the page is open and shares its address and its QR, each button only its icon', async () => {
    const s = await card();
    await vi.waitFor(() => expect(s.part('qr').exists()).toBe(true));
    expect(s.find('chat-page-card').find('h2').text()).toBe('Chat page');
    expect(s.part('status').text()).toBe('Open');
    expect(s.part('url').text()).toBe(PAGE_URL);
    expect(s.part('qr').attributes('alt')).toBe('QR code of the chat page');
    expect(iconOnly(s.part('copy'))).toEqual(iconOnlyNamed('Copy link'));
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Print QR'));
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Download QR'));
  });

  it('prints a card with «Scan to write to us», the QR, the business’s name and its logo', async () => {
    const s = await card();
    await vi.waitFor(() => expect(s.part('qr').exists()).toBe(true));
    await s.part('print').trigger('click');
    await flush();
    const [paper, options] = mocks.print.mock.calls[0] as [HTMLElement, { title: string }];
    const sheet = paper.querySelector('[data-testid="chat-qr-sheet-card"]');
    expect([...(sheet?.querySelectorAll('p') ?? [])].map((p) => p.textContent?.trim())).toEqual([
      'Scan to write to us',
      'Salón Aurora',
    ]);
    expect(paper.querySelector('img[src="/media/logo.png"]')).not.toBeNull();
    expect(options).toEqual({ title: 'Chat page' });
  });

  it('says a closed page with words, and shares nothing until it opens', async () => {
    const s = await card({ open: false });
    expect(s.part('status').text()).toBe('Closed');
    expect(s.part('url').exists()).toBe(false);
    expect(s.part('print').exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    expect((await card({}, 'es')).part('status').text()).toBe('Abierta');
    expect((await card({ open: false }, 'es')).part('status').text()).toBe('Cerrada');
  });
});
