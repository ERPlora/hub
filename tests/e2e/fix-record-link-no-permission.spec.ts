// A link to a record its reader may not open. The employee sees Staff but may not edit a person's record: at 1440, 820
// and 375 the link of one (`open=<id>&modal=record`, what «Copy link» copies) leaves them on the list, without the
// window and without the record in the address, and a toast says they may not open it. The owner, on the same link,
// gets the window: the positive control.
// flow: STAFF-F02
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { modal } from './record-address-helpers';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { signedIn, staffCleanUp } from './staff-helpers';
import { post } from './task-helpers';
import { toastSaying } from './toast-helpers';

const STAFF = 'E2E NoPermission';
const REFUSED = /^(You do not have permission to open this\.|No tienes permiso para abrir esto\.)$/;

test.afterAll(() => staffCleanUp(STAFF));

test('STAFF-F02: the link of a person’s record tells whoever may not edit records they may not open it, and opens it for whoever may', async ({ browser }) => {
  const employee = await signedIn(browser, '/staff/members', EMPLOYEE);
  const owner = await signedIn(browser, '/staff/members');
  try {
    const first = `${STAFF} ${Date.now().toString(36)}`;
    const person = await post<{ id: string }>(owner.context, '/staff/members', { first_name: first, last_name: 'Gil' });
    const link = `${A}/staff/members?open=${person.id}&modal=record`;
    const window = modal('staff-member-form');

    await owner.page.goto(link);
    await expect(window(owner.page).locator('[data-testid=staff-member-form-first_name] input')).toHaveValue(first);

    const page = employee.page;
    await saveSessionForTheSweep(employee.context);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await page.goto(link);
      await expect(toastSaying(page, REFUSED)).toBeVisible();
      await expect(shown(page).locator('[data-testid=staff-members-search]')).toBeVisible();
      await expect(page).not.toHaveURL(/[?&]open=/);
      await expect(window(page)).toBeHidden();
      await capture(page, `fix-record-link-no-permission-${size.width}`);
    }
  } finally {
    await employee.context.close();
    await owner.context.close();
  }
});
