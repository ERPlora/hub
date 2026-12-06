// flow: flow-automations-list
// On a phone, in Spanish, the bar of «Automatizaciones» reads its title whole beside Back, the menu, «⋮» and the bell
// with a notice pending, the bell the room of one button, its count a badge on its corner: at 375 px its pill left
// «Automatizaci…», the word later broke over two lines, and with Back on the bar the help's «?» left «Automatizacio…».
// On a phone the end of the bar holds «⋮» and the bell only, and the help is the row «Ayuda» of «⋮», as Material, Square
// and WooCommerce keep their help in a menu on a phone; from a tablet on it is on the bar. The owner of hub `a` opens the
// list in Spanish at 360, 375, 390, 834 and 1440 px with «Todavía no puedes facturar» in the bell (its issuer parked for the
// run and put back after it): the title whole, no word of it on two lines, and «Nueva automatización» opens the new
// automation from the bar's «⋮» on a phone and from the bar from a tablet on: on the bar it is only its «+», named and
// titled «Nueva automatización», and in «⋮» a row with its «+» and its words, as a menu's options are (it was a «+»
// alone there). No sideways scroll. Each width leaves its capture. Nothing is created.
import { expect, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { untilStill } from './still';
import { actionBell } from './action-center';
import { parkIssuer, unparkIssuer } from './invoice-helpers';
import { capturedFitting } from './screen';
import { endOfTheBar, expectTitleInWholeWords, topbar, topbarMore, topbarMoreMenu } from './topbar';

const KEY = 'FIX-HUB-FLOW-AUTOMATIONS-TITLE-CUT-ON-PHONE';
const PARKED = 'e2e_flow_title_cut_issuer';
const NEW_AUTOMATION = 'Nueva automatización';
const SIZES = [
  { label: '360', width: 360, height: 740, phone: true },
  { label: '375', width: 375, height: 667, phone: true },
  { label: '390', width: 390, height: 844, phone: true },
  { label: '834', width: 834, height: 1112, phone: false },
  { label: '1440', width: 1440, height: 900, phone: false },
];

test.beforeAll(() => parkIssuer(PARKED));
test.afterAll(() => unparkIssuer(PARKED));

/** The help is offered: on a phone the row «Ayuda» of «⋮», with only «⋮» and the bell at the end of the bar; from a
 *  tablet on, its «?» on the bar. */
async function expectHelpOffered(page: Page, size: (typeof SIZES)[number]): Promise<void> {
  const help = (where: ReturnType<typeof topbar>) => where.getByRole('button', { name: 'Ayuda', exact: true });
  if (!size.phone) {
    await expect(help(topbar(page))).toBeVisible();
    return;
  }
  expect(await endOfTheBar(page), `the end of the bar at ${size.label}`).toEqual(['topbar-more', 'action-bell']);
  await topbarMore(page).click();
  await expect(help(topbarMoreMenu(page))).toBeVisible();
  await expect(topbarMoreMenu(page).locator('[data-testid=help-button]')).toHaveText('Ayuda');
  await page.keyboard.press('Escape');
  await expect(topbarMoreMenu(page)).toHaveCount(0);
}

/** Presses «Nueva automatización» where the bar puts it: in its «⋮» on a phone, a row with its «+» and its words; on
 *  the bar from a tablet on, its «+» alone. At every size its name is its title. */
async function pressNewAutomation(page: Page, size: (typeof SIZES)[number]): Promise<void> {
  if (size.phone) await topbarMore(page).click();
  const where = size.phone ? topbarMoreMenu(page) : shown(page);
  const add = where.getByRole('button', { name: NEW_AUTOMATION, exact: true });
  await expect(add).toBeVisible();
  await expect(where.locator('[data-testid=flow-new]')).toHaveAttribute('title', NEW_AUTOMATION);
  const words = await where.locator('[data-testid=flow-new]').evaluate((el) => (el as HTMLElement).innerText.trim());
  expect(words, `the words of the action at ${size.label}`).toBe(size.phone ? NEW_AUTOMATION : '');
  await add.click();
}

for (const size of SIZES) {
  test(`flow-automations-list at ${size.label}: «Automatizaciones» whole beside «⋮» and the bell`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, { width: size.width, height: size.height }, '/flow/automations');
    await saveSessionForTheSweep(context);
    try {
      // The list as the owner reads it: its gallery painted, nothing still loading, the bell with its notice.
      await expect(shown(page).locator('[data-testid^=flow-card-open-]').first()).toBeVisible();
      await expect(shown(page).locator('.flow-page__loading')).toHaveCount(0);
      await expect(actionBell(page)).toHaveClass(/has-notices/);
      await untilStill(page);

      const title = await expectTitleInWholeWords(page, size.label, 'Automatizaciones');
      expect(title.shortened, `the title «Automatizaciones» at ${size.label} is read whole`).toBe(false);
      await expect(actionBell(page)).toBeVisible();

      await capturedFitting(page, `${KEY}-${size.label}`, size.label);
      await expectHelpOffered(page, size);

      await pressNewAutomation(page, size);
      await page.waitForURL(/\/flow\/automations\/new$/);
    } finally {
      await context.close();
    }
  });
}
