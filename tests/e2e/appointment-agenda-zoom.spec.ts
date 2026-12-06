// The size of «By professional · Day» (APPOINTMENT-F29), in Chrome against hub `a`: «Zoom in» shows more of each
// appointment and «Zoom out» more hours, four sizes with the button at each end off; the hour at the top stays at the
// top, and this browser opens the agenda at the last size it chose.
// flow: APPOINTMENT-F29
import { expect, type Page, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { painted, shot, shown } from './helpers';
import { ownerPage, post, VIEWPORTS } from './service-helpers';

const TAG = 'E2E Zoom';
const DAY = aMonday(3);
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];

let booked!: { id: string };

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { service, member } = await openForACut(context, TAG, DAY);
    const customer = await post<{ id: string }>(context, '/customer/customers', {
      name: `${TAG} Lucía Gómez Santamaría`,
      phone: `6${String(Date.now()).slice(-8)}`,
    });
    booked = await post<{ id: string }>(context, '/appointment/appointments', {
      customer_id: customer.id,
      services: [{ service_id: service.id }],
      staff_id: member.id,
      start: `${DAY}T10:00`,
    });
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

/** «By professional · Day» on DAY, with the booked appointment painted. */
async function openTheGrid(page: Page): Promise<void> {
  await page.goto(`/appointment/agenda?date=${DAY}`);
  await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
  await expect(shown(page).locator(`[data-testid=appointment-grid-appointment][data-id="${booked.id}"]`)).toBeVisible();
}

const heightOf = (page: Page, testid: string) =>
  shown(page)
    .locator(`[data-testid=${testid}]`)
    .first()
    .evaluate((element) => element.getBoundingClientRect().height);

test('APPOINTMENT-F29 — zooming keeps the hour at the top, stops at each end and is remembered', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda', VIEWPORTS.tablet);
  try {
    await openTheGrid(page);
    const view = shown(page);
    const zoomIn = view.locator('[data-testid=appointment-grid-zoom-in]');
    const zoomOut = view.locator('[data-testid=appointment-grid-zoom-out]');
    const scroller = view.locator('[data-testid=appointment-grid-scroller]');
    await expect(view.locator('[data-testid=appointment-grid-zoom]')).toHaveAttribute('aria-label', 'Agenda size');
    await expect(zoomIn).toHaveAttribute('title', 'Zoom in');
    await expect(zoomOut).toHaveAttribute('title', 'Zoom out');
    await expect.poll(() => heightOf(page, 'appointment-grid-hour')).toBe(120);
    await expect.poll(() => heightOf(page, 'appointment-grid-appointment')).toBe(60);

    await scroller.evaluate((element) => {
      element.scrollTop = 200;
    });
    await zoomIn.click();
    await expect.poll(() => heightOf(page, 'appointment-grid-hour')).toBe(180);
    await expect.poll(() => heightOf(page, 'appointment-grid-appointment')).toBe(90);
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop), 'the hour at the top stays').toBe(300);

    await zoomIn.click();
    await expect.poll(() => heightOf(page, 'appointment-grid-hour')).toBe(240);
    await expect(zoomIn).toBeDisabled();

    await page.reload();
    await openTheGrid(page);
    await expect.poll(() => heightOf(page, 'appointment-grid-hour'), 'this browser keeps the size').toBe(240);
    for (let step = 0; step < 3; step += 1) await zoomOut.click();
    await expect.poll(() => heightOf(page, 'appointment-grid-hour')).toBe(60);
    await expect(zoomOut).toBeDisabled();
    await expect(zoomIn).toBeEnabled();
  } finally {
    await context.close();
  }
});

for (const size of SIZES) {
  test(`APPOINTMENT-F29 — the zoomed agenda and its buttons fit at ${size.label}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', { width: size.width, height: size.height });
    try {
      await openTheGrid(page);
      const view = shown(page);
      await view.locator('[data-testid=appointment-grid-zoom-in]').click();
      await expect.poll(() => heightOf(page, 'appointment-grid-hour')).toBe(180);
      for (const testid of ['appointment-grid-zoom-out', 'appointment-grid-zoom-in', 'appointment-agenda-add']) {
        const box = (await view.locator(`[data-testid=${testid}]`).boundingBox())!;
        expect(box.x, `${testid} starts on the screen`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `${testid} ends on the screen`).toBeLessThanOrEqual(size.width);
      }
      const block = view.locator(`[data-testid=appointment-grid-appointment][data-id="${booked.id}"]`);
      await block.scrollIntoViewIfNeeded();
      await painted(page);
      await page.screenshot({ path: shot(`APPOINTMENT-F29-${size.label}`), animations: 'disabled' });
    } finally {
      await context.close();
    }
  });
}
