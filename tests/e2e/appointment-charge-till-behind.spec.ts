// flow: SALE-F17, SALE-F26, APPOINTMENT-F17 — the till kept behind the agenda follows nothing, so a check charged
// meanwhile (by the assistant, on another device) is read again before the till asks about it: «Charge» on the next
// appointment opens that appointment's check, says the other one is closed, and never asks «You have a check in
// progress» about a check that is no longer open (hub#5715). Everything a run creates is named «e2e Apt Behind
// <stamp>…» and deleted before and after it, with what a run cut short left under that name; each repetition books
// another Monday, so the day it opens is not the one the one before opened.
import { type Page, expect, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards } from './appointment-helpers';
import { martaForACut } from './appointment-till-helpers';
import { pickDay } from './date-time-fields';
import { shown } from './page-on-view';
import { saveSessionForTheSweep } from './login';
import { psql } from './psql';
import { openInside } from './router';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { ownerPage, rowAction } from './service-helpers';
import { toastSaying } from './toast-helpers';

const FAMILY = 'e2e Apt Behind';
const TAG = `${FAMILY} ${stamp()}`;

function cleanUp(): void {
  cleanSales();
  cleanSalonAndCards(FAMILY);
}

test.beforeAll(cleanUp);
test.afterAll(() => {
  cleanUp();
  restoreDrawer();
});

interface Followed {
  id: string;
  op: string;
  params: { order_id?: string };
}

/** The tab's live reads of a check (`sale.order.get`): the stream names each by an id when it asks for it (the `s` of
 *  its `GET`, or the `add` of a change) and drops that id with the `remove` of a later change. `letGo(orderId)` resolves
 *  once the read of that check is dropped from then on: what the till does once it is kept behind another page. */
function liveReads(page: Page) {
  const checks = new Map<string, string>();
  const dropped: ((orderId: string) => void)[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname !== '/api/live') return;
    const sent = url.searchParams.get('s');
    const change = request.method() === 'POST' ? (request.postDataJSON() as { add: Followed[]; remove: string[] }) : null;
    const asked: Followed[] = sent ? JSON.parse(Buffer.from(sent, 'base64url').toString()) : (change?.add ?? []);
    for (const sub of asked) if (sub.op === 'sale.order.get' && sub.params.order_id) checks.set(sub.id, sub.params.order_id);
    for (const id of change?.remove ?? []) {
      const check = checks.get(id);
      if (check) for (const heard of dropped) heard(check);
    }
  });
  return {
    letGo: (orderId: string) => new Promise<void>((resolve) => dropped.push((check) => check === orderId && resolve())),
  };
}

test('a check charged while the till is behind the agenda is not asked about: «Charge» on the next appointment opens its check', async ({ browser }) => {
  const day = aMonday(test.info().repeatEachIndex);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await saveSessionForTheSweep(context);
    await drawerOff(context);
    const { card, book } = await martaForACut(context, TAG, day);
    const first = await book('10:00');
    const next = await book('11:00');
    const calendar = () => shown(page).locator('[data-testid=appointment-toolbar-calendar]');
    const reads = liveReads(page);

    await pickDay(page, calendar(), day);
    await rowAction(page, 'appointment-list', first.id, 'charge');
    await page.waitForURL(/\/sale\/pos/);
    const title = shown(page).locator('[data-testid=pos-check-title]');
    await expect(title).toHaveValue(`${card.name} · ${first.number}`);
    const check = psql(`select order_id from appointment_appointment where id = '${first.id}'`);

    const letGo = reads.letGo(check);
    await openInside(page, '/appointment/agenda');
    await letGo;
    await chargeByApi(context, { order_id: check, payments: [{ method: 'card' }] });

    await pickDay(page, calendar(), day);
    await rowAction(page, 'appointment-list', next.id, 'charge');
    await page.waitForURL(/\/sale\/pos/);
    await expect(title).toHaveValue(`${card.name} · ${next.number}`);
    await expect(toastSaying(page, 'That check is already closed: the screen starts a new one.')).toBeVisible();
    await expect(page.locator('[data-testid=pos-dirty-body]')).toBeHidden();
  } finally {
    await context.close();
  }
});
