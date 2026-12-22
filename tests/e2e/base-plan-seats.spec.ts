// Employees › «Staff» and System › «Usage and plan» say the same places of the plan taken: whoever accepted the
// invitation on erplora.com takes one before entering the hub, and the accountancy firm takes none. The photo is sent
// the way the SaaS sends it and `a`'s photo is put back after the run.
// flow: BASE-F40, BASE-F77
import { expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { hostPage } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { keepPhotoOfA, peopleOfA, type PhotoOfA } from './saas-photo';
import { A } from './stack';
import { untilStill } from './still';

/** Accepted on erplora.com, never entered the hub. */
const NOT_ENTERED = { user_id: '0199aaaa-0000-7000-8000-000000004033', role: 'hub_employee', name: 'Pau Seats', email: 'pau.seats@example.com' };
/** The accountancy firm: on the list, in no place. */
const FIRM = { user_id: '0199aaaa-0000-7000-8000-000000004034', role: 'hub_accountant', name: 'Firm Seats', email: 'firm.seats@example.com' };

let photo: PhotoOfA | undefined;

test.beforeAll(() => {
  photo = keepPhotoOfA('e2e_base_plan_seats_photo_before');
});

test.afterAll(() => {
  photo?.putBack();
});

test.describe.configure({ mode: 'serial' });

const testid = (page: Page, id: string) => shown(page).locator(`[data-testid="${id}"]`);

async function snap(page: Page, key: string, width: number): Promise<void> {
  await page.mouse.move(0, 0);
  await expect(shown(page).locator('[data-testid$="-loading"]:visible')).toHaveCount(0);
  await untilStill(page);
  expect(await horizontalOverflow(page), `${key} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-SEATS-${key}-${width}`) });
}

for (const { label, width, height } of THREE_SIZES) {
  test(`BASE-F40 and BASE-F77 — the same places taken in Employees and in System at ${label}`, async ({ browser }) => {
    if (!photo) throw new Error('No photo of a was kept before the run.');
    const { context, page } = await hostPage(browser, A, { viewport: { width, height }, next: '/employees' });
    try {
      const entered = peopleOfA();
      const used = entered.filter((member) => member.role !== FIRM.role).length + 1;
      await photo.send({ members: [...entered, NOT_ENTERED, FIRM], plan: { slug: 'starter', max_users: used, max_devices: 999 } });

      await page.reload();
      await expect(testid(page, 'people-seats')).toHaveText(`${used} of ${used} places taken`);
      await expect(shown(page).getByText(NOT_ENTERED.name).first()).toBeVisible();
      await snap(page, 'BASE-F77', width);

      await page.goto(`${A}/system#usage`);
      const people = testid(page, 'system-usage-row-people');
      await expect(people).toContainText(`${used} of ${used}`);
      await expect(people).toContainText('Full');
      await snap(page, 'BASE-F40', width);
    } finally {
      await context.close();
    }
  });
}
