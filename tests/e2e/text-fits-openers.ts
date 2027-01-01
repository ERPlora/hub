// What a person presses on a screen that may open a window, for windows-text-fits.spec.ts, read from the screen itself and
// not from a list written by hand, so that the window an app adds tomorrow is measured too: on every list, its «+», its
// «Columns» and each action its rows offer, in a button or inside «⋮»; and on the screen of one record, each of its
// buttons («Edit», «Void»…), with what each entry of the menu one of them opens does; and the «Edit» of a record's own window.
import type { Page } from '@playwright/test';

import { LOADING, shown } from './page-on-view';
import { type PendingRequests, pendingRequests } from './pending-requests';
import { rowAction, rowMenuActions } from './service-helpers';
import { untilStill } from './still';
import { addButtons, frontWindow, type OnView, onView, windowOf, windowOver } from './text-fits-windows';

/** Something to press, and what its window is called in the walk. It finds what it presses each time: the page may have
 *  been opened again since. */
export interface Opener {
  name: string;
  press: (page: Page) => Promise<unknown>;
}

/** The rows of a list whose «⋮» is looked into: which actions a row offers depends on its state. */
const MENU_ROWS = 5;
/** What a list's row carries that opens nothing to read: its arrow and its «⋮». */
const NO_ACTION = new Set(['expand', 'menu']);
/** The switches of the bar: each opens no window, and the browser keeps what it leaves for every screen after. */
const KEPT = new Set(['topbar-rail', 'assistant-button']);

interface RowAction {
  table: string;
  id: string;
  action: string;
}

/** The actions the rows on view offer in a button, and the rows with a «⋮», each by its table, its row and its hook. */
const rowButtons = (page: Page): Promise<RowAction[]> =>
  shown(page).evaluate((screen) => {
    const rows = [...screen.querySelectorAll<HTMLElement>('tr[data-testid$="-row"][data-id]')].filter((row) => row.checkVisibility());
    return rows.flatMap((row) => {
      const id = row.dataset.id ?? '';
      const head = `${row.dataset.testid}-${id}-`;
      const on = [...row.querySelectorAll<HTMLElement>('[data-testid]')].filter((button) => button.dataset.testid?.startsWith(head) && button.checkVisibility());
      return on
        .filter((button) => !(button as HTMLElement & { disabled?: boolean }).disabled)
        .map((button) => ({ table: (row.dataset.testid ?? '').replace(/-row$/, ''), id, action: (button.dataset.testid ?? '').slice(head.length) }));
    });
  });

/** Each action of each list on view once, on the first row that offers it. */
async function rowOpeners(page: Page): Promise<Opener[]> {
  const buttons = await rowButtons(page);
  const offered = buttons.filter(({ action }) => !NO_ACTION.has(action));
  const looked = new Map<string, number>();
  for (const menu of buttons.filter(({ action }) => action === 'menu')) {
    const seen = looked.get(menu.table) ?? 0;
    looked.set(menu.table, seen + 1);
    if (seen < MENU_ROWS) offered.push(...(await rowMenuActions(page, menu.table, menu.id)).map((action) => ({ ...menu, action })));
  }
  const first = new Map<string, RowAction>();
  for (const one of offered) if (!first.has(`${one.table} ${one.action}`)) first.set(`${one.table} ${one.action}`, one);
  return [...first.values()].map(({ table, id, action }) => ({
    name: `«${action}» of a row of ${table}`,
    press: (on) => rowAction(on, table, id, action),
  }));
}

/** What every list on view opens: its «+», its «Columns» and the actions of its rows. */
export async function listOpeners(page: Page): Promise<Opener[]> {
  const adds = await addButtons(page).count();
  const columns = await shown(page).locator('.data-table [data-testid$="-columns"]:not([data-testid$="-more-columns"]):visible').evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-testid') ?? ''));
  return [
    ...Array.from({ length: adds }, (_, index) => ({ name: `«+» ${index + 1}`, press: (on: Page) => addButtons(on).nth(index).click() })),
    ...columns.map((hook) => ({ name: `«Columns», ${hook}`, press: (on: Page) => shown(on).locator(`[data-testid="${hook}"]:visible`).click() })),
    ...(await rowOpeners(page)),
  ];
}

/** The hook of each button of the screen on view outside its lists, once per kind: those of a line repeat with the line's id. */
export const buttonHooks = (page: Page): Promise<string[]> =>
  shown(page).evaluate((screen) => {
    const buttons = [...screen.querySelectorAll<HTMLElement & { disabled?: boolean }>('ion-button[data-testid], button[data-testid]')];
    const pressed = buttons.filter(
      (button) => button.checkVisibility() && !button.disabled && !button.closest('.data-table') && !button.hasAttribute('href') && button.getAttribute('role') !== 'tab',
    );
    const kindOf = (hook: string): string => hook.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/g, '#');
    const named = pressed.map((button) => button.dataset.testid ?? '');
    return named.filter((hook, at) => named.findIndex((other) => kindOf(other) === kindOf(hook)) === at);
  });

/** Each of those buttons but the `common` ones, which every screen has in its bar. */
export async function buttonOpeners(page: Page, common: readonly string[] = []): Promise<Opener[]> {
  const hooks = (await buttonHooks(page)).filter((hook) => !common.includes(hook) && !KEPT.has(hook));
  return hooks.map((hook) => ({ name: `«${hook}»`, press: (on) => shown(on).locator(`[data-testid="${hook}"]:visible`).first().click() }));
}

/** What a press brings: a window, a menu, a part of the screen that was not there (the form of a card, in its place),
 *  something else of the screen (another view, another page), or nothing. */
export type Brought = 'window' | 'menu' | 'part' | 'another' | 'nothing';

/** How long a window may take to come up, with what it reads before it shows; how long a press is given to bring one; and
 *  how long a window may take once all it asked for is answered. */
const OPENS_MS = 10_000;
const QUIET_MS = 1_000;
const DRAWN_MS = 300;
const MENU = 'ion-popover:visible';
/** An action of a menu: an entry with its icon. Without one it is something to choose (a product to add), not to do. */
const ENTRY = `${MENU} ion-item:has(> ion-icon)`;

/** What the screen on view shows: how many things to fill or press, and its texts. */
async function shows(page: Page): Promise<{ address: string; controls: number; said: string }> {
  const screen = shown(page);
  const controls = await screen.locator(':is(ion-input, ion-select, ion-textarea, ion-searchbar, ion-checkbox, ion-button):visible').count();
  return { address: new URL(page.url()).pathname, controls, said: await screen.innerText() };
}

/** Whether a window comes up over `before` while the page is still reading, or as soon as it has read. */
async function windowOnceRead(page: Page, before: OnView, pending: PendingRequests): Promise<boolean> {
  const reading = async (): Promise<boolean> => pending.count() > 0 || (await page.locator(LOADING).count()) > 0;
  const until = Date.now() + OPENS_MS;
  let busy = await reading();
  while (busy && Date.now() < until) {
    busy = await reading();
    if (await windowOver(page, before, DRAWN_MS)) return true;
  }
  return false;
}

/** Presses `opener` and says what it brought. */
export async function brought(page: Page, opener: Opener): Promise<Brought> {
  const pending = pendingRequests(page);
  try {
    return await broughtBy(page, opener, pending);
  } finally {
    pending.stop();
  }
}

async function broughtBy(page: Page, opener: Opener, pending: PendingRequests): Promise<Brought> {
  const windows = await onView(page);
  const before = await shows(page);
  if (await windowOf(page, () => opener.press(page), QUIET_MS)) return 'window';
  // The menu whose entry led there may still be closing.
  if (new URL(page.url()).pathname !== before.address) return 'another';
  if (await page.locator(ENTRY).count()) return 'menu';
  if (await windowOnceRead(page, windows, pending)) return 'window';
  const after = await shows(page);
  if (after.address !== before.address) return 'another';
  if (after.controls > before.controls) return 'part';
  return after.said === before.said ? 'nothing' : 'another';
}

/** Each action of the menu `opener` has just opened, pressed as a person does: the menu first. */
export async function entryOpeners(page: Page, opener: Opener): Promise<Opener[]> {
  const entries = await page.locator(ENTRY).allInnerTexts();
  return entries.map((entry, index) => ({
    name: `${opener.name} › «${entry.trim()}»`,
    press: async (on) => {
      await opener.press(on);
      await on.locator(ENTRY).nth(index).click();
    },
  }));
}

/** The «Edit» of the window in front, which `opener` has just opened: it opens another over it. */
export async function editOpeners(page: Page, opener: Opener): Promise<Opener[]> {
  const edit = async (on: Page) => on.locator(`${await frontWindow(on)} [data-testid$="-edit"]:visible`).first();
  if (!(await (await edit(page)).count())) return [];
  const press = async (on: Page): Promise<void> => {
    await windowOf(on, () => opener.press(on));
    await untilStill(on);
    await windowOf(on, async () => (await edit(on)).click());
  };
  return [{ name: `${opener.name} › «Edit»`, press }];
}
