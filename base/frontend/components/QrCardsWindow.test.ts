// QrCardsWindow: the window of a screen's QR cards before they leave, the one every QR of the Hub opens. It names a
// source (a read of an app that gives the cards) and its params, and shows the page the server makes of them, the same
// the PDF is printed from: one card alone, in a window as narrow as a receipt's, or a sheet of several on A4. Under it,
// buttons that are only their icon: «Download PDF», «Print on A4» (the page itself) and «Print on the receipt
// printer», one card per paper, whose notice names the printer. A print that fails says so; a screen adds its own
// buttons after them.
import { PaperModal } from '@erplora/ui/components';
import { toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';

import { browserDownloads, outOfTheAppAfterEach } from '../__tests__/app-download';
import { iconOnly, iconOnlyNamed } from '../__tests__/icon-only';
import { flush, mountBase } from '../__tests__/mount-base';
import { PrintRefused } from '../lib/print-paper';
import PageFrame from './PageFrame.vue';
import QrCardsWindow from './QrCardsWindow.vue';

const printFrame = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../lib/print', () => ({ printFrame }));

const SOURCE = 'online_order.qr_code.cards';
const PAGE = '/api/qr_cards/page';
const PDF = '/api/qr_cards/pdf';
const TICKET = '/api/qr_cards/print';
const FILE = { filename: 'Table QR codes.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 cards') };
const ASKED = { source: SOURCE, params: JSON.stringify({ table_ids: ['t4'] }) };

outOfTheAppAfterEach();
afterEach(() => printFrame.mockReset());

interface Opened {
  params?: Record<string, unknown>;
  sheet?: boolean;
  locale?: 'en' | 'es';
}

async function qrWindow(opened: Opened = {}) {
  const { sheet = false, locale = 'en' } = opened;
  const params = 'params' in opened ? opened.params : { table_ids: ['t4'] };
  const props = { open: true, source: SOURCE, params, title: 'QR of table 4', testid: 'table-qr', sheet };
  const m = await mountBase(QrCardsWindow, { props, locale });
  const part = (name: string) => m.find(`table-qr-${name}`);
  const frame = () => m.wrapper.findComponent(PageFrame);
  const enabled = (name: string) => !(part(name).element as HTMLElement & { disabled: boolean }).disabled;
  /** The page has come into its frame. */
  const arrives = async () => {
    frame().vm.$emit('ready');
    await flush();
  };
  const asked = (path: string) =>
    m.net.api.filter(({ url }) => url.includes(path)).map(({ url }) => Object.fromEntries(new URL(url, 'http://a.localhost').searchParams));
  return { ...m, part, frame, enabled, arrives, asked };
}

describe('QrCardsWindow', () => {
  it('shows the page of the source\'s cards, named by its title', async () => {
    const s = await qrWindow();
    expect(s.part('modal').attributes('aria-label')).toBe('QR of table 4');
    const src = new URL(s.frame().props('src') as string, 'http://a.localhost');
    expect([src.pathname, Object.fromEntries(src.searchParams)]).toEqual([PAGE, ASKED]);
    expect(s.frame().props()).toMatchObject({ title: 'QR of table 4', marker: '.qr-sheet' });
  });

  it('a source asked without params asks for its every card', async () => {
    const s = await qrWindow({ params: undefined });
    const src = new URL(s.frame().props('src') as string, 'http://a.localhost');
    expect(Object.fromEntries(src.searchParams)).toEqual({ source: SOURCE, params: '{}' });
  });

  it('its three buttons are only their icon, and the PDF and the A4 wait for the page', async () => {
    const s = await qrWindow();
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Download PDF'));
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Print on A4'));
    expect(iconOnly(s.part('ticket'))).toEqual(iconOnlyNamed('Print on the receipt printer'));
    expect([s.enabled('download'), s.enabled('print'), s.enabled('ticket')]).toEqual([false, false, true]);
    await s.arrives();
    expect([s.enabled('download'), s.enabled('print')]).toEqual([true, true]);
  });

  it('«Download PDF» saves the PDF of the same cards', async () => {
    const s = await qrWindow();
    await s.arrives();
    s.answerBy({ [PDF]: [200, FILE] });
    const saved = browserDownloads();
    await s.part('download').trigger('click');
    await flush();
    expect(s.asked(PDF)).toEqual([ASKED]);
    expect(saved.map((file) => file.name)).toEqual(['Table QR codes.pdf']);
  });

  it('a PDF that cannot be made says why', async () => {
    const s = await qrWindow();
    await s.arrives();
    s.answer(503, { error: { code: 'base.pdf_unavailable', message: 'The PDF cannot be made right now. Try again later.' } });
    await s.part('download').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('The QR codes could not be downloaded: The PDF cannot be made right now. Try again later.');
  });

  it('«Print on A4» prints the page the window shows', async () => {
    const s = await qrWindow();
    await s.arrives();
    await s.part('print').trigger('click');
    await flush();
    expect(printFrame).toHaveBeenCalledExactlyOnceWith(s.frame().find('iframe').element);
  });

  it('a print the device refuses says so, with its reason', async () => {
    printFrame.mockRejectedValue(new PrintRefused('failed', null));
    const s = await qrWindow();
    await s.arrives();
    await s.part('print').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith("The QR codes could not be printed: the device's print service did not open");
    expect(s.enabled('print')).toBe(true);
  });

  it('one card is alone, in a window as narrow as a receipt\'s; a sheet fills an A4 one', async () => {
    const one = await qrWindow();
    expect([one.wrapper.findComponent(PaperModal).props('sheet'), one.frame().props('fit')]).toEqual([false, true]);
    const sheet = await qrWindow({ params: {}, sheet: true });
    expect([sheet.wrapper.findComponent(PaperModal).props('sheet'), sheet.frame().props('fit')]).toEqual([true, false]);
  });

  it('the cards go to the receipt printer at once and the notice names its printer, or says they wait there', async () => {
    const s = await qrWindow({ params: { table_ids: ['t4', 't10'] }, sheet: true });
    s.answerBy({ [TICKET]: [200, { jobs: ['j1', 'j2'], printer: 'Till', waits_for_device: false }] });
    await s.part('ticket').trigger('click');
    await flush();
    expect(s.sent().find(({ path }) => path === TICKET)?.body).toEqual({ source: SOURCE, params: '{"table_ids":["t4","t10"]}' });
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    s.answerBy({ [TICKET]: [200, { jobs: ['j3'], printer: 'Till', waits_for_device: true }] });
    await s.part('ticket').trigger('click');
    await flush();
    expect(vi.mocked(toastWarning).mock.calls.at(-1)?.[0]).toContain('Till');
  });

  it('without Printing or a receipt printer it says why, with the server\'s words', async () => {
    const s = await qrWindow();
    s.answer(409, { error: { code: 'base.no_receipt_printer', message: 'There is no receipt printer: add one in Printing to print the QR.' } });
    await s.part('ticket').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('There is no receipt printer: add one in Printing to print the QR.');
  });

  it('a screen adds its own buttons after the three', async () => {
    const Opener = defineComponent(() => () =>
      h(QrCardsWindow, { open: true, source: SOURCE, title: 'Website QR', testid: 'table-qr' }, { actions: () => h('button', { 'data-testid': 'own-png' }, 'PNG') }),
    );
    const m = await mountBase(Opener);
    const footer = m.find('table-qr-ticket').element.parentElement;
    expect(footer?.lastElementChild?.getAttribute('data-testid')).toBe('own-png');
  });

  it('speaks Spanish', async () => {
    const s = await qrWindow({ locale: 'es' });
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Descargar PDF'));
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Imprimir en A4'));
    expect(iconOnly(s.part('ticket'))).toEqual(iconOnlyNamed('Imprimir en la impresora de tiques'));
  });
});
