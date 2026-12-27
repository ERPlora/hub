// BASE-F05: one create window of an app, as the person reaches it. The installed app's Back is simulated at the edge;
// every screen, form and confirmation is real. Nothing is saved: the dirty form asks, keeps what was typed on a second
// Back, closes only on «Discard changes», opens blank again and closes cleanly when untouched, in three sizes.
// `expectWaysOutAskOnDirtyForm` walks the window's own ways out the same way (hub#1156): «Cancel», the «×», Escape and
// a tap outside, in the browser, with no installed app — also of a window that is an `ion-modal` of its own, with its
// close button as `<form>-close` and no «Cancel» (hub#1233).
import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { screenOf, shown } from './page-on-view';
import { A } from './stack';
import { openFromMyApps } from './topbar';
import { presentedDialog, whenPresented } from './inventory-helpers';
import { rowAction } from './service-helpers';
import { insideTheApp, pressBack } from './system-back-helpers';

/** What the page sends to `address`, answered here: refused first («El Hub no contesta.»), then `kept`. Nothing reaches
 *  the Hub, let alone a customer. */
export async function sendsRefusedThenKept<T>(context: BrowserContext, address: string, kept: { status: number; json: unknown }): Promise<T[]> {
  const sent: T[] = [];
  await context.route(address, async (route) => {
    sent.push(route.request().postDataJSON() as T);
    const refused = { status: 503, json: { error: { code: 'service_unavailable', message: 'El Hub no contesta.' } } };
    await route.fulfill(sent.length === 1 ? refused : kept);
  });
  return sent;
}

/** A row action of a DataTable: on its row, or inside the row's «⋮». */
export interface RowActionOpener {
  table: string;
  id: string;
  action: string;
}

export interface UnsavedFormCase {
  app: string;
  flow: string;
  /** The screen that opens the window. */
  route: string;
  /** The button that opens it (its `data-testid`), what opens it on the screen when it is not a button (a row), or the
   *  row action that opens it. */
  add: string | ((page: Page) => Locator) | RowActionOpener;
  /** The window's `data-testid`. */
  form: string;
  /** A text field of it, which opens blank. */
  field: string;
  /** What is typed in it; a plain text unless the field asks for another. */
  value?: string;
  /** What the field shows when the window opens: blank unless the window edits a record (an amount it already has). */
  opens?: string | RegExp;
  /** What leads to the field once the window is open, when it is not there at once (the till's quick add). */
  prepare?: (form: Locator) => Promise<void>;
}

const VIEWPORTS = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];

/** «Discard changes?»: base's question (ConfirmDialog), on top of the window; the newest one (a closed one stays parked
 *  hidden). Ionic moves its name and role into its shadow DOM, so it is found by its class and its words. */
export const question = (page: Page): Locator => page.locator('ion-modal.ep-confirm-dialog').last();
/** Its title, in either language. */
export const QUESTION = /Discard changes\?|¿Descartar los cambios\?/;
/** No question on screen. */
export const noQuestion = (page: Page) => expect(page.locator('ion-modal.ep-confirm-dialog:visible')).toHaveCount(0);

/** Through «Mis apps» to another app (Taxes, unless the screen is Taxes'), the changes discarded on the way out, and
 *  back through «Mis apps» to `app`, or by `app` itself to a screen of the Hub that «Mis apps» does not list. */
export async function discardedOnTheWayOut(
  page: Page,
  app: string | RegExp | ((page: Page) => Promise<void>),
  away = { app: 'Impuestos', at: /\/tax\// },
): Promise<void> {
  await openFromMyApps(page, away.app);
  await question(page).locator('.ep-form-modal__submit').click();
  await page.waitForURL(away.at);
  await (typeof app === 'function' ? app(page) : openFromMyApps(page, app));
}

/** With no window left, a screen reader finds the screen again. */
export async function expectScreenReadable(page: Page, way?: string): Promise<void> {
  await expect(screenOf(page), way).not.toHaveAttribute('aria-hidden', 'true');
}

/** `leave` takes a way out of a window with something typed, and «Discard changes?» comes up (a page's sheet asks with
 *  its own `title`): the question, once Ionic has presented it. Until then its card is still sliding in, and a press on a
 *  button that moves before it is released presses nothing (hub#2712). `way` names the way out in what fails. */
export async function askedQuestion(page: Page, leave: () => Promise<unknown>, way?: string, title: RegExp = QUESTION): Promise<Locator> {
  const presented = whenPresented(page, 'ion-modal.ep-confirm-dialog');
  await leave();
  const asked = question(page);
  await expect(asked, way).toBeVisible();
  await expect(asked, way).toContainText(title);
  await presented;
  return asked;
}

/** Leaves the window by `leave` and answers «Discard changes?» as the person who meant to leave does: «Discard
 *  changes» takes the question away. Every spec that leaves a window with something typed («Cancel», the «×», Escape,
 *  a tap outside, Back) answers through here (hub#1255); whether the window then closes is the caller's to check. */
export async function discardChanges(page: Page, leave: () => Promise<unknown>, title: RegExp = QUESTION): Promise<void> {
  const asked = await askedQuestion(page, leave, undefined, title);
  await asked.locator('.ep-form-modal__submit').click();
  await expect(asked).toBeHidden();
}

/** `shots` names the captures of the question (`<shots>-<app>-<size>`). */
export async function expectBackAsksOnDirtyForm(page: Page, item: UnsavedFormCase, shots: string): Promise<void> {
  await login(page, A);
  await insideTheApp(page);
  await page.goto(item.route);
  const add = opener(page, item.add);
  const form = page.locator(`ion-modal[data-testid=${item.form}]`);
  const field = form.locator(`[data-testid=${item.field}] input`);
  const value = item.value ?? 'E2E unsaved';

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await add();
    await expect(form).toBeVisible();
    await item.prepare?.(form);
    await field.fill(value);
    const asked = await askedQuestion(page, () => pressBack(page));
    await expect(form).toBeVisible();
    await capture(page, `${shots}-${item.app}-${viewport.label}`);

    await pressBack(page);
    await expect(asked).toBeHidden();
    await expect(form).toBeVisible();
    await expect(field).toHaveValue(value);

    await discardChanges(page, () => pressBack(page));
    await expect(form).toBeHidden();
    await expectScreenReadable(page, 'after «Discard changes»');

    await add();
    await expect(form).toBeVisible();
    await item.prepare?.(form);
    await expect(field).toHaveValue('');
    await pressBack(page);
    await expect(form).toBeHidden();
    await noQuestion(page);
    await expectScreenReadable(page, 'after closing it untouched');
  }
  if (process.env.E2E_SAVE_STORAGE_STATE) await page.context().storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
}

/** A way out of the window, as the person takes it. */
export type Way = [string, (form: Locator, page: Page) => Promise<void>];

/** «Cancel» (`<testid>-cancel`: every FormModal has it, a window of its own only when it has one) and the «×»
 *  (`<testid>-close`), Escape and — when a tap outside closes it and there is an outside — a tap above the card on a
 *  wide screen, above the sheet on a phone (a window that covers the whole phone has none). */
export async function waysOut(form: Locator, testid: string): Promise<Way[]> {
  const ways: Way[] = [];
  const isFormModal = await form.evaluate((el) => el.classList.contains('ep-form-modal'));
  if (isFormModal || (await form.locator(`[data-testid=${testid}-cancel]`).count()) > 0) {
    ways.push(['Cancel', (f) => f.locator(`[data-testid=${testid}-cancel]`).click()]);
  }
  ways.push(['×', (f) => f.locator(`[data-testid=${testid}-close]`).click()]);
  ways.push(['Escape', (_f, page) => page.keyboard.press('Escape')]);
  const tapOutside = await form.evaluate((el) => {
    const box = el.shadowRoot?.querySelector('.modal-wrapper')?.getBoundingClientRect();
    if (!box) throw new Error('the window has no Ionic .modal-wrapper to tap outside of');
    return (el as HTMLElement & { backdropDismiss?: boolean }).backdropDismiss !== false && (box.left > 8 || box.top > 8);
  });
  if (tapOutside) ways.push(['a tap outside', (_f, page) => page.mouse.click(8, 8)]);
  return ways;
}

/** With something typed every way out asks «Discard changes?» and «Keep editing» keeps it; «Discard changes» closes it;
 *  it opens blank again and, untouched, closes at once. `shots` names the captures of the question after the first way
 *  out, «Cancel» or the «×» (`<shots>-<app>-<size>`). */
export async function expectWaysOutAskOnDirtyForm(page: Page, item: UnsavedFormCase, shots: string): Promise<void> {
  await login(page, A);
  await page.goto(item.route);
  const open = () => presentedDialog(page, item.form, opener(page, item.add));
  const value = item.value ?? 'E2E unsaved';

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const form = await open();
    await item.prepare?.(form);
    const field = form.locator(`[data-testid=${item.field}] input`);
    await field.fill(value);
    const ways = await waysOut(form, item.form);
    for (const [way, leave] of ways) {
      const asked = await askedQuestion(page, () => leave(form, page), way);
      await expect(form, way).toBeVisible();
      if (way === ways[0][0]) await capture(page, `${shots}-${item.app}-${viewport.label}`);
      await asked.locator('.ep-form-modal__cancel').click();
      await expect(asked, way).toBeHidden();
      await expect(form, way).toBeVisible();
      await expect(field, way).toHaveValue(value);
    }

    await discardChanges(page, () => ways[0][1](form, page));
    await expect(form).toBeHidden();
    await noQuestion(page);
    await expectScreenReadable(page, 'after «Discard changes»');

    const again = await open();
    await item.prepare?.(again);
    await expect(again.locator(`[data-testid=${item.field}] input`)).toHaveValue(item.opens ?? '');
    await again.locator(`[data-testid=${item.form}-close]`).click();
    await expect(again).toBeHidden();
    await noQuestion(page);
    await expectScreenReadable(page, 'after closing it untouched');
  }
}

/** What opens the window, as the person does it: a click on its button once it is on screen, or the row action wherever
 *  its row shows it. */
function opener(page: Page, add: UnsavedFormCase['add']): () => Promise<void> {
  if (typeof add === 'object') return () => rowAction(page, add.table, add.id, add.action);
  const button = typeof add === 'string' ? shown(page).locator(`[data-testid=${add}]`) : add(page);
  return async () => {
    await expect(button).toBeVisible();
    await button.click();
  };
}
