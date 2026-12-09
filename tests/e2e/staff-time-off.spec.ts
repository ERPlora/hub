// Staff → Time Off in Chrome (WORKBOOK STAFF-F08, F17–F19, F24): the employee, whose account hangs a
// staff record, asks for time off (the form does not ask who); the owner, with Time Off open in another
// browser, sees the request arrive Pending without reloading and approves it; the employee sees it turn
// Approved, also without reloading. Asking again for the same days is refused with the overlap (409)
// inside the form. The employee lands on «My time off», her own requests with their reason, and opens one
// with its reason and notes; the owner opens it from «All». Everything this spec creates is named «E2E …»
// and removed after it.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { hubUserIdOf, psql } from './psql';
import { type Credentials, EMPLOYEE } from './saas-sign-in';
import { WINDOW_SIZES } from './screen';
import { A } from './stack';
import { pickDay } from './date-time-fields';
import { staffCleanUp } from './staff-helpers';
import { offersRowAction, rowAction } from './service-helpers';
import { discardChanges } from './unsaved-back-helpers';

const TAG = 'E2E';

/** The employee's user id on this database (never a fixed number: it depends on the seed). */
/** The employee's person in the business's database (`base.HubUser`): what a staff record hangs from. */
const employeeUser = (): string =>
  hubUserIdOf(EMPLOYEE.email);

const cleanup = (): void => staffCleanUp(TAG);

test.beforeAll(cleanup);
test.afterAll(cleanup);

async function signedIn(browser: Browser, next: string, credentials?: Credentials): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 1280, height: 860 }, locale: 'en-US' });
  const page = await context.newPage();
  await login(page, A, next, credentials);
  return { context, page };
}

const rowOf = (page: Page, text: string) => shown(page).locator('[data-testid=staff-time-off-row]', { hasText: text });
const rowById = (page: Page, id: string) => shown(page).locator(`[data-testid=staff-time-off-row][data-id="${id}"]`);
const detailOf = (page: Page) => page.locator('[data-testid=staff-time-off-detail-fields]');

async function requestDays(page: Page, from: string, to: string, reason: string): Promise<void> {
  await shown(page).locator('[data-testid=staff-time-off-add]').click();
  await expect(page.locator('ion-modal[data-testid=staff-time-off-form] ion-title')).toHaveText('Request time off');
  await expect(page.locator('[data-testid=staff-time-off-form-member_id]')).toHaveCount(0);
  await pickDay(page, page.locator('[data-testid=staff-time-off-form-start_date]'), from);
  await pickDay(page, page.locator('[data-testid=staff-time-off-form-end_date]'), to);
  await page.locator('[data-testid=staff-time-off-form-reason] textarea').fill(reason);
  await page.locator('[data-testid=staff-time-off-form-submit]').click();
}

test('the employee asks, the owner approves live, an overlap is refused in the form, «My time off» has the reason', async ({ browser }) => {
  const stamp = Date.now().toString(36);
  const name = `${TAG} Emma Employee${stamp}`;
  const owner = await signedIn(browser, '/staff/time-off');
  const employee = await signedIn(browser, '/staff/time-off', EMPLOYEE);
  try {
    // The employee's account hangs a staff record (STAFF-F03), made by the owner.
    const created = await api<{ id: string }>(owner.context, A, 'POST', '/staff/members', {
      first_name: `${TAG} Emma`,
      last_name: `Employee${stamp}`,
      user_id: employeeUser(),
    });
    expect(created.status).toBe(201);
    const memberId = created.data.id;

    // Both lists are open and painted before anything happens.
    for (const { page } of [owner, employee]) {
      await shown(page).locator('[data-testid=staff-time-off-empty], [data-testid=staff-time-off-row]').first().waitFor({ state: 'visible' });
    }

    // STAFF-F24: the employee asks for their own time off.
    await requestDays(employee.page, '2027-03-01', '2027-03-05', 'Family wedding');
    await expect(employee.page.locator('ion-modal[data-testid=staff-time-off-form]')).toBeHidden();
    await expect(rowOf(employee.page, name)).toContainText('Pending');

    // The owner sees it arrive without reloading, and approves it (STAFF-F18).
    await expect(rowOf(owner.page, name)).toContainText('Pending');
    const timeOffId = psql(`select id from staff_timeoff where member_id = '${memberId}'`);
    await owner.page.screenshot({ path: shot('staff-time-off-owner-pending') });
    await rowAction(owner.page, 'staff-time-off', timeOffId, 'approve');
    await expect(rowOf(owner.page, name)).toContainText('Approved');

    // …and the employee sees it Approved, still without reloading.
    await expect(rowOf(employee.page, name)).toContainText('Approved');
    await employee.page.screenshot({ path: shot('staff-time-off-employee-approved') });

    // An overlap is refused inside the form, with the server's words (409).
    await requestDays(employee.page, '2027-03-03', '2027-03-04', 'Again');
    await expect(employee.page.locator('[data-testid=staff-time-off-form-error]')).toContainText('already has pending or approved time off');
    await employee.page.screenshot({ path: shot('staff-time-off-overlap') });
    // «Cancel» asks before losing the refused request (BASE-F05): the person discards it.
    await discardChanges(employee.page, () => employee.page.locator('[data-testid=staff-time-off-form-cancel]').click());

    // STAFF-F08: she sees only her own reasons, so she is on «My time off», which lists hers with its reason…
    await expect(shown(employee.page).locator('[data-testid=staff-time-off-whose]')).toHaveJSProperty('value', 'mine');
    await expect(rowOf(employee.page, 'Family wedding')).toBeVisible();
    await employee.page.screenshot({ path: shot('staff-time-off-mine') });

    // …and opens one with its reason and its notes (notes come from the API or the assistant, not the form).
    const asked = await api<{ id: string }>(employee.context, A, 'POST', '/staff/time_off/request', {
      leave_type: 'personal',
      start_date: '2027-04-05',
      end_date: '2027-04-05',
      reason: 'Day off',
      notes: 'Back on Tuesday',
    });
    expect(asked.status).toBe(201);
    await rowById(employee.page, asked.data.id).getByText('Day off').click();
    await expect(detailOf(employee.page)).toContainText('Day off');
    await expect(detailOf(employee.page)).toContainText('Back on Tuesday');
    for (const size of [...WINDOW_SIZES.slice(0, 2), { label: '1440x900', width: 1440, height: 900 }]) {
      await employee.page.setViewportSize({ width: size.width, height: size.height });
      await capture(employee.page, `staff-time-off-detail-${size.label}`);
    }
    await employee.page.locator('[data-testid=staff-time-off-detail-done]').click();
    await expect(detailOf(employee.page)).toBeHidden();
    await saveSessionForTheSweep(employee.context);

    // The owner, who sees every reason, opens it from «All» (STAFF-F18).
    await rowById(owner.page, asked.data.id).getByText(name).click();
    await expect(detailOf(owner.page)).toContainText('Back on Tuesday');

    // The employee may not approve: no such action on any row.
    expect(await offersRowAction(employee.page, 'staff-time-off', timeOffId, 'approve')).toBe(false);
  } finally {
    await owner.context.close();
    await employee.context.close();
  }
});
