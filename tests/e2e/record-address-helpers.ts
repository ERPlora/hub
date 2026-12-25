// What the e2e of a record opened from a list at an address of its own share: «Copy link» and what it copies, a new
// tab on a link, and the whole round of a record that opens in a window over its list (`open=<id>&modal=record`, with
// the prefix of the second table of a screen): opened from its row, back after a reload, copied, closed with its own
// button and with Back, and opened from its link in another tab, at 390, 834 and 1440. The same round for a record
// that opens over its list under a parameter of its own, as the inboxes' conversations do (`?conversation=<id>`).
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const COPIED = /^(Link copied|Enlace copiado)$/;

/** Lets each test of the spec read and write the clipboard, where «Copy link» leaves the address. */
export function allowsTheClipboard(): void {
  test.beforeEach(async ({ context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  });
}

/** «Copy link» copies the address on view and says so. On a narrow page the bar's actions are in its «⋮». */
export async function copiesItsLink(page: Page, button: string): Promise<void> {
  const copy = page.locator(`[data-testid=${button}]:visible`);
  if (!(await copy.isVisible())) await shown(page).getByTestId('topbar-more').click();
  await copy.click();
  await expect(toastSaying(page, COPIED)).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
}

/** A new tab of the same browser on `url`, at `size`. */
export async function newTab(context: BrowserContext, url: string, size: { width: number; height: number }): Promise<Page> {
  const tab = await context.newPage();
  await tab.setViewportSize(size);
  await openWhenFree(tab, url);
  return tab;
}

export const entries = (page: Page): Promise<number> => page.evaluate(() => window.history.length);

type Size = (typeof THREE_SIZES)[number];

/** A record opened from its row over its list. */
interface FromItsRow {
  list: string;
  row: (tab: Page) => Locator;
  /** Waits until the record shows. */
  shows: (tab: Page) => Promise<void>;
}

async function openFromItsRow(page: Page, record: FromItsRow, size: Size): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(record.list);
  await record.row(page).click();
  await record.shows(page);
}

/** Its link in another tab, without the list behind: its own button puts the list in that entry's place. */
async function closesFromItsLink(
  context: BrowserContext,
  at: { link: string; size: Size },
  record: FromItsRow & { shown: (tab: Page) => Locator; close: (tab: Page) => Promise<void>; named: RegExp },
): Promise<void> {
  const shared = await newTab(context, at.link, at.size);
  await record.shows(shared);
  // Counted once the window is on screen: as Ionic presents it, the first page of a visit adds a step of its own to the
  // history, for the browser's Back to close it (base/frontend/lib/back-step.ts). Its fields can hold the record before.
  await expect(record.shown(shared)).toBeVisible();
  const before = await entries(shared);
  await record.close(shared);
  await expect(record.shown(shared)).toBeHidden();
  await expect(shared).not.toHaveURL(record.named);
  await expect(record.row(shared)).toBeVisible();
  expect(await entries(shared)).toBe(before);
  await shared.close();
}

/** A record that opens in a window over its list. */
export interface InAWindow {
  /** The prefix its table writes its parameters with (`rules.` for the second table of a screen). */
  prefix?: string;
  /** Its list, searched down to it when it has a search. */
  list: string;
  id: string;
  row: (tab: Page) => Locator;
  window: (tab: Page) => Locator;
  /** Waits until the window shows the record. */
  shows: (tab: Page) => Promise<void>;
  copy: string;
  close: string;
  shot: string;
}

export async function opensInItsWindow(page: Page, context: BrowserContext, record: InAWindow): Promise<void> {
  const close = (tab: Page) => record.window(tab).locator(`[data-testid=${record.close}]`).click();
  const prefix = (record.prefix ?? '').replaceAll('.', '\\.');
  // The list's own state, which the record's address keeps beside it: its search, when it has one.
  const kept = async (tab: Page) => {
    if (record.list.includes('search=')) await expect(tab).toHaveURL(new RegExp(`[?&]${prefix}search=`));
  };
  for (const size of THREE_SIZES) {
    await openFromItsRow(page, record, size);
    await expect(page).toHaveURL(new RegExp(`[?&]${prefix}open=${record.id}&${prefix}modal=record$`));
    await kept(page);

    await page.reload();
    await record.shows(page);
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);
    const link = page.url();

    // Reloaded over its list, its own button goes back to the list: Forward opens the record again, which a second
    // entry of the list put in its place would not.
    await close(page);
    await expect(record.window(page)).toBeHidden();
    await expect(page).not.toHaveURL(/open=|modal=/);
    await kept(page);
    await page.goForward();
    await expect(page).toHaveURL(link);
    await record.shows(page);

    await closesFromItsLink(context, { link, size }, { ...record, shown: record.window, close, named: /open=|modal=/ });

    await page.goBack();
    await expect(record.window(page)).toBeHidden();
    await expect(page).not.toHaveURL(/open=|modal=/);
    await kept(page);
    await expect(record.row(page)).toBeVisible();
  }
}

/** A name input of a form window, holding `name`. */
export const holds = (window: Locator, testid: string, name: string) => expect(window.locator(`[data-testid=${testid}] input`)).toHaveValue(name);
export const rowOf = (testid: string, id: string) => (tab: Page) => shown(tab).locator(`[data-testid=${testid}-row][data-id="${id}"]`);
export const modal = (testid: string) => (tab: Page) => tab.locator(`ion-modal[data-testid=${testid}]`);

/** A record that opens as its own page. */
export interface InItsPage {
  list: string;
  /** The address of the list, which the record's own Back leaves. */
  listPath: RegExp;
  recordPath: RegExp;
  row: (tab: Page) => Locator;
  shows: (tab: Page) => Locator;
  /** Back from a link lands on the whole list, where the record's row is on its first page. */
  listedAfterBack: boolean;
  copy: string;
  shot: string;
}

export async function opensAsItsPage(page: Page, context: BrowserContext, record: InItsPage): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await openWhenFree(page, record.list);
    await record.row(page).click();
    await expect(page).toHaveURL(record.recordPath);
    await expect(record.shows(page)).toBeVisible();

    await openWhenFree({ goto: () => page.reload() }, page.url());
    await expect(record.shows(page)).toBeVisible();
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);

    const shared = await newTab(context, page.url(), size);
    await expect(record.shows(shared)).toBeVisible();
    const before = await entries(shared);
    await shown(shared).locator('[data-testid=topbar-back]').click();
    await expect(shared).toHaveURL(record.listPath);
    if (record.listedAfterBack) await expect(record.row(shared)).toBeVisible();
    expect(await entries(shared)).toBe(before);
    await shared.close();

    await page.goBack();
    await expect(page).toHaveURL(record.listPath);
    await expect(record.row(page)).toBeVisible();
  }
}

/** A record that opens over its searched list under a parameter of its own (`?conversation=<id>`). */
export interface UnderItsParameter {
  /** Its list, searched down to it. */
  list: string;
  param: string;
  /** Its id, when the spec knows it. */
  id?: string;
  row: (tab: Page) => Locator;
  /** What shows the record, gone once it is closed. */
  pane: (tab: Page) => Locator;
  /** Waits until it shows the record. */
  shows: (tab: Page) => Promise<void>;
  copy: string;
  close: string;
  shot: string;
}

export async function opensUnderItsParameter(page: Page, context: BrowserContext, record: UnderItsParameter): Promise<void> {
  const close = (tab: Page) => record.pane(tab).locator(`[data-testid=${record.close}]`).click();
  const named = new RegExp(`${record.param}=`);
  for (const size of THREE_SIZES) {
    await openFromItsRow(page, record, size);
    await expect(page).toHaveURL(new RegExp(`[?&]${record.param}=${record.id ?? '[^&#]+'}$`));
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);
    const link = page.url();

    // Opening it added a step in front of the searched list: Back lands on that list, which a replaced entry would not.
    await page.goBack();
    await expect(record.pane(page)).toBeHidden();
    await expect(page).not.toHaveURL(named);
    await expect(page).toHaveURL(/[?&]search=/);
    await page.goForward();
    await record.shows(page);
    await close(page);
    await expect(record.pane(page)).toBeHidden();
    await expect(page).not.toHaveURL(named);

    await closesFromItsLink(context, { link, size }, { ...record, shown: record.pane, close, named });
  }
}
