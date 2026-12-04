// QrShare: a public address of the business to share as it is: copied beside it, its QR drawn on the device and,
// under it, printed on a card to cut out (the logo if given, what scanning does, the QR and what it opens) or
// downloaded as a PNG. Both wait while the QR is drawn or printed; one that cannot be drawn is said instead of a
// blank square.
import { toastError, toastSuccess } from '@erplora/ui/shell';
import QRCode from 'qrcode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, outOfTheAppAfterEach } from '../__tests__/app-download';
import { iconOnly, iconOnlyNamed } from '../__tests__/icon-only';
import { flush, mountBase } from '../__tests__/mount-base';
import { PrintRefused } from '../lib/print-paper';
import QrShare from './QrShare.vue';

const mocks = vi.hoisted(() => ({ print: vi.fn() }));
vi.mock('../lib/print', () => ({ printPaper: mocks.print }));

const CHAT = 'http://bar-pepe.localhost/p/bar-pepe/chat';
const LOGO = 'data:image/png;base64,LOGO';
const PROPS = {
  url: CHAT,
  scan: 'Scan to write to us',
  label: 'Bar Pepe',
  paperTitle: 'Chat address',
  alt: 'QR code of the chat',
  fileName: 'chat-qr.png',
  testid: 'chat-share',
  sheetTestid: 'chat-qr-sheet',
};

outOfTheAppAfterEach();
afterEach(() => {
  mocks.print.mockReset();
  vi.restoreAllMocks();
});

async function opened(options: { locale?: 'en' | 'es'; logo?: string } = {}) {
  const props = options.logo ? { ...PROPS, logo: options.logo } : PROPS;
  const m = await mountBase(QrShare, { props, locale: options.locale });
  const by = (part: string) => m.find(`chat-share-${part}`);
  await vi.waitFor(() => expect(by('qr').exists()).toBe(true));
  return { ...m, by };
}

const isDisabled = (el: { element: Element }) => (el.element as HTMLElement & { disabled: boolean }).disabled;

describe('QrShare', () => {
  it('shows the address to copy, its QR and the print and download buttons, each only its icon', async () => {
    const s = await opened();
    expect(s.by('url').text()).toBe(CHAT);
    expect(s.by('qr').attributes('alt')).toBe('QR code of the chat');
    expect(s.by('qr').attributes('src')).toBe(await QRCode.toDataURL(CHAT, { errorCorrectionLevel: 'M', margin: 2, width: 600 }));
    expect([iconOnly(s.by('copy')), iconOnly(s.by('print')), iconOnly(s.by('download'))]).toEqual([
      iconOnlyNamed('Copy link'),
      iconOnlyNamed('Print QR'),
      iconOnlyNamed('Download QR'),
    ]);
  });

  it('copies the address and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const s = await opened();
    await s.by('copy').trigger('click');
    await flush();
    expect(writeText).toHaveBeenCalledWith(CHAT);
    expect(toastSuccess).toHaveBeenCalledWith('Link copied');
  });

  it('prints one card with the logo, what scanning does, the QR and what it opens, under the paper’s title', async () => {
    const s = await opened({ logo: LOGO });
    await s.by('print').trigger('click');
    await flush();
    const [paper, options] = mocks.print.mock.calls[0] as [HTMLElement, { title: string }];
    const cards = [...paper.querySelectorAll('[data-testid="chat-qr-sheet-card"]')];
    expect(cards.map((card) => [...card.querySelectorAll('p')].map((p) => p.textContent?.trim()))).toEqual([
      ['Scan to write to us', 'Bar Pepe'],
    ]);
    expect([...cards[0].querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([LOGO, s.by('qr').attributes('src')]);
    expect(options).toEqual({ title: 'Chat address' });
  });

  it('waits while it prints, and can print again after', async () => {
    let done!: () => void;
    mocks.print.mockReturnValue(new Promise<void>((resolve) => (done = resolve)));
    const s = await opened();
    await s.by('print').trigger('click');
    await flush();
    expect([isDisabled(s.by('print')), isDisabled(s.by('download'))]).toEqual([true, true]);
    done();
    await flush();
    expect([isDisabled(s.by('print')), isDisabled(s.by('download'))]).toEqual([false, false]);
  });

  it('a QR that cannot be printed is said with its reason', async () => {
    mocks.print.mockRejectedValue(new PrintRefused('failed', null));
    const s = await opened();
    await s.by('print').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith("The QR could not be printed: the device's print service did not open");
  });

  it('downloads the QR as a PNG under the name it is given', async () => {
    const saved = browserDownloads();
    const s = await opened();
    await s.by('download').trigger('click');
    await flush();
    expect(saved.map((file) => [file.name, file.blob.type])).toEqual([['chat-qr.png', 'image/png']]);
    const bytes = new Uint8Array(await saved[0].blob.arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(1, 4))).toBe('PNG');
  });

  it('a QR that cannot be drawn is said, and nothing can be printed or downloaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(QRCode, 'toDataURL').mockRejectedValue(new Error('too long') as never);
    const m = await mountBase(QrShare, { props: PROPS });
    await vi.waitFor(() => expect(m.find('chat-share-qr-error').exists()).toBe(true));
    expect(m.find('chat-share-qr-error').text()).toContain('The QR could not be drawn.');
    expect(m.find('chat-share-qr').exists()).toBe(false);
    expect([isDisabled(m.find('chat-share-print')), isDisabled(m.find('chat-share-download'))]).toEqual([true, true]);
  });

  it('speaks Spanish', async () => {
    const s = await opened({ locale: 'es' });
    expect([iconOnly(s.by('print')), iconOnly(s.by('download'))]).toEqual([iconOnlyNamed('Imprimir QR'), iconOnlyNamed('Descargar QR')]);
  });
});
