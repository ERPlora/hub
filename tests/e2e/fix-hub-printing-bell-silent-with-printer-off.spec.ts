// flow: PRINTING-F01 PRINTING-F18
// The bell with the kitchen printer off: the device set up for it is on and takes the kitchen order, but the printer
// does not answer (what the ERPlora app says, `printer_unreachable`), so the order goes back to the queue and another
// waits behind it. Once they have waited a minute, the owner of hub `a`, in Spanish, gets the same row as with the
// device off, «Nadie está imprimiendo «Cocina»: 2 trabajos esperando», urgent, with no event and no reload (the bell
// reads its counters again by the clock), saying what the device said of the printer instead of «open the ERPlora
// app». Its «Ver las impresoras» leads to Printing → Printers, whose kitchen card says «Con errores» and the same
// words, never «Listo» nor «Dispositivo apagado». With Printers open, the printer
// comes back and the device prints both orders: the card says «Listo» and the bell quiets by themselves. The minute is
// not waited for: `psql()` moves the orders back. And when an order uses its last attempt with the printer still off, it
// is left «Fallido»: the bell says so at once, urgent, «Ver la cola» leads to the queue and printing it again there
// quiets the row. In each of the three sizes, leaving a capture with the action center open and one of the card. What it
// makes is «e2e Silent …», deleted before and after.
import { type Browser, type BrowserContext, expect, test } from '@playwright/test';

import { bellSays, bellTotal, featureNotice, noticeButton, serverCounter } from './action-center';
import { api } from './hub-api';
import { streamsQuiet as settled } from './home-helpers';
import { isLiveStream } from './live-subscriptions';
import { shown } from './page-on-view';
import {
  claim,
  fail,
  FLOW_VIEWPORTS,
  forgetDevices,
  forgetTagged,
  printerOfTheRun,
  setUpFromItself,
  spanishHome,
  spanishOwner,
} from './printing-helpers';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { stamp } from './sale-helpers';
import { capturedFitting } from './screen';
import { A } from './stack';

test.describe.configure({ mode: 'serial' });

const KEY = 'FIX-HUB-PRINTING-BELL-SILENT-WITH-PRINTER-OFF';
const ROW = 'printing.stalled_kitchen';
const FAILED_ROW = 'printing.failed_kitchen';
const TAG = 'e2e Silent';
const RUN = stamp();
/** Longer than the bell's period (30 s) and a read: what the bell takes to notice by itself. */
const BY_THE_CLOCK = { timeout: 45_000 };
const SILENT = 'La impresora no contesta. Comprueba que está encendida y conectada.';
const STALLED = /Nadie está imprimiendo «Cocina»: \d+ trabajos? esperando/;

const cleanUp = (): void => forgetTagged(TAG);

/** The kitchen printer of this run. */
let printer = '';

test.beforeAll(async ({ browser }) => {
  cleanUp();
  printer = await printerOfTheRun(browser, { name: `${TAG} Kitchen ${RUN}`, address: '10.0.0.79', usage: 'kitchen' });
});

test.afterAll(() => cleanUp());

/** Queues a kitchen order on this run's printer, as the till does when it sends a table to the kitchen. */
async function order(context: BrowserContext, key: string): Promise<string> {
  const queued = await api<{ job: { id: string } }>(context, A, 'POST', '/printing/jobs', {
    document_type: 'kitchen_order',
    document: { order_number: '12', table: '4', items: [{ name: 'Croquetas', quantity: 2 }] },
    job_key: key,
    printer,
  });
  expect(queued.status, JSON.stringify(queued.data)).toBe(201);
  return queued.data.job.id;
}

/** The device says the job came out on paper. */
async function printed(context: BrowserContext, job: { id: string; attempts: number }, device: string): Promise<void> {
  const res = await api(context, A, 'POST', '/printing/jobs/complete', { job_id: job.id, device, attempt: job.attempts });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
}

/** The orders as if queued 2 min ago, and the device as if it had just given news (it is on all along). */
function aMinuteLater(device: string): void {
  psql(`update printing_printjob set created_at = now() - interval '2 minutes' where printer_id = '${printer}'`);
  psql(`update printing_printdevice set last_seen_at = now() where key = encode(sha256('${device}'::bytea), 'hex')`);
}

/** The owner on `a` in Spanish, on the Home; every `/api/live` and every page load is noted. */
async function watchedOwner(browser: Browser, viewport: { width: number; height: number }) {
  const { context, page } = await spanishOwner(browser, viewport);
  const streams: number[] = [];
  const loads: number[] = [];
  page.on('load', () => loads.push(Date.now()));
  page.on('request', (request) => {
    if (isLiveStream(request.url())) streams.push(Date.now());
  });
  await spanishHome(page);
  return { context, page, streams, loads };
}

FLOW_VIEWPORTS.forEach(({ label, width, height }) => {
  test(`PRINTING-F01: «Nadie está imprimiendo «Cocina»» with the kitchen printer off — ${label}`, async ({ browser }) => {
    const device = `${TAG} device ${RUN} ${label}`;
    const { context, page, streams, loads } = await watchedOwner(browser, { width, height });
    try {
      await setUpFromItself(context, device, `${TAG} Kitchen tablet ${RUN} ${label}`, printer);
      const [total, before] = await Promise.all([bellTotal(context), serverCounter(context, ROW)]);
      const waiting = (before?.count ?? 0) + 2;
      const title = `Nadie está imprimiendo «Cocina»: ${waiting} trabajos esperando`;
      await bellSays(page, total);

      // The device takes the first order and the printer does not answer; a second order waits behind it.
      const first = await order(context, `${TAG} ${RUN} ${label} 1`);
      const taken = await claim(context, printer, device);
      expect(taken?.id).toBe(first);
      await fail(context, taken!, 'printer_unreachable', device);
      await order(context, `${TAG} ${RUN} ${label} 2`);
      await settled(streams);
      const onTheHome = loads.length;

      // A minute later nothing has come out: no event says so, the clock does.
      aMinuteLater(device);
      await bellSays(page, total + 2, BY_THE_CLOCK);
      expect(loads.length, 'without a reload').toBe(onTheHome);
      const row = await serverCounter(context, ROW);
      expect({ count: row?.count, severity: row?.severity, title: row?.title, body: row?.body }).toEqual({ count: waiting, severity: 'danger', title, body: SILENT });

      const featured = await featureNotice(page, STALLED);
      await expect(featured.locator('h3')).toHaveText(title);
      // The reason is the printer's, as on the card, never «open the ERPlora app», the reason of a device off.
      await expect(featured).toContainText(SILENT);
      await expect(featured).not.toContainText('app de ERPlora abierta');
      const printers = noticeButton(featured, 'Ver las impresoras');
      await expect(printers).toBeVisible();
      await capturedFitting(page, `${KEY}-${label}`, label);

      // Its button leads to the printers, where the kitchen card says why: the printer, not the device.
      aMinuteLater(device);
      await printers.click();
      await expect(page).toHaveURL(`${A}/printing/printers`);
      const card = shown(page).locator('[data-testid=printing-summary-card-kitchen]');
      await expect(card).toContainText('Con errores');
      await expect(card).not.toContainText('Listo');
      await expect(shown(page).locator('[data-testid=printing-summary-printer-silent-kitchen]')).toHaveText(SILENT);
      await expect(shown(page).locator('[data-testid=printing-summary-device-off-kitchen]')).toHaveCount(0);
      await card.scrollIntoViewIfNeeded();
      await capturedFitting(page, `${KEY}-card-${label}`, label);

      // The printer is back: the device prints both orders, and the card and the bell say so by themselves.
      await settled(streams);
      const onThePrinters = loads.length;
      const again = await claim(context, printer, device);
      expect(again?.id).toBe(first);
      await printed(context, again!, device);
      const second = await claim(context, printer, device);
      await printed(context, second!, device);
      await expect(card).toContainText('Listo', BY_THE_CLOCK);
      await expect(shown(page).locator('[data-testid=printing-summary-printer-silent-kitchen]')).toHaveCount(0);
      await bellSays(page, total, BY_THE_CLOCK);
      expect((await serverCounter(context, ROW))?.count).toBe(before?.count);
      expect(loads.length, 'without a reload').toBe(onThePrinters);
    } finally {
      await context.close();
      psql(`delete from printing_printjob where printer_id = '${printer}'`);
      forgetDevices(`${TAG} %`, { ids: [device] });
    }
  });
});

FLOW_VIEWPORTS.forEach(({ label, width, height }) => {
  test(`PRINTING-F01: «Falló la impresión en «Cocina»» once the order used its last attempt — ${label}`, async ({ browser }) => {
    const device = `${TAG} failing ${RUN} ${label}`;
    const { context, page } = await watchedOwner(browser, { width, height });
    try {
      await setUpFromItself(context, device, `${TAG} Kitchen tablet ${RUN} ${label}`, printer);
      const [total, before] = await Promise.all([bellTotal(context), serverCounter(context, FAILED_ROW)]);
      const failed = (before?.count ?? 0) + 1;
      const title = `Falló la impresión en «Cocina»: ${failed} ${failed === 1 ? 'trabajo no salió' : 'trabajos no salieron'}`;

      // The device tries the order five times and the printer never answers: the last failure leaves it «Fallido».
      const job = await order(context, `${TAG} ${RUN} ${label} failing`);
      for (let attempt = 1; attempt <= 5; attempt += 1) {
        const taken = await claim(context, printer, device);
        expect(taken?.id).toBe(job);
        await fail(context, taken!, 'printer_unreachable', device);
      }
      await bellSays(page, total + 1);
      const row = await serverCounter(context, FAILED_ROW);
      expect({ count: row?.count, severity: row?.severity, title: row?.title }).toEqual({ count: failed, severity: 'danger', title });

      const featured = await featureNotice(page, /Falló la impresión en «Cocina»/);
      await expect(featured.locator('h3')).toHaveText(title);
      await capturedFitting(page, `${KEY}-failed-${label}`, label);

      // «Ver la cola» leads to the queue, where printing it again quiets the row by itself; the printer is back on, and
      // the device prints it.
      await noticeButton(featured, 'Ver la cola').click();
      await expect(page).toHaveURL(`${A}/printing/jobs`);
      await rowAction(page, 'printing-jobs', job, 'retry');
      const again = await claim(context, printer, device);
      expect(again?.id).toBe(job);
      await printed(context, again!, device);
      await bellSays(page, total);
      expect((await serverCounter(context, FAILED_ROW))?.count).toBe(before?.count);
    } finally {
      await context.close();
      psql(`delete from printing_printjob where printer_id = '${printer}'`);
      forgetDevices(`${TAG} %`, { ids: [device] });
    }
  });
});
