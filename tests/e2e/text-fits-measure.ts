// How the walks of the texts (screens-text-fits.spec.ts, windows-text-fits.spec.ts) open an address and measure what is on
// view at each size: its texts read whole (text-cut.ts) and nothing past the right edge, also once a list's rows are
// unfolded, with a screenshot of where it was not so.
import { expect, type Page } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import type { SeenCut } from './declared-cuts';
import { heldMegabytes } from './page-heap';
import { horizontalOverflow, LOADING, shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';
import { chooseInPickers } from './text-fits-pickers';
import type { RecordScreen } from './text-fits-records';
import { atSize, type Size, SIZES } from './text-fits-sizes';
import type { Language } from './text-fits-table';
import { openAssistant } from './topbar';
import { withinTime } from './within-time';

/** How long a step that waits on the browser may take: a navigation, a scan of the page, a screenshot. */
export const STEP_MS = 30_000;

/** The JavaScript a screen's page may hold, in MB: a page of its own holds a fraction of it. One page that loaded the
 *  Hub screen after screen piled up gigabytes in its renderer, until Chrome cut every load of that page and its screen
 *  never showed (hub#2874). */
const PAGE_HEAP_MB = 400;

export const LANGUAGES: ReadonlyArray<{ code: Language; name: string }> = [
  { code: 'es', name: 'Spanish' },
  { code: 'en', name: 'English' },
];

export const described = (seen: SeenCut): string => `${seen.screen} · ${seen.size} · ${seen.kind} · ${seen.box} «${seen.text}»`;
const snapName = (seen: SeenCut): string => `text-fits-${seen.screen.replace(/[^a-z0-9]+/gi, '-')}-${seen.size}`;

/** The texts cut on the page on view, or in what of it `within` matches (inside `whole`, also those a title gives whole),
 *  and what of it lies past the right edge (a button half out of the screen). */
export async function cutsOnView(page: Page, whole?: string, within?: string): Promise<Omit<SeenCut, 'screen' | 'size'>[]> {
  const cuts = await cutTexts(page, whole, within);
  const past = await horizontalOverflow(page);
  return past > 0 ? [...cuts, { kind: 'overflow', box: 'page', text: `${past} px past the right edge` }] : cuts;
}

const panel = (page: Page) => page.locator('[data-testid=assistant-panel]');

/** The assistant's panel open and docked beside the screen, which takes the width it leaves. */
async function docked(page: Page): Promise<void> {
  await openAssistant(page);
  await expect(page.locator('html')).toHaveClass(/assistant-docked/);
}

/** The panel closed with Escape: the screen takes the whole window again. */
async function undocked(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
}

/** The panel closed if it is open: the next page opens it again as it was left, and it takes the screen's width. */
export async function assistantClosed(page: Page): Promise<void> {
  if ((await panel(page).getAttribute('data-open')) === 'true') await undocked(page);
}

/** What else of a screen is measured at each size, after the screen as it opens: another view of it, a frame in it. */
export type Cuts = Omit<SeenCut, 'screen' | 'size'>[];
export type MoreOf = (where: string) => Promise<Cuts>;

/** How a screen is measured: what must read whole there, at which sizes, what else of it, and only what `within` matches. */
export interface Measuring {
  whole?: string;
  sizes?: readonly Size[];
  more?: MoreOf;
  within?: string;
  /** What to open again at each size. */
  atEach?: RecordScreen['atEach'];
}

/** How many rows of each list are unfolded, one after another as a list holds one open at a time: their kinds differ, such
 *  as a sale and its void. */
const UNFOLDED_ROWS = 3;

/** Presses what unfolds the `at`-th row of every list inside `within`, or what folds it again; how many it pressed. */
const pressRows = (page: Page, within: string, at: number): Promise<number> =>
  page.evaluate(
    ([scope, index]) => {
      const tables = [...(document.querySelector(scope || 'body') ?? document.body).querySelectorAll('table')];
      const visible = (button: HTMLElement): boolean => button.checkVisibility();
      const rows = tables.flatMap((table) => [...table.querySelectorAll<HTMLElement>('.data-table__expand')].filter(visible)[index] ?? []);
      for (const row of rows) row.click();
      return rows.length;
    },
    [within, at] as const,
  );

/** Where rows are unfolded, and the cuts already seen there with them folded. */
interface Unfolding {
  screen: string;
  size: string;
  whole?: string;
  within?: string;
  already: Cuts;
}

/** The texts cut only once the rows of the lists on view are unfolded: on a phone most of a row is under it. The rows are
 *  folded again after. */
async function unfoldedCuts(page: Page, { screen, size, whole, within, already }: Unfolding): Promise<SeenCut[]> {
  const seen = [...already];
  const cuts: SeenCut[] = [];
  for (let at = 0; at < UNFOLDED_ROWS; at++) {
    const where = `${screen} at ${size}, its row ${at + 1} unfolded`;
    if (!(await withinTime(`unfolding ${where}`, pressRows(page, within ?? '', at), STEP_MS))) break;
    await withinTime(`settling ${where}`, settled(page), STEP_MS);
    const found = await withinTime(`the scan of ${where}`, cutsOnView(page, whole, within), STEP_MS);
    const added = found.filter((cut) => !seen.some((other) => other.kind === cut.kind && other.text === cut.text));
    seen.push(...added);
    cuts.push(...added.map((cut) => ({ screen, size, ...cut })));
    if (added.length) await withinTime(`the screenshot of ${where}`, capture(page, `${snapName(cuts[0])}-unfolded`), STEP_MS);
    await withinTime(`folding ${where}`, pressRows(page, within ?? '', at), STEP_MS);
  }
  return cuts;
}

/** The page on view still, with nothing left to load. */
export async function loaded(page: Page, where: string): Promise<void> {
  await withinTime(`settling ${where}`, settled(page), STEP_MS);
  // A page Ionic is still bringing in is painted at opacity 0: measured then, it would show nothing to cut.
  await expect(shown(page), `${where} on view`).not.toHaveClass(/ion-page-invisible/, { timeout: 20_000 });
  await expect(page.locator(LOADING), `${where} still loading`).toHaveCount(0, { timeout: 20_000 });
  await withinTime(`settling ${where}`, settled(page), STEP_MS);
}

/** The texts cut on the screen on view at each size (and in `more`), a screenshot of each size that cuts one. */
export async function measured(page: Page, screen: string, { whole, sizes = SIZES, more, within, atEach }: Measuring = {}): Promise<SeenCut[]> {
  const out: SeenCut[] = [];
  for (const size of sizes) {
    const where = `${screen} at ${size.label}`;
    await withinTime(`resizing ${where}`, atSize(page, size), STEP_MS);
    if (size.assistant) await withinTime(`docking the assistant beside ${where}`, docked(page), STEP_MS);
    if (atEach) await withinTime(`opening ${where}`, atEach(page), STEP_MS);
    await loaded(page, where);
    // What must read whole is there to measure, on the desk where the list is a table: never a pass on nothing.
    if (whole && size === sizes[0]) await expect(page.locator(whole).first(), `${where}: what it must show whole`).toBeVisible();
    if (within) await expect(page.locator(within).first(), `${where}: what is measured`).toBeVisible();
    const found = await withinTime(`the scan of ${where}`, cutsOnView(page, whole, within), STEP_MS);
    if (more) found.push(...(await more(where)));
    const cuts = found.map((cut) => ({ screen, size: size.label, ...cut }));
    if (cuts.length) await withinTime(`the screenshot of ${where}`, capture(page, snapName(cuts[0])), STEP_MS);
    out.push(...cuts, ...(await unfoldedCuts(page, { screen, size: size.label, whole, within, already: found })));
    if (size.assistant) await withinTime(`closing the assistant beside ${where}`, undocked(page), STEP_MS);
  }
  const held = await withinTime(`the memory of ${screen}`, heldMegabytes(page), STEP_MS);
  expect(held, `the JavaScript the page of ${screen} holds, in MB`).toBeLessThan(PAGE_HEAP_MB);
  return out;
}

/** `address` opened in a page of its own, closing `page`, the one before (`PAGE_HEAP_MB`), again while the business is
 *  busy, with a time limit: Playwright sets none on a navigation in this suite. */
export async function freshPage(page: Page, address: string): Promise<Page> {
  const context = page.context();
  await withinTime(`closing the page before ${address}`, page.close(), STEP_MS);
  const next = await withinTime(`a new page for ${address}`, context.newPage(), STEP_MS);
  await withinTime(`opening ${address}`, openWhenFree(next, address), STEP_MS + 5_000);
  expect(await withinTime(`the font of ${address}`, inRoboto(next), STEP_MS), `${address} drawn in Roboto`).toBe(true);
  return next;
}

/** The Hub in `language` from the next page it opens, as the person's choice leaves it: `address` on a page of its own. */
export async function pageSpeaking(page: Page, language: Language, address = '/'): Promise<Page> {
  await page.context().addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
  const next = await freshPage(page, address);
  await expect(next.locator('html')).toHaveAttribute('lang', new RegExp(`^${language}`));
  return next;
}

/** How long choosing in every picker of a screen or a window may take. */
export const WINDOW_MS = 60_000;

/** The texts cut in what of the page `within` matches (the screen on view, by default) once a person has chosen in each of
 *  its pickers, if it has any, at `sizes`. */
export async function chosenCuts(page: Page, screen: string, within?: string, sizes: readonly Size[] = SIZES): Promise<SeenCut[]> {
  await onDesk(page, screen);
  const chosen = await withinTime(`choosing in the pickers of ${screen}`, chooseInPickers(page, within ? page.locator(within) : shown(page)), WINDOW_MS);
  return chosen ? measured(page, `${screen}, chosen in its pickers`, { within, sizes }) : [];
}

/** The page at the size of a desk, with nothing left to load. */
export async function onDesk(page: Page, screen: string): Promise<void> {
  await withinTime(`resizing ${screen}`, atSize(page, SIZES[0]), STEP_MS);
  await loaded(page, screen);
}
