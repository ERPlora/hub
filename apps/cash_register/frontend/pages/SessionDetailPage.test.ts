// Cash register → the detail of a session (CASH_REGISTER-F11, F16; the old `erp-cashregister-session-
// detail`): «Session detail · S-…» with Back, the summary in its card with the session's counts beside it, a single
// table below, its movements, and «Print» (the X or Z report to the receipt printer's queue, or on the device when no receipt printer takes it: the
// browser's dialog; inside the installed app, its print screen, hub#455). A session that does not exist says so;
// a failed read offers to retry. Everything re-runs by itself. The session is at its own address, which «Copy link» copies.
import { CopyLinkButton, DataTable } from '@erplora/ui/components';
import { AppPage, toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { click, errorFrame, flush, mountCash } from '../__tests__/mount-cash-register';
import { SESSION } from '../components/__tests__/session';
import ClosingReport from '../components/ClosingReport.vue';
import SessionCounts from '../components/SessionCounts.vue';
import SessionLines from '../components/SessionLines.vue';
import SessionSummary from '../components/SessionSummary.vue';
import { PrintRefused } from '../../../../base/frontend/lib/print-paper';
import * as print from '../lib/print';
import SessionDetailPage from './SessionDetailPage.vue';
import { accessibleName } from '../../../../base/frontend/__tests__/mount-base';

const OP = 'cash_register.session.get';

afterEach(() => {
  vi.restoreAllMocks();
});

const QUEUED = { report: 'z', job_id: 'j1', printer: 'Counter', waits_for_device: false };
/** No receipt printer takes the report: the print fails with why, and the device prints it. */
const BROWSER = { error: { code: 'cash_register.no_printer', message: 'No receipt printer takes this report.' } };

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountCash(SessionDetailPage, { path: '/cash_register/sessions/s1', props: { id: 's1' }, locale });
  await m.live();
  return m;
}

describe('SessionDetailPage', () => {
  it('reads the session of its address, under Cash register’s tabs with Back to the sessions', async () => {
    const m = await setup();
    expect(m.params(OP)).toEqual([{ session_id: 's1' }]);
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('backHref')).toBe('/cash_register/sessions');
    expect((page.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['sessions', 'settings']);
    expect(m.find('cash-register-detail-loading').exists()).toBe(true);
  });

  it('the session is at its own address: «Copy link» in the bar copies it, for whoever sees the session', async () => {
    const m = await setup();
    expect(m.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    await m.result(OP, SESSION);
    expect(m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton).attributes('data-testid')).toBe('cash-register-detail-copy-link');
  });

  it('shows the summary, the movements and the counts of the session', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    expect(m.find('cash-register-detail-title').text()).toBe('Session detail · S-261014-0001');
    expect(m.find('cash-register-detail-title').find('.ep-text-whole').text()).toBe('S-261014-0001');
    expect(m.wrapper.findComponent(SessionSummary).props('session')).toEqual(SESSION);
    expect(m.wrapper.findComponent(SessionLines).props('query')).toEqual({ session_id: 's1' });
    expect(m.wrapper.findComponent(SessionCounts).props('sessionId')).toBe('s1');
    expect(m.wrapper.findComponent(ClosingReport).props('session')).toEqual(SESSION);
  });

  it('shows a single table: the summary in its card with the counts beside it, and the movements below at their own height', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    const overview = m.find('cash-register-detail-overview');
    expect(m.find('cash-register-detail-summary-heading').text()).toBe('Summary');
    expect(overview.findComponent(SessionSummary).exists()).toBe(true);
    expect(overview.findComponent(SessionCounts).exists()).toBe(true);
    const tables = m.wrapper.findAllComponents(DataTable);
    expect(tables).toHaveLength(1);
    expect(tables[0].props()).toMatchObject({ testid: 'cash-register-session-movements', title: 'Movements', fill: false });
    expect(overview.element.compareDocumentPosition(tables[0].element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('«Print» sends the report to the receipt printer and says where (CASH_REGISTER-F16)', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    const printed = vi.spyOn(print, 'printPaper').mockResolvedValue(undefined);
    m.answer(200, QUEUED);
    await click(m.find('cash-register-detail-print').element);
    expect(m.sent()).toEqual([{ method: 'POST', path: '/api/cash_register/sessions/print', query: {}, body: { session_id: 's1' } }]);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Sent to Counter.');
    expect(printed).not.toHaveBeenCalled();
  });

  it('with no device printing that printer now, it says the report waits in its queue, never «Sent to»', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    m.answer(200, { ...QUEUED, waits_for_device: true });
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastWarning)).toHaveBeenCalledExactlyOnceWith(
      "In Counter's queue, but no device is printing now: it comes out once the one next to that printer is on and set up in Printing › Devices.",
    );
    expect(vi.mocked(toastSuccess)).not.toHaveBeenCalled();
  });

  it('with no printer chosen it goes to the first receipt printer, and says when it waits for a device', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    m.answer(200, { ...QUEUED, printer: null });
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Sent to print.');
    m.answer(200, { ...QUEUED, printer: null, waits_for_device: true });
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastWarning)).toHaveBeenCalledExactlyOnceWith(
      'In the print queue, but no device is printing now: it comes out once the one next to the printer is on and set up in Printing › Devices.',
    );
  });

  it('says it in Spanish: where the report went, or that it waits in the queue', async () => {
    const m = await setup('es');
    await m.result(OP, SESSION);
    m.answer(200, { ...QUEUED, printer: null });
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastSuccess)).toHaveBeenCalledWith('Enviado a imprimir.');
    m.answer(200, { ...QUEUED, printer: null, waits_for_device: true });
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastWarning)).toHaveBeenCalledExactlyOnceWith(
      'En la cola de impresión, pero ahora ningún dispositivo está imprimiendo: saldrá cuando el que está junto a la impresora esté encendido y dado de alta en Impresión › Dispositivos.',
    );
  });

  it('no receipt printer takes it: the browser prints the report alone, without an error', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    const printed = vi.spyOn(print, 'printPaper').mockResolvedValue(undefined);
    m.answer(409, BROWSER);
    await click(m.find('cash-register-detail-print').element);
    expect(printed).toHaveBeenCalledOnce();
    expect((printed.mock.calls[0][0] as HTMLElement).dataset.testid).toBe('cash-register-report');
    // Titled with the report and the session: the print job's name and the file «Save as PDF» proposes (hub#455).
    expect(printed.mock.calls[0][1]).toEqual({ title: 'Cash closing (Z) · S-261014-0001' });
    expect(vi.mocked(toastSuccess)).not.toHaveBeenCalled();
    expect(vi.mocked(toastError)).not.toHaveBeenCalled();
  });

  it('an open session prints its partial report, titled so (hub#455)', async () => {
    const m = await setup('es');
    await m.result(OP, { ...SESSION, status: 'open', expected_hidden: false });
    const printed = vi.spyOn(print, 'printPaper').mockResolvedValue(undefined);
    m.answer(409, BROWSER);
    await click(m.find('cash-register-detail-print').element);
    expect(printed.mock.calls[0][1]).toEqual({ title: 'Informe parcial (X) · S-261014-0001' });
  });

  it('in the installed app, a print the app refuses says why (hub#455)', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    vi.spyOn(print, 'printPaper').mockRejectedValue(new PrintRefused('outdated', 'Command print_document not found'));
    m.answer(409, BROWSER);
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastError)).toHaveBeenCalledExactlyOnceWith('Could not print: this version of the ERPlora app cannot print; update it');
  });

  it('a refusal says «Could not print» with the server\'s words, and nothing prints', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    const printed = vi.spyOn(print, 'printPaper').mockResolvedValue(undefined);
    m.answer(403, { error: { code: 'permission_denied', message: 'You may not print.' } });
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('Could not print. You may not print.');
    expect(printed).not.toHaveBeenCalled();
  });

  it('a print the browser refuses is said', async () => {
    const m = await setup();
    await m.result(OP, SESSION);
    vi.spyOn(print, 'printPaper').mockImplementation(() => {
      throw new Error('blocked');
    });
    m.answer(409, BROWSER);
    await click(m.find('cash-register-detail-print').element);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('Could not print.');
  });

  it('a blind count hides «Print» on an open session from whoever may not see the expected', async () => {
    const m = await setup();
    await m.result(OP, { ...SESSION, status: 'open', expected_hidden: true });
    expect(m.find('cash-register-detail-print').exists()).toBe(false);
    await m.result(OP, { ...SESSION, status: 'open', expected_hidden: false }, {}, 2);
    expect(m.find('cash-register-detail-print').exists()).toBe(true);
  });

  it('the paper says the time it was printed, not the time the page opened', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 9, 14, 10, 0));
      const m = await setup();
      await m.result(OP, SESSION);
      vi.setSystemTime(new Date(2026, 9, 14, 21, 45));
      let printed = '';
      vi.spyOn(print, 'printPaper').mockImplementation(async (paper) => {
        printed = paper.textContent ?? '';
      });
      m.answer(409, BROWSER);
      await click(m.find('cash-register-detail-print').element);
      expect(printed).toMatch(/9:45\s?PM/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a session that does not exist says so', async () => {
    const m = await setup();
    m.net.lastStream().push(errorFrame(m.subId(OP), 'cash_register.session_not_found'));
    await flush();
    expect(m.find('cash-register-detail-not-found').text()).toContain('That cash session does not exist.');
  });

  it('a failed read offers to retry', async () => {
    const m = await setup();
    m.net.lastStream().push(errorFrame(m.subId(OP), 'internal_error'));
    await flush();
    expect(m.find('cash-register-detail-error').text()).toContain('Could not load the session detail');
    expect(m.find('cash-register-detail-retry').exists()).toBe(true);
  });

  it('speaks Spanish', async () => {
    const m = await setup('es');
    await m.result(OP, SESSION);
    expect(m.find('cash-register-detail-title').text()).toBe('Detalle de la sesión · S-261014-0001');
    expect(m.find('cash-register-detail-summary-heading').text()).toBe('Resumen');
    expect(m.wrapper.findComponent(SessionLines).props('title')).toBe('Movimientos');
    const printButton = m.find('cash-register-detail-print');
    // The printer icon alone: «Imprimir» is its name and its tooltip.
    expect([printButton.text(), accessibleName(printButton.element), printButton.attributes('title')]).toEqual(['', 'Imprimir', 'Imprimir']);
  });
});
