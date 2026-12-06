// The screens that painted their own «← Back» beside the bar's (the automations' guide; an automation, a draft, a menu,
// a price list and a VeriFactu record that do not exist) carry only the bar's Back at the three sizes: nothing to press
// in their content, and the bar's Back takes the person to the list the old button led to.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { openWhenFree } from './busy-page';

/** A valid identifier that no record of the business has. */
const NOWHERE = '01900000-0000-7000-8000-000000000000';

const SCREENS = [
  { name: 'flow-guide', path: '/flow/automations/guide', ready: 'flow-guide-section-limits', parent: '/flow/automations' },
  { name: 'flow-missing', path: `/flow/automations/${NOWHERE}`, ready: 'flow-editor-missing', parent: '/flow/automations' },
  { name: 'flow-draft-gone', path: `/flow/automations/new?draft=${NOWHERE}`, ready: 'flow-draft-gone', parent: '/flow/automations' },
  { name: 'combo-gone', path: `/combo/menus/${NOWHERE}`, ready: 'combo-builder-gone', parent: '/combo/menus' },
  { name: 'pricing-missing', path: `/pricing/lists/${NOWHERE}`, ready: 'pricing-detail-not-found', parent: '/pricing/lists' },
  { name: 'verifactu-missing', path: `/verifactu/records/${NOWHERE}`, ready: 'verifactu-record-not-found', parent: '/verifactu/records' },
] as const;

test('the screens that had their own Back keep only the bar’s, which leads to their list, at the three sizes', async ({ page, context }) => {
  test.setTimeout(240_000);
  await login(page, A, '/');
  await saveSessionForTheSweep(context);
  for (const vp of THREE_SIZES) {
    await page.setViewportSize(vp);
    for (const screen of SCREENS) {
      const where = `${vp.label} ${screen.name}`;
      await openWhenFree(page, `${A}${screen.path}`);
      await expect(shown(page).getByTestId(screen.ready), where).toBeVisible();
      const back = shown(page).locator('ion-header.app-topbar [data-testid=topbar-back]');
      await expect(back, where).toBeVisible();
      await expect(shown(page).locator('ion-content').locator('ion-button, button, a'), where).toHaveCount(0);
      await capture(page, `ONE-BACK-${screen.name}-${vp.label}`);
      await back.click();
      await expect(page, where).toHaveURL(`${A}${screen.parent}`);
    }
  }
});
