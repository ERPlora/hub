// flow: BASE-F05, SERVICE-F07, SCHEDULE-F02, SCHEDULE-F04 — the browser's Back (Chrome's on an Android tablet) with a
// window open, in the browser, with no installed app (hub#3912). The screens are reached from Home, as the person does,
// so the history behind them is the app's own. With something typed, Back asks «Discard changes?» and the screen under
// the window does not move; Back on the question keeps editing; «Discard changes» closes only the window. Untouched,
// Back closes the window and leaves the screen where it was. A record window with its own step in the address
// (`modal=record`) takes that step away when it closes.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { presentedDialog } from './inventory-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';
import { untilStill } from './still';
import { askedQuestion, discardChanges, expectScreenReadable, noQuestion } from './unsaved-back-helpers';

appsOnForTheFile(['service', 'schedule']);

const CATEGORIES = `${A}/service/categories`;
const HOURS = `${A}/schedule/hours`;
const TYPED = 'E2E back over a window';

/** The browser's own Back, as its button (or Android's Back in Chrome) gives it. */
async function browserBack(page: Page): Promise<void> {
  await page.goBack({ waitUntil: 'commit' });
}

/** A screen opened from Home inside the Hub, as its links do: the history behind it is the app's own. */
async function fromHome(page: Page, path: string): Promise<void> {
  await page.goto(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  await openInside(page, path);
  await expect(page).toHaveURL(new RegExp(`^${A}${path}`));
  await untilStill(page);
}

interface Typed {
  form: Locator;
  /** What the person changed, still there after «Keep editing», with what was typed in it. */
  change: Locator;
  value?: string;
  /** The address while the window is open. */
  url: string | RegExp;
  /** Name of the capture of the question. */
  shot?: string;
}

/** With something typed: Back asks and the screen stays; Back on the question keeps editing; «Discard changes»
 *  closes only the window. */
async function backAsksThenDiscards(page: Page, { form, change, value, url, shot }: Typed): Promise<void> {
  const asked = await askedQuestion(page, () => browserBack(page), 'Back with something typed');
  await expect(form).toBeVisible();
  await expect(page).toHaveURL(url);
  if (shot) await capture(page, shot);

  await browserBack(page);
  await expect(asked).toBeHidden();
  await expect(form).toBeVisible();
  await expect(change).toBeVisible();
  if (value !== undefined) await expect(change).toHaveValue(value);
  await expect(page).toHaveURL(url);

  await discardChanges(page, () => browserBack(page));
  await expect(form).toBeHidden();
  await noQuestion(page);
  await expectScreenReadable(page, 'after «Discard changes»');
}

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await login(page, A);
  await saveSessionForTheSweep(page.context());
  await page.close();
});

for (const size of THREE_SIZES) {
  test(`SERVICE-F07 ${size.label}: Back over «New category» asks with something typed and closes it untouched, the screen stays`, async ({ page }) => {
    await page.setViewportSize(size);
    await login(page, A);
    await fromHome(page, '/service/categories');
    const add = () => shown(page).locator('[data-testid=service-categories-add]').click();

    const form = await presentedDialog(page, 'service-category-form', add);
    const name = form.locator('[data-testid=service-category-form-name] input');
    await name.fill(TYPED);
    await backAsksThenDiscards(page, { form, change: name, value: TYPED, url: CATEGORIES, shot: `HUB-3912-BROWSER-BACK-${size.label}` });
    await expect(page).toHaveURL(CATEGORIES);

    const again = await presentedDialog(page, 'service-category-form', add);
    await expect(again.locator('[data-testid=service-category-form-name] input')).toHaveValue('');
    await browserBack(page);
    await expect(again).toBeHidden();
    await noQuestion(page);
    await expect(page).toHaveURL(CATEGORIES);

    // The screen kept its place: the next way to another screen goes where it says.
    await openInside(page, '/service/packages');
    await expect(page).toHaveURL(`${A}/service/packages`);
    await expect(shown(page).locator('[data-testid^=service-packages]').first()).toBeVisible();
  });
}

test('SCHEDULE-F04: Back over «New special day» with something typed asks, and the screen stays', async ({ page }) => {
  await login(page, A);
  await fromHome(page, '/schedule/special-days');
  const shownUrl = page.url();

  const form = await presentedDialog(page, 'schedule-special-day-form', () =>
    shown(page).locator('[data-testid=schedule-special-days-add]').click(),
  );
  const name = form.locator('[data-testid=schedule-special-day-form-name] input');
  await name.fill(TYPED);
  await backAsksThenDiscards(page, { form, change: name, value: TYPED, url: shownUrl });
  await expect(page).toHaveURL(shownUrl);
});

test('SCHEDULE-F02: Back over a day\'s hours, a window at its own address, asks with a change and closes it untouched', async ({ page }) => {
  await login(page, A);
  await fromHome(page, '/schedule/hours');
  const edit = () => shown(page).locator('[data-testid=schedule-hours-row-0-edit]').click();
  const withWindow = /\/schedule\/hours\?.*modal=record/;

  const form = await presentedDialog(page, 'schedule-day-form', edit);
  await expect(page).toHaveURL(withWindow);
  await form.locator('[data-testid=schedule-day-form-intervals-add]').click();
  const added = form.locator('[data-testid=schedule-day-form-intervals-open-1]');
  await expect(added).toBeVisible();
  await backAsksThenDiscards(page, { form, change: added, url: withWindow });
  await expect(page).toHaveURL(HOURS);

  const again = await presentedDialog(page, 'schedule-day-form', edit);
  await expect(page).toHaveURL(withWindow);
  await browserBack(page);
  await expect(again).toBeHidden();
  await noQuestion(page);
  await expect(page).toHaveURL(HOURS);

  // Closed by its own «Cancel», the window takes its step back while it is still sliding away: that Back goes through.
  const third = await presentedDialog(page, 'schedule-day-form', edit);
  await third.locator('[data-testid=schedule-day-form-cancel]').click();
  await expect(third).toBeHidden();
  await expect(page).toHaveURL(HOURS);
  await browserBack(page);
  await expect(page).toHaveURL(`${A}/`);
});
