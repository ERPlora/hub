// The end of the hub's topbar, as a person reaches it. From a tablet «My apps», the assistant's sparkles, the help's
// «?» and the bell are buttons on the bar. On a narrow page (767 px or less: a phone, or a tablet beside the docked
// assistant) the bar keeps two buttons at its end, the shell's «⋮» and the bell: «My apps», the assistant and the help
// are rows of «⋮», and each one opens once the menu has gone. The bar folds by its own width, not the window's. At any
// width the view's actions alone go into «⋮» while they would leave the title cut: «⋮» then comes before «My apps».
import { expect, type Locator, type Page } from '@playwright/test';

import { clickLanding } from './click-landing';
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
 *  «⋮». Right after a tap that changes screen, the bar first found can be the leaving screen's, gone without a box by
 *  the time it is measured: it is looked for and measured again until the screen on view answers with its bar. */
export async function compactBar(page: Page): Promise<boolean> {
  let width = 0;
  await expect(async () => {
    const bar = await topbar(page).boundingBox({ timeout: 1_000 });
    expect(bar, 'compactBar(): the screen on view shows no bar').not.toBeNull();
    width = bar?.width ?? 0;
  }).toPass({ intervals: [100, 250, 500], timeout: 10_000 });
  return width <= NARROW_BAR;
}

/** From this width the side menu is pinned beside the screen; under it, a drawer behind the bar's menu button. */
export const PINNED_MENU_MIN = 992;

/** The pinned side menu opened whole with the bar's toggle, as a person does where this device left it folded to its
 *  icons (it starts folded on a device that never opened it). */
export async function unfoldPinnedMenu(page: Page): Promise<void> {
  const pane = page.locator('ion-split-pane');
  if (await pane.evaluate((el) => el.classList.contains('rail'))) await topbar(page).locator('[data-testid=topbar-rail]').click();
  await expect(pane).not.toHaveClass(/\brail\b/);
}

/** The side menu's entry `nav-<id>`, pressed: pinned from 992 px, through the bar's menu button's drawer below. The
 *  drawer's entry is pressed once it has slid in, as a person does: Ionic drops a press while it slides, and the drawer
 *  then stays open over the page. */
export async function fromSideMenu(page: Page, id: string): Promise<void> {
  const menu = page.locator('ion-menu.dash-menu');
  const entry = menu.locator(`[data-testid=nav-${id}]`);
  if (await entry.isVisible()) {
    await entry.click();
    return;
  }
  const open = () => menu.evaluate((element) => (element as HTMLElement & { isOpen: () => Promise<boolean> }).isOpen());
  await topbar(page).locator('ion-menu-button').click();
  await expect.poll(open).toBe(true);
  await entry.click();
  await expect.poll(open).toBe(false);
}

/** The shell's «⋮» of the screen on view: on a narrow page's bar only. */
export const topbarMore = (page: Page): Locator => shown(page).locator('[data-testid=topbar-more]');

/** The rows of «⋮» once open: Ionic presents its popover outside the page. */
export const topbarMoreMenu = (page: Page): Locator =>
  page.locator('ion-popover:not(.overlay-hidden) [data-testid=topbar-more-menu]');

/** Home's rows of «⋮» on a narrow page, in order: «My apps», the assistant, the help and the chat, which `a` has on. */
export const HOME_ROWS_OF_MORE = ['topbar-more-apps', 'assistant-button', 'help-button', 'chat-bar-button'];

/** The rows of the open «⋮», in order, as `data-testid`s. */
export const rowsOfOpenMore = (page: Page): Promise<(string | null)[]> =>
  topbarMoreMenu(page)
    .locator('ion-button')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-testid')));

/** What opens «My apps» on the bar of the screen on view: its ⠿ button, or «⋮» on a narrow page. */
export const appsDoor = (page: Page): Locator => topbar(page).locator('[data-testid=topbar-apps]').or(topbarMore(page)).last();

/** What opens the assistant on the bar of the screen on view: its sparkles, or «⋮» on a narrow page, whichever the bar
 *  shows when it is used. The bar folds by measuring its page, a frame or more after a resize and right after a screen
 *  mounts: a door chosen by looking first can be gone by the time it is waited for or pressed. The last of the two: a
 *  «⋮» with the view's actions alone comes before the sparkles. */
export const assistantDoor = (page: Page): Locator =>
  topbar(page).locator('[data-testid=assistant-button]').or(topbarMore(page)).last();

/** Opens «⋮» and picks its row `id`: what that row opens comes once the menu has gone. */
async function pickFromMore(page: Page, id: string): Promise<void> {
  await topbarMore(page).click();
  await pickFromOpenMore(page, id);
}

/** Picks the row `id` of the open «⋮». */
async function pickFromOpenMore(page: Page, id: string): Promise<void> {
  await topbarMoreMenu(page).locator(`[data-testid=${id}]`).click();
}

/** The action `id` on the bar, or the «⋮» that holds it: on a narrow page, or, for the view's actions, wherever they would
 *  leave the title cut. The last of the two: «⋮» comes first on the bar, before a piece of the bar it does not hold. */
const actionDoor = (page: Page, id: string): Locator => topbar(page).locator(`[data-testid=${id}]`).or(topbarMore(page)).last();

/**
 * Expects the view's action `id` on its bar: its button, or its row in «⋮», looked for in the open menu, closed after.
 */
export async function expectBarAction(page: Page, id: string): Promise<void> {
  await expect(actionDoor(page, id)).toBeVisible();
  if (await topbar(page).locator(`[data-testid=${id}]`).isVisible()) return;
  await topbarMore(page).click();
  await expect(topbarMoreMenu(page).locator(`[data-testid=${id}]`)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(topbarMoreMenu(page)).toBeHidden();
}

/** Presses the view's action `id`: its button on the bar, or its row of «⋮» once the menu has gone. The click goes to
 *  whichever the bar shows when it lands. */
export async function pressBarAction(page: Page, id: string): Promise<void> {
  const landed = await clickLanding(page, actionDoor(page, id));
  if (landed === id) return;
  if (landed !== 'topbar-more') throw new Error(`pressBarAction: the click landed on ${landed ?? 'nothing'}, neither ${id} nor «⋮»`);
  await pickFromOpenMore(page, id);
  await expect(topbarMoreMenu(page)).toHaveCount(0);
}

/** Presses the assistant's sparkles (its row of «⋮» on a narrow page): they open the panel, or close it when open. The
 *  click goes to whichever door the bar shows when it lands, and the row is picked in «⋮» only when it landed there. */
export async function pressAssistant(page: Page): Promise<void> {
  const landed = await clickLanding(page, assistantDoor(page));
  if (landed === 'assistant-button') return;
  if (landed !== 'topbar-more') throw new Error(`pressAssistant: the click landed on ${landed ?? 'nothing'}, neither the sparkles nor «⋮»`);
  await pickFromOpenMore(page, 'assistant-button');
}

/** Opens the assistant's panel from the bar, unless it is open already (its state is the tab's, across screens and
 *  reloads), and returns it once open with its box ready. */
export async function openAssistant(page: Page): Promise<Locator> {
  const panel = page.locator('[data-testid=assistant-panel]');
  await expect(assistantDoor(page), 'the assistant’s way in on the bar').toBeVisible();
  if ((await panel.getAttribute('data-open')) !== 'true') await pressAssistant(page);
  await expect(panel).toHaveAttribute('data-open', 'true');
  await expect(panel.locator('[data-testid=assistant-input] textarea')).toBeVisible();
  return panel;
}

/** Presses the help's «?» of the screen on view (its row of «⋮» on a narrow page): it opens the help window. */
export async function pressHelp(page: Page): Promise<void> {
  if (await compactBar(page)) await pickFromMore(page, 'help-button');
  else await topbar(page).locator('[data-testid=help-button]').click();
}

/** The buttons at the end of the bar as they read from the left, as `data-testid`s, without the rows of an open «⋮». */
export function endOfTheBar(page: Page): Promise<(string | null)[]> {
  return topbar(page)
    .locator('ion-buttons[slot=end]')
    .evaluate((group) =>
      [...group.querySelectorAll('ion-button')]
        .filter((button) => !button.closest('ion-popover') && button.getBoundingClientRect().width > 0)
        .sort((one, other) => one.getBoundingClientRect().left - other.getBoundingClientRect().left)
        .map((button) => button.getAttribute('data-testid')),
    );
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

/** The app whose name reads `name` opened from the «My apps» sheet, from the screen on view. */
export async function openFromMyApps(page: Page, name: string | RegExp): Promise<void> {
  const sheet = await openApps(page);
  await sheet.locator('[data-testid=apps-launcher-app]', { hasText: name }).click();
}

/** The names «My apps» (the menu of the apps, from the session) lists now, without the soft hyphens that say where a long
 *  one may break. */
export async function menuApps(page: Page): Promise<string[]> {
  const sheet = await openApps(page);
  const names = (await sheet.locator('[data-testid=apps-launcher-app]').allInnerTexts()).map((name) => name.replaceAll('\u00ad', '').trim());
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

/** The title on the bar of the screen on view, as it reads. */
export interface BarTitle {
  /** Ionic's box of the title, and the box of its words inside it. */
  box: Box;
  words: Box;
  /** The title's text as written, section included. */
  text: string;
  /** Its tooltip: the whole title, with its section. */
  tooltip: string;
  /** The words that break over two lines: none, in a bar that keeps them whole. */
  split: string[];
  /** Whether the bar shortens it (a word wider than its room, or more than its lines), and whether it draws «…» there. */
  shortened: boolean;
  dots: boolean;
}

/** The title on the bar of the screen on view: its boxes, its words broken over two lines and whether the bar shortens it. */
export function titleOnTheBar(page: Page): Promise<BarTitle> {
  return topbar(page)
    .locator('ion-title')
    .evaluate((el) => {
      const inner = el.shadowRoot?.querySelector('.toolbar-title') ?? el;
      const text = el.querySelector<HTMLElement>('.topbar-title') ?? (el as HTMLElement);
      const range = document.createRange();
      const lines = (): number => new Set([...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top))).size;
      const around = (node: Node): Box => {
        range.selectNodeContents(node);
        const { x, y, width, height } = (range.getClientRects().length ? range : inner).getBoundingClientRect();
        return { x, y, width, height };
      };
      const split: string[] = [];
      const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const word of (node.textContent ?? '').matchAll(/\S+/g)) {
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          if (lines() > 1) split.push(word[0]);
        }
      }
      const wide = text.scrollWidth > text.clientWidth + 1;
      const tall = text.scrollHeight > text.clientHeight + 1;
      const style = getComputedStyle(text);
      const clamped = style.getPropertyValue('-webkit-line-clamp') !== 'none';
      return {
        box: around(inner),
        words: around(el),
        text: (text.textContent ?? '').replace(/\s+/g, ' ').trim(),
        tooltip: el.getAttribute('title') ?? '',
        split,
        shortened: wide || tall || inner.scrollWidth > inner.clientWidth,
        dots: (!wide || style.textOverflow === 'ellipsis') && (!tall || clamped),
      };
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
 *  «⋮», the first of them, once «⋮» and the bell take the room they need. */
export async function expectTitleWhole(page: Page, label: string): Promise<void> {
  const { words, split, shortened } = await titleOnTheBar(page);
  const toolbar = (await topbar(page).locator('ion-toolbar').boundingBox())!;
  const gap = (await topbarMore(page).boundingBox())!.x - (words.x + words.width);
  expect(split, `${label}: no word of the title broken over two lines`).toEqual([]);
  expect(shortened, `${label}: the title is whole`).toBe(false);
  expect(gap, `${label}: the title ends before the buttons`).toBeGreaterThanOrEqual(0);
  const asCentred = Math.abs(centre(words) - centre(toolbar)) <= 4 || gap <= 8;
  expect(asCentred, `${label}: the title is as centred as the buttons let it (${Math.round(gap)} px from them)`).toBe(true);
}

/** The title of the bar in whole words: none broken over two lines. When the bar has no room for it, it ends in «…»
 *  and its tooltip holds `title` whole. */
export async function expectTitleInWholeWords(page: Page, label: string, title: string): Promise<BarTitle> {
  const read = await titleOnTheBar(page);
  expect(read.text, `${label}: the title on the bar`).toContain(title);
  expect(read.split, `${label}: no word of «${read.text}» broken over two lines`).toEqual([]);
  if (read.shortened) {
    expect(read.dots, `${label}: «${read.text}» shortened, with «…»`).toBe(true);
    expect(read.tooltip, `${label}: the tooltip of «${read.text}», whole`).toContain(title);
  }
  return read;
}
