// What answers a press is in sight wherever the button is, on the screens whose button is far from what it says: the
// issuer's details refused from «Save» at the foot of the form, an opening hour refused from «Save» of the website,
// «Mark done» of an item whose state is above, and an appointment booked for a day the agenda does not show. A draft
// that saves itself leaves the page still.
// flow: INVOICE-F21 WEBSITE-F01 DEMO-F02 APPOINTMENT-F01
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { aMonday, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { capture } from './captures';
import { pickCustomer } from './customer-helpers';
import { pickDay, pickTime } from './date-time-fields';
import { createItem } from './demo-items';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { ownerPage, pick, post, REVIEW_SIZES } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { pressBarAction } from './topbar';
import { openSection, setToggle, type Site, siteAsFound } from './website-helpers';

const TAG = 'E2E Sight';
const SIZES = REVIEW_SIZES.filter(({ label }) => ['1440x900', '820x1180', '375x667'].includes(label));
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/');
  await turnOnMissing(context, A, ['invoice', 'website', 'demo', 'appointment'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** `said` is whole on screen once the page is still. */
async function inSight(page: Page, said: Locator, message: string): Promise<void> {
  await expect(said, message).toBeInViewport({ ratio: 0.95 });
  await settled(page);
  await expect(said, `${message}, once still`).toBeInViewport({ ratio: 0.95 });
}

const at = (browser: Browser, path: string, size: { width: number; height: number }) => ownerPage(browser, path, size);

for (const size of SIZES) {
  test(`the issuer's details refused from the foot of the form show the first field to fill in at ${size.label}`, async ({ browser }) => {
    const { context, page } = await at(browser, '/invoice/issuer', size);
    const name = shown(page).locator('[data-testid=invoice-issuer-legal-name]');
    await expect(name).toBeVisible();
    await name.locator('input').fill('');
    // The stack's issuer may have no name yet: «Save» needs a change to turn on.
    await shown(page).locator('[data-testid=invoice-issuer-city] input').fill('E2E Sight');
    const save = shown(page).locator('[data-testid=invoice-issuer-save]');
    await save.scrollIntoViewIfNeeded();
    await save.click();
    await expect(name).toHaveClass(/ion-invalid/);
    await inSight(page, name, 'the field refused');
    await capture(page, `answer-in-sight-issuer-${size.label}`);
    await context.close();
  });

  test(`an opening hour refused says so under its day after «Save», and never moves the page by itself at ${size.label}`, async ({ browser }) => {
    const { context, page } = await at(browser, '/website', size);
    const found = await api<Site>(context, A, 'GET', '/website/site');
    try {
      await expect(page.getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
      await openSection(page, 'contact');
      // Shown again, the hours start as the usual week, whatever was kept.
      await setToggle(page, 'website-show-hours', false);
      await setToggle(page, 'website-show-hours', true);
      const closes = page.getByTestId('website-hours-tue-0-closes');
      await pickTime(page, closes, '09:00');
      const reason = page.getByTestId('website-hours-day-tue').locator('.ion-invalid');
      await expect(reason, 'the draft saved itself').toHaveCount(1, { timeout: 15_000 });
      await expect(page.getByTestId('website-hours-day-sun').locator('.ion-invalid')).toHaveCount(0);

      // On the tablet, its section was folded meanwhile.
      if (size.label === '820x1180') await page.getByTestId('website-section-contact').locator('ion-item[slot="header"]').click();
      const top = page.getByTestId('website-save');
      await top.scrollIntoViewIfNeeded();
      await settled(page);
      await expect(closes).not.toBeInViewport();
      await top.click();
      await inSight(page, closes, 'the closing time refused');
      await capture(page, `answer-in-sight-hours-${size.label}`);
    } finally {
      await page.goto('about:blank');
      await siteAsFound(context, found.data);
      await context.close();
    }
  });

  test(`an item marked as done, and opened again, says so at ${size.label}`, async ({ browser }) => {
    const { context, page } = await at(browser, '/demo/items', size);
    const item = await createItem(context, A, `${TAG} ${Date.now().toString(36)}`);
    await login(page, A, `/demo/items/${item.id}`);
    await pressBarAction(page, 'demo-detail-toggle');
    await inSight(page, page.getByTestId('toast').filter({ hasText: 'Marked as done.' }), 'what was done');
    await capture(page, `answer-in-sight-demo-${size.label}`);
    await pressBarAction(page, 'demo-detail-toggle');
    await expect(page.getByTestId('toast').filter({ hasText: 'Reopened.' })).toBeInViewport();
    await post(context, '/demo/items/delete', { id: item.id }, 200);
    await context.close();
  });

  test(`an appointment booked for a day the agenda does not show says its number and its day at ${size.label}`, async ({ browser }) => {
    const { context, page } = await at(browser, '/appointment/agenda', size);
    cleanSalonAndCards(TAG);
    const tag = `${TAG} ${size.label} ${Date.now().toString(36)}`;
    const day = aMonday(SIZES.indexOf(size));
    const { service, member } = await openForACut(context, tag, day);
    const customer = await post<{ id: string; name: string }>(context, '/customer/customers', { name: `${tag} Lucía`, phone: `6${String(Date.now()).slice(-8)}` });
    await login(page, A, '/appointment/agenda');
    await shown(page).locator('[data-testid=appointment-list-add]').click();
    const form = page.locator('ion-modal[data-testid=appointment-form]');
    await pickCustomer(page, form, customer);
    await pick(page, 'appointment-form-service-add', tag, service.name);
    await pick(page, 'appointment-form-staff', tag, member.full_name);
    await pickDay(page, form.locator('[data-testid=appointment-form-day]'), day);
    await page.locator('[data-testid=appointment-slots-time]', { hasText: /^10:00\s?AM$/ }).click();
    await page.locator('[data-testid=appointment-form-submit]').click();
    await expect(form).toBeHidden();
    const toast = page.getByTestId('toast').filter({ hasText: /Appointment APT-\d+-\d+ booked: Monday, .+, 10:00\sAM\./ });
    await inSight(page, toast, 'the appointment booked');
    await capture(page, `answer-in-sight-booked-${size.label}`);
    await context.close();
  });
}
