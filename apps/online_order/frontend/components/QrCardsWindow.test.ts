// QrCardsWindow (ONLINE_ORDER-F02): the window of the tables' QR cards before they are printed or downloaded, one
// table's («View QR» of its row) or the sheet of the list («Print sheet»). It shows the page the server makes, the
// same the PDF is printed from: one table's card alone, in a window as narrow as a receipt's, or the A4 sheet. Under it,
// buttons that are only their icon: «Download PDF», the PDF of the same tables, «Print on A4», the page itself, and for
// one table «Print on the receipt printer», whose notice names the printer. A print that fails says so.
import { PaperModal } from '@erplora/ui/components';
import { toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, outOfTheAppAfterEach } from '../../../../base/frontend/__tests__/app-download';
import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import PageFrame from '../../../../base/frontend/components/PageFrame.vue';
import { PrintRefused } from '../../../../base/frontend/lib/print-paper';
import { flush, mountOnlineOrder } from '../__tests__/mount-online-order';
import QrCardsWindow from './QrCardsWindow.vue';

const printFrame = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../../../../base/frontend/lib/print', () => ({ printFrame }));

const PAGE = '/api/online_order/qr_codes/page';
const TICKET = '/api/online_order/qr_codes/print';
const PDF = '/api/online_order/qr_codes/pdf';
const FILE = { filename: 'Table QR codes.pdf', content_type: 'application/pdf', content_base64: btoa('%PDF-1.7 cards') };

outOfTheAppAfterEach();
afterEach(() => printFrame.mockReset());

async function qrWindow(tableIds: string[] | null = ['t4'], locale: 'en' | 'es' = 'en') {
  const title = tableIds ? 'QR of table 4' : 'QR codes of the tables';
  const m = await mountOnlineOrder(QrCardsWindow, { props: { open: true, tableIds, title }, locale });
  const part = (name: string) => m.find(`online-order-qr-window-${name}`);
  const frame = () => m.wrapper.findComponent(PageFrame);
  const enabled = (name: string) => !(part(name).element as HTMLElement & { disabled: boolean }).disabled;
  /** The page has come into its frame. */
  const arrives = async () => {
    frame().vm.$emit('ready');
    await flush();
  };
  const asked = () => m.net.api.filter(({ url }) => url.includes(PDF)).map(({ url }) => new URL(url, 'http://a.localhost').searchParams.getAll('table_ids'));
  return { ...m, part, frame, enabled, arrives, asked };
}

describe('QrCardsWindow', () => {
  it('shows the page of the cards of the tables asked for, named by its title', async () => {
    const s = await qrWindow(['t4', 't10']);
    expect(s.part('modal').attributes('aria-label')).toBe('QR of table 4');
    expect(s.frame().props()).toMatchObject({ src: `${PAGE}?table_ids=t4&table_ids=t10`, title: 'QR of table 4', marker: '.qr-sheet' });
  });

  it('the sheet of every table asks for none by id', async () => {
    const s = await qrWindow(null);
    expect(s.frame().props('src')).toBe(PAGE);
  });

  it('its two buttons are only their icon, and wait for the page', async () => {
    const s = await qrWindow();
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Download PDF'));
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Print on A4'));
    expect([s.enabled('download'), s.enabled('print')]).toEqual([false, false]);
    await s.arrives();
    expect([s.enabled('download'), s.enabled('print')]).toEqual([true, true]);
  });

  it('«Download PDF» saves the PDF of the same tables', async () => {
    const s = await qrWindow(['t4']);
    await s.arrives();
    s.answerBy({ [PDF]: [200, FILE] });
    const saved = browserDownloads();
    await s.part('download').trigger('click');
    await flush();
    expect(s.asked()).toEqual([['t4']]);
    expect(saved.map((file) => file.name)).toEqual(['Table QR codes.pdf']);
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
    expect(toastError).toHaveBeenCalledWith("The sheet could not be printed: the device's print service did not open");
    expect(s.enabled('print')).toBe(true);
  });

  it('one table\'s card is alone, in a window as narrow as a receipt\'s; the sheet fills an A4 one', async () => {
    const one = await qrWindow(['t4']);
    expect([one.wrapper.findComponent(PaperModal).props('sheet'), one.frame().props('fit')]).toEqual([false, true]);
    const sheet = await qrWindow(null);
    expect([sheet.wrapper.findComponent(PaperModal).props('sheet'), sheet.frame().props('fit')]).toEqual([true, false]);
  });

  it('one table\'s card goes to the receipt printer from a button that is only its icon; the sheet has none', async () => {
    const one = await qrWindow(['t4']);
    expect(iconOnly(one.part('ticket'))).toEqual(iconOnlyNamed('Print on the receipt printer'));
    const two = await qrWindow(['t4', 't10']);
    expect(two.part('ticket').exists()).toBe(false);
  });

  it('the receipt printer\'s card is sent at once and the notice names its printer, or says it waits there', async () => {
    const s = await qrWindow(['t4']);
    s.answerBy({ [TICKET]: [200, { job_id: 'j1', printer: 'Till', waits_for_device: false }] });
    await s.part('ticket').trigger('click');
    await flush();
    expect(s.sent().find(({ path }) => path === TICKET)?.body).toEqual({ id: 't4' });
    expect(toastSuccess).toHaveBeenCalledWith('Sent to Till.');
    s.answerBy({ [TICKET]: [200, { job_id: 'j2', printer: 'Till', waits_for_device: true }] });
    await s.part('ticket').trigger('click');
    await flush();
    expect(vi.mocked(toastWarning).mock.calls.at(-1)?.[0]).toContain('Till');
  });

  it('without Printing or a receipt printer it says why, with the server\'s words', async () => {
    const s = await qrWindow(['t4']);
    s.answer(409, { error: { code: 'online_order.no_receipt_printer', message: 'There is no receipt printer: add one in Printing to print the QR.' } });
    await s.part('ticket').trigger('click');
    await flush();
    expect(toastError).toHaveBeenCalledWith('There is no receipt printer: add one in Printing to print the QR.');
  });

  it('speaks Spanish', async () => {
    const s = await qrWindow(['t4'], 'es');
    expect(iconOnly(s.part('download'))).toEqual(iconOnlyNamed('Descargar PDF'));
    expect(iconOnly(s.part('print'))).toEqual(iconOnlyNamed('Imprimir en A4'));
    expect(iconOnly(s.part('ticket'))).toEqual(iconOnlyNamed('Imprimir en la impresora de tiques'));
  });
});
