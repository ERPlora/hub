// The end of the hub's topbar, as a person reaches it. From a tablet «My apps», the assistant's sparkles and the bell
// are buttons on the bar. On a narrow page (767 px or less: a phone, or a tablet beside the docked assistant) the bar
// keeps two buttons at its end, the shell's «⋮» and the bell: «My apps» and the assistant are rows of «⋮», and each one
// opens once the menu has gone. The bar folds by its own width, not the window's.
import { expect, type Locator, type Page } from '@playwright/test';

import { shown } from './page-on-view';

/** What opens «My apps» on the hub's topbar: its ⠿ button from a tablet, the shell's «⋮» on a phone. */
export const MY_APPS_DOOR = '[data-testid=topbar-apps], [data-testid=topbar-more]';

/** The way to «My apps»: there once the authenticated shell is painted (every page of the stack has its own). */
export const topbarApps = (page: Page): Locator => page.locator(MY_APPS_DOOR).first();

/** The topbar of the screen on view. */
export const topbar = (page: Page): Locator => shown(page).locator('ion-header.app-topbar');

/** The width of the bar at or below which the shell folds «My apps» and the assistant into «⋮». */
const NARROW_BAR = 767;

/** Whether the bar of the screen on view is a narrow page's, measured: the shell folds «My apps» and the assistant into
 *  «⋮». */
export async function compactBar(page: Page): Promise<boolean> {
  await expect(topbar(page), 'the bar of the screen on view').toBeVisible();
  const bar = await topbar(page).boundingBox();
  if (!bar) throw new Error('compactBar(): the screen on view shows no bar');
  return bar.width <= NARROW_BAR;
}

/** The shell's «⋮» of the screen on view: on a narrow page's bar only. */
export const topbarMore = (page: Page): Locator => shown(page).locator('[data-testid=topbar-more]');

/** The rows of «⋮» once open: Ionic presents its popover outside the page. */
export const topbarMoreMenu = (page: Page): Locator =>
  page.locator('ion-popover:not(.overlay-hidden) [data-testid=topbar-more-menu]');

/** What opens «My apps» on the bar of the screen on view: its ⠿ button, or «⋮» on a narrow page. */
export const appsDoor = (page: Page): Locator => topbar(page).locator(MY_APPS_DOOR);

/** What opens the assistant on the bar of the screen on view: its sparkles, or «⋮» on a narrow page. */
export const assistantDoor = async (page: Page): Promise<Locator> =>
  (await compactBar(page)) ? topbarMore(page) : topbar(page).locator('[data-testid=assistant-button]');

/** Opens «⋮» and picks its row `id`: what that row opens comes once the menu has gone. */
async function pickFromMore(page: Page, id: string): Promise<void> {
  await topbarMore(page).click();
  await topbarMoreMenu(page).locator(`[data-testid=${id}]`).click();
}

/**
 * Expects the view's action `id` on its bar. On a narrow page the bar folds the view's actions into «⋮» when they do not fit
 * beside its other buttons (a help window's «?», the bell): there it is looked for in the open menu, closed after.
 */
export async function expectBarAction(page: Page, id: string): Promise<void> {
  if (!(await compactBar(page)) || !(await topbarMore(page).isVisible())) {
    await expect(shown(page).locator(`[data-testid=${id}]`)).toBeVisible();
    return;
  }
  await topbarMore(page).click();
  await expect(topbarMoreMenu(page).locator(`[data-testid=${id}]`)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(topbarMoreMenu(page)).toBeHidden();
}

/** Presses the view's action `id`: its button on the bar, or its row of «⋮» on a narrow page, once the menu has gone. */
export async function pressBarAction(page: Page, id: string): Promise<void> {
  if (!(await compactBar(page))) {
    await shown(page).locator(`[data-testid=${id}]`).click();
    return;
  }
  await pickFromMore(page, id);
  await expect(topbarMoreMenu(page)).toHaveCount(0);
}

/** Presses the assistant's sparkles (its row of «⋮» on a narrow page): they open the panel, or close it when open. */
export async function pressAssistant(page: Page): Promise<void> {
  if (await compactBar(page)) await pickFromMore(page, 'assistant-button');
  else await (await assistantDoor(page)).click();
}

/** Opens the assistant's panel from the bar, unless it is open already (its state is the tab's, across screens and
 *  reloads), and returns it once open with its box ready. */
export async function openAssistant(page: Page): Promise<Locator> {
  const panel = page.locator('[data-testid=assistant-panel]');
  await expect(await assistantDoor(page)).toBeVisible();
  if ((await panel.getAttribute('data-open')) !== 'true') await pressAssistant(page);
  await expect(panel).toHaveAttribute('data-open', 'true');
  await expect(panel.locator('[data-testid=assistant-input] textarea')).toBeVisible();
  return panel;
}

/** Presses «My apps» (its row of «⋮» on a narrow page). */
export async function pressMyApps(page: Page): Promise<void> {
  if (await compactBar(page)) await pickFromMore(page, 'topbar-more-apps');
  else await appsDoor(page).click();
}

/**
 * Opens the «My apps» sheet from the screen on view and returns it. Ionic moves a presented modal to `ion-app`,
 * outside the page, so it is found on the page (the presented one), not in `shown(page)`.
 */
export async function openApps(page: Page): Promise<Locator> {
  await pressMyApps(page);
  const sheet = page.locator('ion-modal[data-testid=apps-launcher]:not(.overlay-hidden)');
  await expect(sheet.locator('[data-testid=apps-launcher-app]').first()).toBeVisible();
  return sheet;
}

/** The names «My apps» (the menu of the apps, from the session) lists now. */
export async function menuApps(page: Page): Promise<string[]> {
  const sheet = await openApps(page);
  const names = (await sheet.locator('[data-testid=apps-launcher-app]').allInnerTexts()).map((name) => name.trim());
  await sheet.locator('[data-testid=apps-launcher-close]').click();
  await expect(sheet).toBeHidden();
  return names;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The title on the bar of the screen on view: its box, its words inside it and whether the bar cuts them with «…». */
function titleOnTheBar(page: Page): Promise<{ box: Box; words: Box; cut: boolean }> {
  return topbar(page)
    .locator('ion-title')
    .evaluate((el) => {
      const inner = el.shadowRoot?.querySelector('.toolbar-title') ?? el;
      const around = (node: Node): Box => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const { x, y, width, height } = (range.getClientRects().length ? range : inner).getBoundingClientRect();
        return { x, y, width, height };
      };
      return { box: around(inner), words: around(el), cut: inner.scrollWidth > inner.clientWidth };
    });
}

const centre = (box: Box): number => box.x + box.width / 2;

/** The title's text, centred on its bar (Ionic's ios title), within 4 px; returns both boxes. */
export async function expectTitleCentred(page: Page, label: string): Promise<{ title: Box; toolbar: Box }> {
  const { box: title } = await titleOnTheBar(page);
  const toolbar = (await topbar(page).locator('ion-toolbar').boundingBox())!;
  expect(Math.abs(centre(title) - centre(toolbar)), `${label}: the title is centred`).toBeLessThanOrEqual(4);
  return { title, toolbar };
}

/** On a narrow page, the title's words whole and as centred as the buttons let them: on the centre of its bar, or right beside
 *  «⋮», the first of them, once the help and the bell take the room they need. */
export async function expectTitleWhole(page: Page, label: string): Promise<void> {
  const { words, cut } = await titleOnTheBar(page);
  const toolbar = (await topbar(page).locator('ion-toolbar').boundingBox())!;
  const gap = (await topbarMore(page).boundingBox())!.x - (words.x + words.width);
  expect(cut, `${label}: the title is whole`).toBe(false);
  expect(gap, `${label}: the title ends before the buttons`).toBeGreaterThanOrEqual(0);
  const asCentred = Math.abs(centre(words) - centre(toolbar)) <= 4 || gap <= 8;
  expect(asCentred, `${label}: the title is as centred as the buttons let it (${Math.round(gap)} px from them)`).toBe(true);
}
