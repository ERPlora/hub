// flow: APPOINTMENT-F01, APPOINTMENT-F27, BASE-F95, REPORTS-F02, TASK-F04, TASK-F13, FLOW-F11, BASE-F30, BASE-F35, BASE-F37 — every screen of every app
// of the Hub (journey-screens.ts), in Spanish and in English and with names as long as real ones (text-fits-seed.ts), at
// the three sizes and on a phone of 320, in Roboto, the font the tablets draw it in, reads its texts whole (text-cut.ts), and so does the
// window each «+» of its lists opens (text-fits-windows.ts): no text cut by its box with no title to read it whole, no field's hint
// longer than its field, no short word split over two lines, and nothing past the right edge of the page. Every screen
// of one record of every app, its id in the address, opens a record of the seed's, in Spanish and in English, and one
// with none fails: an automation's editor, with each kind of step open with its «More options», the labels of their
// fields too, its History; and the sheets that a press on a row opens (text-fits-records.ts), whose title is often the only place that
// says whose they are; with them, the email inbox with an account and the notice of an upload that refused a file. Any text cut fails, with a screenshot of where it showed. The walk of every screen
// runs every night with the rest of the e2e, also on a tablet with the assistant docked beside the screen, which leaves
// it about 460 px; on a branch, CI runs its tests tagged @screens over the apps whose interface the branch changes
// (TEXT_FITS_APPS), so the PR that cuts a text is the one that turns red; the browser smoke, which stops a merge, runs
// the agenda «By professional», day and week, which sits behind a switch of its screen. On the day, each appointment says whole who and what, there and then: a title that
// gives it whole is not enough; nor is it for what a screen of the walk must show whole (`WHOLE`). A screen or a window
// with pickers, which open empty, is measured again with the longest option chosen in each (text-fits-pickers.ts). A cut already seen that waits on its issue is declared below with it (`DECLARED`): it is
// still measured, and the walk fails as well when a declared one no longer shows, so its line goes with its fix.
// The sections of Settings › Data & copies, behind their tab, read whole in both languages, the options of a choice too.
// The assistant's answer with a table as wide as a real one fits its bubble at the three sizes and at 320, in its panel (beside the
// screen, over it on a phone) and in a report's conversation: its cells break their text over lines and nothing in it
// scrolls sideways. The website editor and its preview's page read whole at the three sizes, at 320 and on a tablet turned
// sideways with the assistant docked: a computer's window, with less room for the screen than a tablet held upright;
// so does the page in a visitor's window of each of those sizes, with a draft as long as a real one (text-fits-website.ts).
// Every step that waits on the browser has a time limit (within-time.ts): a page that never answers fails its test.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { ask, lastAnswer } from './assistant-panel';
import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { signedInSpanish } from './login';
import { horizontalOverflow, LOADING, shown } from './page-on-view';
import { playedTurn, says } from './played-turn';
import { askNotebook, newNotebook } from './reports-blocks';
import { A } from './stack';
import { settled } from './still';
import { heldMegabytes } from './page-heap';
import { againstDeclared, type DeclaredCut, type SeenCut } from './declared-cuts';
import { appOf, hubApps, measuredApps, recordScreensAmong, registeredRoutes, screensAmong, withoutSample } from './journey-screens';
import { cutTexts, inRoboto, measureInOneFont } from './text-cut';
import { chooseInPickers, pickersIn } from './text-fits-pickers';
import { RECORD_APPS, type RecordScreen, removeRecords, seedRecords } from './text-fits-records';
import { BOOKED_DAY, recordScreens, removeLongTexts, seedLongTexts } from './text-fits-seed';
import { type Language, TABLE_ROWS, TABLE_TURN } from './text-fits-table';
import { visitorCuts } from './text-fits-website';
import { openSection } from './website-helpers';
import { addButtons, backClosesTheWindow, refuseWrites, WINDOW, windowOfAdd } from './text-fits-windows';
import { openAssistant } from './topbar';
import { withinTime } from './within-time';

interface Size {
  label: string;
  width: number;
  height: number;
  /** With the assistant's panel docked beside the screen. */
  assistant?: boolean;
}

/** The three sizes, the tablet at the 800 px a real Android one has upright (a label that fits at 820 may not there), and
 *  the narrowest phone the market still supports: what fits at 375 may not at 320. */
const SIZES: readonly Size[] = [
  { label: '1440', width: 1440, height: 900 },
  { label: '800', width: 800, height: 1280 },
  { label: '375', width: 375, height: 667 },
  { label: '320', width: 320, height: 568 },
];

/** The sizes of the nightly walk: those, a tablet of 820, and each tablet with the assistant docked beside the screen. No window
 *  rule changes between 800 and 820, but a box's do: a table shows one more column, the kitchen's bar leaves its narrow layout. */
const besideAssistant = (size: Size): Size[] => [size, { ...size, label: `${size.label}-assistant`, assistant: true }];
const NIGHT_SIZES: readonly Size[] = [SIZES[0], ...[SIZES[1], { label: '820', width: 820, height: 1180 }].flatMap(besideAssistant), ...SIZES.slice(2)];

/** A tablet turned sideways, where the windows of the till lay out in two columns narrower than a desk's. */
const SIDEWAYS: Size = { label: '1280', width: 1280, height: 800 };
/** The same with the assistant docked: past the side menu and the panel, the screen keeps about 620 px. */
const SIDEWAYS_ASSISTANT: Size = { ...SIDEWAYS, label: '1280-assistant', assistant: true };
/** The sections of the website editor, folded until a person opens them. */
const WEBSITE_SECTIONS = ['topbar', 'hero', 'about', 'catalog', 'gallery', 'reviews', 'contact', 'location'];
/** A window one pixel short of the room the website editor needs for its form and its preview side by side. */
const ONE_SHORT: Size = { label: '1149', width: 1149, height: 800 };

/** The screens behind a switch: the agenda's «By professional», by day and by week, on the booked day. `whole`: what
 *  must read whole on the screen itself, «…» or not. */
const SWITCHED: ReadonlyArray<{ screen: string; open: string[]; whole?: string }> = [
  {
    screen: 'agenda · by professional · day',
    open: ['appointment-toolbar-view-staff', 'appointment-toolbar-span-day'],
    whole: '[data-testid=appointment-grid-appointment]',
  },
  { screen: 'agenda · by professional · week', open: ['appointment-toolbar-view-staff', 'appointment-toolbar-span-week'] },
];

/** The apps whose screens this run measures: every app, or on a branch those whose interface it changes. */
const MEASURED = measuredApps();
const measures = (address: string): boolean => MEASURED.includes(appOf(address));

/** How long a step that waits on the browser may take: a navigation, a scan of the page, a screenshot. */
const STEP_MS = 30_000;

/** The JavaScript a screen's page may hold, in MB: a page of its own holds a fraction of it. One page that loaded the
 *  Hub screen after screen piled up gigabytes in its renderer, until Chrome cut every load of that page and its screen
 *  never showed (hub#2874). */
const PAGE_HEAP_MB = 400;

/** What a screen of the walk must show whole, there and then, «…» or not: a title or a tap that gives it whole is not
 *  enough for what the person decides by, such as the hour an order ahead is for. */
const WHOLE: Readonly<Record<string, string>> = {
  '/online_order/orders': '[data-testid=online-order-orders-row] > th',
  '/whatsapp_inbox/settings': '[data-testid=whatsapp-inbox-templates-row] > [data-column=status]',
};

const LANGUAGES: ReadonlyArray<{ code: Language; name: string }> = [
  { code: 'es', name: 'Spanish' },
  { code: 'en', name: 'English' },
];

/** The cuts of the walk already seen that wait on their issue, in each language: its fix removes the line. */
const DECLARED: Readonly<Record<Language, readonly DeclaredCut[]>> = { en: [], es: [] };

/** Where the assistant writes its answers, opened at `address` (with `app` on): its panel, beside the screen or over it
 *  on a phone, and the conversation of a report. `answer` is its last answer's bubble; only `scan` is read. */
interface TableHost {
  screen: string;
  address: string;
  app?: string;
  scan: string;
  answer: (page: Page) => Locator;
  ask: (page: Page, question: string) => Promise<void>;
  /** Again after each resize: the panel may close as the window crosses from a tablet to a phone. */
  reopen?: (page: Page) => Promise<unknown>;
  sizes: readonly Size[];
}

const PANEL: TableHost = {
  screen: 'assistant · answer with a table',
  address: '/',
  scan: '[data-testid=assistant-panel]',
  answer: lastAnswer,
  ask: async (on, question) => {
    await openAssistant(on);
    await ask(on, question);
  },
  reopen: openAssistant,
  sizes: SIZES,
};

const REPORT: TableHost = {
  screen: 'reports · answer with a table',
  address: '/reports/reports',
  app: 'reports',
  scan: '.notebook__conversation',
  answer: (on) => on.locator('.notebook__bubble.is-assistant').last(),
  ask: async (on, question) => {
    await newNotebook(on);
    await askNotebook(on, question);
  },
  // Its conversation shows on a desk only: a notebook under 1000 px folds it away.
  sizes: [SIZES[0]],
};

const addressOf = (screen: string): string => (screen === '/appointment/agenda' ? `${screen}?date=${BOOKED_DAY}` : screen);
const described = (seen: SeenCut): string => `${seen.screen} · ${seen.size} · ${seen.kind} · ${seen.box} «${seen.text}»`;
const declaredLine = (cut: DeclaredCut): string => `${cut.screen} · ${cut.size} · ${cut.kind} «${cut.text}» · ${cut.issue}`;
const snapName = (seen: SeenCut): string => `text-fits-${seen.screen.replace(/[^a-z0-9]+/gi, '-')}-${seen.size}`;

/** The texts cut on the page on view, or in what of it `within` matches (inside `whole`, also those a title gives whole),
 *  and what of it lies past the right edge (a button half out of the screen). */
async function cutsOnView(page: Page, whole?: string, within?: string): Promise<Omit<SeenCut, 'screen' | 'size'>[]> {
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
async function assistantClosed(page: Page): Promise<void> {
  if ((await panel(page).getAttribute('data-open')) === 'true') await undocked(page);
}

/** What else of a screen is measured at each size, after the screen as it opens: another view of it, a frame in it. */
type Cuts = Omit<SeenCut, 'screen' | 'size'>[];
type MoreOf = (where: string) => Promise<Cuts>;

/** How a screen is measured: what must read whole there, at which sizes, what else of it, and only what `within` matches. */
interface Measuring {
  whole?: string;
  sizes?: readonly Size[];
  more?: MoreOf;
  within?: string;
  /** What to open again at each size. */
  atEach?: RecordScreen['atEach'];
}

/** The texts cut on the screen on view at each size (and in `more`), a screenshot of each size that cuts one. */
async function measured(page: Page, screen: string, { whole, sizes = SIZES, more, within, atEach }: Measuring = {}): Promise<SeenCut[]> {
  const out: SeenCut[] = [];
  for (const size of sizes) {
    const where = `${screen} at ${size.label}`;
    await withinTime(`resizing ${where}`, page.setViewportSize({ width: size.width, height: size.height }), STEP_MS);
    if (size.assistant) await withinTime(`docking the assistant beside ${where}`, docked(page), STEP_MS);
    if (atEach) await withinTime(`opening ${where}`, atEach(page), STEP_MS);
    await withinTime(`settling ${where}`, settled(page), STEP_MS);
    // A page Ionic is still bringing in is painted at opacity 0: measured then, it would show nothing to cut.
    await expect(shown(page), `${where} on view`).not.toHaveClass(/ion-page-invisible/, { timeout: 20_000 });
    await expect(page.locator(LOADING), `${where} still loading`).toHaveCount(0, { timeout: 20_000 });
    await withinTime(`settling ${where}`, settled(page), STEP_MS);
    // What must read whole is there to measure, on the desk where the list is a table: never a pass on nothing.
    if (whole && size === sizes[0]) await expect(page.locator(whole).first(), `${where}: what it must show whole`).toBeVisible();
    if (within) await expect(page.locator(within).first(), `${where}: what is measured`).toBeVisible();
    const found = await withinTime(`the scan of ${where}`, cutsOnView(page, whole, within), STEP_MS);
    if (more) found.push(...(await more(where)));
    const cuts = found.map((cut) => ({ screen, size: size.label, ...cut }));
    if (cuts.length) await withinTime(`the screenshot of ${where}`, capture(page, snapName(cuts[0])), STEP_MS);
    out.push(...cuts);
    if (size.assistant) await withinTime(`closing the assistant beside ${where}`, undocked(page), STEP_MS);
  }
  const held = await withinTime(`the memory of ${screen}`, heldMegabytes(page), STEP_MS);
  expect(held, `the JavaScript the page of ${screen} holds, in MB`).toBeLessThan(PAGE_HEAP_MB);
  return out;
}

/** Opens `address` in a page of its own, closing the one before (`PAGE_HEAP_MB`), again while the business is busy, with a
 *  time limit: Playwright sets none on a navigation in this suite. */
async function opened(address: string): Promise<void> {
  await withinTime(`closing the page before ${address}`, page.close(), STEP_MS);
  page = await withinTime(`a new page for ${address}`, context.newPage(), STEP_MS);
  await withinTime(`opening ${address}`, openWhenFree(page, address), STEP_MS + 5_000);
  expect(await withinTime(`the font of ${address}`, inRoboto(page), STEP_MS), `${address} drawn in Roboto`).toBe(true);
}

/** The texts cut on the agenda «By professional», by day and by week, on the booked day, at each of `sizes`. */
async function agendaCuts(sizes: readonly Size[]): Promise<SeenCut[]> {
  const seen: SeenCut[] = [];
  for (const switched of SWITCHED) {
    await opened(addressOf('/appointment/agenda'));
    for (const testid of switched.open) await page.locator(`[data-testid=${testid}]:visible`).click({ timeout: STEP_MS });
    seen.push(...(await measured(page, switched.screen, { whole: switched.whole, sizes })));
  }
  return seen;
}

let context: BrowserContext;
let page: Page;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  // In the business's last minutes the seed waits for its midnight (text-fits-seed.ts).
  test.setTimeout(420_000);
  ({ context, page } = await signedInSpanish(browser, SIZES[0], '/'));
  await measureInOneFont(context);
  await turnOnMissing(context, A, hubApps().filter((app) => app !== 'base'), turnedOn);
  await seedLongTexts(context);
});

test.afterAll(async () => {
  await removeLongTexts(context);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('the agenda «By professional», by day and by week, reads its customers and services whole at the three sizes and on a phone of 320 @smoke', async () => {
  test.setTimeout(180_000);
  const seen = await agendaCuts(SIZES);
  expect(seen.map(described), 'texts cut').toEqual([]);
});

/** The texts cut on each of `records`, opened as a person opens it, at each of `sizes`. */
async function recordCuts(records: readonly RecordScreen[], sizes: readonly Size[]): Promise<SeenCut[]> {
  expect(records.length, 'screens of one record the seed opened').toBeGreaterThan(0);
  const seen: SeenCut[] = [];
  for (const record of records) {
    await opened(record.address);
    if (record.open) await withinTime(`opening the ${record.screen}`, record.open(page), STEP_MS);
    if (record.says) await expect(record.whole ? page.locator(record.whole) : shown(page), `the ${record.screen} on view`).toContainText(record.says);
    seen.push(...(await measured(page, record.screen, { whole: record.whole, sizes, atEach: record.atEach })));
  }
  return seen;
}

for (const language of LANGUAGES) {
  test(`every screen of one record of every app opens a record of the seed's and reads its texts whole, in ${language.name}, at the three sizes, on a phone of 320 and beside the assistant @screens`, async () => {
    test.setTimeout(60_000 * (recordScreens.length + 2));
    await speaking(language.code);
    const records = recordScreensAmong(await withinTime('reading the routes', registeredRoutes(page), STEP_MS), MEASURED);
    const sampled = recordScreens.filter((record) => measures(record.address));
    const unsampled = withoutSample(records, sampled.map((record) => record.address));
    expect(unsampled, 'screens of one record with no record of the seed to open (text-fits-seed.ts)').toEqual([]);
    test.skip(!sampled.length, 'none of the apps measured has a screen of one record');
    expect((await recordCuts(sampled, NIGHT_SIZES)).map(described), 'texts cut').toEqual([]);
  });
}

test('the sheet of a record says whose it is, the email inbox its texts and an upload why a file was refused, whole, in Spanish, at the three sizes, on a tablet held sideways and on a phone of 320 @screens', async () => {
  test.setTimeout(240_000);
  await speaking('es');
  await turnOnMissing(context, A, RECORD_APPS, turnedOn);
  try {
    const sheets = (await seedRecords(context)).filter((record) => measures(record.address));
    test.skip(!sheets.length, 'none of the apps measured has a sheet of the seed');
    expect((await recordCuts(sheets, [...SIZES, SIDEWAYS])).map(described), 'texts cut').toEqual([]);
  } finally {
    await removeRecords(context);
  }
});

/** The sections of Settings › Data & copies, each behind its tab (`#data`) and its address (`?data=`): the walk of every
 *  screen opens Settings on its first tab only. Export says with two radios what its file is for. */
const DATA_SECTIONS: RecordScreen[] = ['import', 'export', 'reset'].map((section) => ({
  screen: `settings · data & copies · ${section}`,
  address: `/settings?data=${section}#data`,
  open: (on) => expect(shown(on).locator(`[data-testid=data-section-${section}]`)).toHaveClass(/segment-button-checked/),
}));

/** Phones of 360 and 340 too. 360 is the commonest Android width: at 375 Arial fits «Copia de seguridad de este negocio»
 *  to the pixel, where a phone's own font runs it 3 px past its line; at 360 no font fits it on one line. 340 and 320
 *  are a 360 phone with Android's display size turned up, where Ionic's equal share of each tab is narrower than
 *  «Restablecer». */
const DATA_SIZES: readonly Size[] = [...NIGHT_SIZES, ...[360, 340].map((width) => ({ label: String(width), width, height: 800 }))];

for (const language of LANGUAGES) {
  test(`every section of Settings › Data & copies reads its texts whole, in ${language.name}, at the three sizes, beside the assistant and on phones down to 320 @screens`, async () => {
    test.skip(!MEASURED.includes('base'), 'Settings is base’s, and base is not among the apps measured');
    test.setTimeout(60_000 * (DATA_SECTIONS.length + 2));
    await speaking(language.code);
    expect((await recordCuts(DATA_SECTIONS, DATA_SIZES)).map(described), 'texts cut').toEqual([]);
  });
}

/** The Hub in `language` from the next page it opens, as the person's choice leaves it: `address` on a page of its own. */
async function speaking(language: Language, address = '/'): Promise<void> {
  await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
  await opened(address);
  await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language}`));
}

/** What of the last answer of `host` cannot be read whole at `size`: its texts cut, and how far anything in it runs past
 *  its own box (a table wider than its bubble scrolls sideways inside it). */
async function answerCuts(host: TableHost, size: Size): Promise<SeenCut[]> {
  const cuts: Omit<SeenCut, 'screen' | 'size'>[] = await cutTexts(page, '', host.scan);
  const past = await host.answer(page).evaluate((bubble) =>
    Math.max(0, ...[bubble, ...bubble.querySelectorAll('*')].map((el) => el.scrollWidth - el.clientWidth)),
  );
  if (past > 1) cuts.push({ kind: 'overflow', box: 'answer', text: `${past} px past its bubble` });
  return cuts.map((cut) => ({ screen: host.screen, size: size.label, ...cut }));
}

/** The cuts of the answer with a table `host` gives in each language, at each of its sizes, with a screenshot of each. */
async function tableCuts(host: TableHost): Promise<SeenCut[]> {
  if (host.app) await turnOnMissing(context, A, [host.app], turnedOn);
  const seen: SeenCut[] = [];
  for (const language of LANGUAGES) {
    const turn = TABLE_TURN[language.code];
    await speaking(language.code, host.address);
    await withinTime(`closing the assistant before ${host.screen}`, assistantClosed(page), STEP_MS);
    playedTurn(page).script.push(says(turn.answer));
    await withinTime(`asking ${host.screen} in ${language.name}`, host.ask(page, turn.ask), STEP_MS);
    await expect(host.answer(page).locator('table tbody tr')).toHaveCount(TABLE_ROWS);
    for (const size of host.sizes) {
      const where = `${host.screen} in ${language.name} at ${size.label}`;
      await withinTime(`resizing ${where}`, page.setViewportSize({ width: size.width, height: size.height }), STEP_MS);
      if (host.reopen) await withinTime(`opening again ${where}`, host.reopen(page), STEP_MS);
      await withinTime(`settling ${where}`, settled(page), STEP_MS);
      await host.answer(page).scrollIntoViewIfNeeded();
      seen.push(...(await withinTime(`the scan of ${where}`, answerCuts(host, size), STEP_MS)));
      const name = `text-fits-${host.screen.replace(/[^a-z]+/gi, '-')}-${language.code}-${size.label}`;
      await withinTime(`the screenshot of ${where}`, capture(page, name), STEP_MS);
    }
    await withinTime(`closing the assistant after ${host.screen}`, assistantClosed(page), STEP_MS);
  }
  return seen;
}

for (const host of [PANEL, REPORT]) {
  test(`${host.screen} fits its bubble, in Spanish and in English, at ${host.sizes.map((size) => size.label).join(', ')} @smoke`, async () => {
    test.setTimeout(240_000);
    expect((await tableCuts(host)).map(described), 'texts cut').toEqual([]);
  });
}

/** The website editor's preview: the draft's page in a frame, beside the form while the screen has room for both and
 *  behind the editor's «Preview» tab when it has not. */
const PREVIEW = '[data-testid=website-preview-frame]';
/** The width of the phone the preview draws (PreviewFrame.vue): beside the form it is never narrower. */
const PREVIEW_MIN = 390;
/** The editor's tab of `view`: «Edit» first, then «Preview» (`value` is the buttons' property, not an attribute). */
const viewTab = (view: 'edit' | 'preview'): Locator => page.locator('[data-testid=website-view] ion-segment-button').nth(view === 'edit' ? 0 : 1);

/** The texts cut in the website editor's preview at `where`: the screen with the preview on view, its «Preview» tab
 *  pressed if the editor shows one, and the draft's page in its frame. Back on the form after. */
async function previewCuts(where: string): Promise<Cuts> {
  const tab = viewTab('preview');
  const behindTab = await tab.isVisible();
  if (behindTab) await tab.click({ timeout: STEP_MS });
  const frame = page.locator(PREVIEW);
  await expect(frame, `the preview of ${where} on view`).toBeVisible();
  await expect(page.locator(LOADING), `the preview of ${where} still loading`).toHaveCount(0, { timeout: 20_000 });
  if (!behindTab) expect.soft((await frame.boundingBox())?.width, `the width of the preview of ${where}`).toBeGreaterThanOrEqual(PREVIEW_MIN);
  const draft = await (await frame.elementHandle({ timeout: STEP_MS }))?.contentFrame();
  if (!draft) throw new Error(`the preview of ${where} holds no page`);
  await expect(draft.locator('body[data-ep-template]'), `the draft's page in the preview of ${where}`).toHaveCount(1);
  await withinTime(`settling the preview of ${where}`, settled(page), STEP_MS);
  const cuts: Cuts = [...(behindTab ? await cutsOnView(page) : []), ...(await cutTexts(draft)).map((cut) => ({ ...cut, box: `preview >> ${cut.box}` }))];
  if (cuts.length) await withinTime(`the screenshot of the preview of ${where}`, capture(page, `text-fits-website-preview-${where.split(' at ').pop()}`), STEP_MS);
  if (behindTab) await viewTab('edit').click({ timeout: STEP_MS });
  return [...cuts, ...(await visitorCuts(context, page.viewportSize() ?? SIZES[0]))];
}

test('the website editor and its preview read their texts whole at the three sizes, on a phone of 320 and on a tablet turned sideways beside the assistant @smoke', async () => {
  test.setTimeout(240_000);
  await turnOnMissing(context, A, ['website'], turnedOn);
  await speaking('es', '/website');
  await withinTime('closing the assistant before the website editor', assistantClosed(page), STEP_MS);
  await expect(page.locator('[data-testid=website-editor]')).toBeVisible({ timeout: STEP_MS });
  const seen = await measured(page, '/website', { sizes: [...SIZES, SIDEWAYS_ASSISTANT, ONE_SHORT], more: previewCuts });
  expect(seen.map(described), 'texts cut').toEqual([]);
});

for (const language of LANGUAGES) {
  test(`the website editor with every section unfolded reads its texts whole, in ${language.name} @smoke`, async () => {
    test.setTimeout(180_000);
    await turnOnMissing(context, A, ['website'], turnedOn);
    await speaking(language.code, '/website');
    await withinTime('closing the assistant before the website editor', assistantClosed(page), STEP_MS);
    await onDesk('/website');
    for (const section of WEBSITE_SECTIONS) await withinTime(`unfolding ${section}`, openSection(page, section), STEP_MS);
    expect((await measured(page, '/website, unfolded')).map(described), 'texts cut').toEqual([]);
  });
}

/** How long the window of one «+» may take to measure at its sizes. */
const WINDOW_MS = 60_000;

/** The texts cut in what of the page `within` matches (the screen on view, by default) once a person has chosen in each of
 *  its pickers, if it has any. */
async function chosenCuts(screen: string, within?: string): Promise<SeenCut[]> {
  await onDesk(screen);
  const chosen = await withinTime(`choosing in the pickers of ${screen}`, chooseInPickers(page, within ? page.locator(within) : shown(page)), WINDOW_MS);
  return chosen ? measured(page, `${screen}, chosen in its pickers`, { within }) : [];
}

/** The page at the size of a desk, still. */
async function onDesk(screen: string): Promise<void> {
  await withinTime(`resizing ${screen}`, page.setViewportSize({ width: SIZES[0].width, height: SIZES[0].height }), STEP_MS);
  await withinTime(`settling ${screen}`, settled(page), STEP_MS);
}

/** The texts cut in the window each «+» of the screen at `address` opens, at the three sizes and on a phone of 320. */
async function windowCuts(address: string, screen: string): Promise<SeenCut[]> {
  await onDesk(screen);
  const seen: SeenCut[] = [];
  const presses = await addButtons(page).count();
  for (let index = 0; index < presses; index++) {
    test.info().setTimeout(test.info().timeout + WINDOW_MS);
    if (index) await opened(address).then(() => onDesk(screen));
    if (await withinTime(`opening the «+» ${index + 1} of ${screen}`, windowOfAdd(page, index), STEP_MS)) {
      const window = `${screen} · window of its «+» ${index + 1}`;
      seen.push(...(await measured(page, window, { within: WINDOW })));
      seen.push(...(await chosenCuts(window, WINDOW)));
      await withinTime(`closing the «+» ${index + 1} of ${screen} with Back`, backClosesTheWindow(page, screen), STEP_MS);
    }
  }
  return seen;
}

for (const language of LANGUAGES) {
  test(`every screen of every app, and the window each «+» of its lists opens, reads its texts whole, in ${language.name}, at the three sizes, on a phone of 320 and beside the assistant @screens`, async () => {
    test.setTimeout(300_000);
    await speaking(language.code);
    const screens = screensAmong(await withinTime('reading the routes', registeredRoutes(page), STEP_MS), MEASURED);
    test.setTimeout(300_000 + 30_000 * screens.length);
    const seen = MEASURED.includes('appointment') ? await agendaCuts(NIGHT_SIZES) : [];
    for (const screen of screens) {
      await opened(addressOf(screen));
      seen.push(...(await measured(page, screen, { whole: WHOLE[screen], sizes: NIGHT_SIZES })));
      const pickers = await pickersIn(shown(page)).count();
      seen.push(...(await windowCuts(addressOf(screen), screen)));
      if (!pickers) continue;
      await opened(addressOf(screen));
      await refuseWrites(page);
      seen.push(...(await chosenCuts(screen)));
    }
    const { undeclared, gone } = againstDeclared(seen, DECLARED[language.code].filter((cut) => measures(cut.screen)));
    expect(undeclared.map(described), 'texts cut').toEqual([]);
    expect(gone.map(declaredLine), 'declared cuts no longer seen: their issue is fixed, remove their line from DECLARED').toEqual([]);
  });
}
