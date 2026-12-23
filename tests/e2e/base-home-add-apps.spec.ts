// flow: BASE-F05, CHAT-F01
// The Home's «Add apps» tile opens Apps on «Add apps», the only tab with the apps that are off: the Chat, off, is found
// there with its switch, and «My apps» does not list it. At the three sizes, against `a` with the Chat turned off
// through Apps' own command and turned on again afterwards.
import { expect, type Page, test } from '@playwright/test';

import { appRow, expectSwitch } from './apps-switch-helpers';
import { turnOn } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { hostPage } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { A } from './stack';

const VIEWPORTS = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;

async function snap(page: Page, key: string, width: number): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible, [data-testid="apps-loading"]:visible')).toHaveCount(0);
  expect(await horizontalOverflow(page), `${key} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `BASE-F05-add-apps-${key}-${width}`);
}

test.describe.configure({ mode: 'serial' });

for (const viewport of VIEWPORTS) {
  test(`BASE-F05 — «Add apps» on Home opens «Add apps», where the Chat that is off is, at ${viewport.width}`, async ({
    browser,
  }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: '/' });
    const off = await api<{ state: string }>(context, A, 'POST', '/apps/disable', { app: 'chat' });
    expect(off, 'the Chat off before the flow').toMatchObject({ status: 200, data: { state: 'off' } });
    try {
      await page.reload();
      await shown(page).getByTestId('home-my-apps-add').click();

      await expect(page).toHaveURL(`${A}/apps#all`);
      await expect(testid(page, 'tab-all')).toHaveClass(/segment-button-checked/);
      await testid(page, 'apps-search').locator('input').fill('Chat');
      await expect(appRow(page, 'chat')).toBeVisible();
      await expectSwitch(page, 'chat', { checked: false, disabled: false });
      await snap(page, 'all', viewport.width);

      await testid(page, 'tab-mine').click();
      await expect(page).toHaveURL(new RegExp(`^${A}/apps(\\?[^#]*)?$`));
      await testid(page, 'apps-search').locator('input').fill('Chat');
      await expect(testid(page, 'apps-empty')).toContainText('No apps match your search.');
    } finally {
      await turnOn(context, A, 'chat');
      await context.close();
    }
  });
}
