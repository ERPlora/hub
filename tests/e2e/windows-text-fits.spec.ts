// flow: BASE-F95 — every window a press opens on every screen of every app reads its texts whole (text-cut.ts), in Spanish
// and in English, with names as long as real ones (text-fits-seed.ts), at the three sizes, on a phone of 320 and on one
// of 360 with the interface at its largest, in Roboto: the «+» of its lists, their «Columns» and each action their rows
// offer, in a button or inside «⋮», and on the start and the screen of one record each of its buttons. What is pressed is read from the
// screen (text-fits-openers.ts), never from a list of windows, and every write is refused, so nothing it presses is
// done. A window with pickers, which open empty, is measured again with the longest option chosen in each. Once
// measured, each is closed with the browser's Back, which leaves the screen on view. The screens themselves are
// screens-text-fits.spec.ts's. It runs every night; on a branch, over the apps whose interface it changes, only the windows
// of the lists (@screens), as those of the records take as long as all the rest.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { againstDeclaredWindows, type DeclaredWindow, type SeenCut } from './declared-cuts';
import { appOf, hubApps, measuredApps, registeredRoutes, screensAmong } from './journey-screens';
import { signedInSpanish } from './login';
import { A } from './stack';
import { measureInOneFont } from './one-font';
import { DECLARED_WINDOWS } from './text-fits-declared';
import { assistantClosed, chosenCuts, described, freshPage, LANGUAGES, measured, onDesk, pageSpeaking, STEP_MS, WINDOW_MS } from './text-fits-measure';
import { brought, buttonHooks, buttonOpeners, editOpeners, entryOpeners, listOpeners, type Opener } from './text-fits-openers';
import type { RecordScreen } from './text-fits-records';
import { addressOf, recordScreens, removeLongTexts, seedLongTexts } from './text-fits-seed';
import { SIZES, WINDOW_SIZES } from './text-fits-sizes';
import { appsWithoutWindows, type Walked } from './text-fits-walked';
import { backClosesTheWindow, frontWindow, WINDOW } from './text-fits-windows';
import { withinTime } from './within-time';

const MEASURED = measuredApps();

const HOME: RecordScreen = { screen: 'the start', address: '/' };

let context: BrowserContext;
let page: Page;
const turnedOn: string[] = [];
/** What the test on view has pressed on each screen. */
let walked: Walked[] = [];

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

/** Opens a screen as a person has it on view, on a page of its own at the size of a desk. */
async function screenOpened({ screen, address, open }: RecordScreen): Promise<void> {
  page = await freshPage(page, address);
  // Left open by a press, it takes the screen's width.
  await withinTime(`closing the assistant beside ${screen}`, assistantClosed(page), STEP_MS);
  if (open) await withinTime(`opening the ${screen}`, open(page), STEP_MS);
  await onDesk(page, screen);
}

/** Each cut once, where it was seen first: what the screen itself cuts shows again with every part opened on it. */
const onceEach = (seen: readonly SeenCut[]): SeenCut[] => {
  const keyOf = ({ size, kind, box, text }: SeenCut): string => [size, kind, box, text].join('|');
  return [...new Map([...seen].reverse().map((cut) => [keyOf(cut), cut])).values()].reverse();
};

/** The texts cut in each window, and in each part of `screen` that was not there, the presses `openersOf` reads on it
 *  bring. */
async function windowCuts(screen: RecordScreen, openersOf: (page: Page) => Promise<Opener[]>): Promise<SeenCut[]> {
  await screenOpened(screen);
  const openers = await withinTime(`reading what ${screen.screen} opens`, openersOf(page), WINDOW_MS);
  const walk: Walked = { address: screen.address, pressed: openers.length, windows: 0 };
  walked.push(walk);
  const seen: SeenCut[] = [];
  const said: string[] = [];
  let asOpened = true;
  // An entry of a menu, and the «Edit» of a window, are added as what holds them opens.
  for (const opener of openers) {
    test.info().setTimeout(test.info().timeout + WINDOW_MS);
    const window = `${screen.screen} · ${opener.name}`;
    if (!asOpened) await screenOpened(screen);
    const came = await withinTime(`pressing ${window}`, brought(page, opener), STEP_MS);
    said.push(`${came}: ${window}`);
    asOpened = came === 'window' || came === 'nothing';
    if (came === 'menu') openers.push(...(await entryOpeners(page, opener)));
    if (came === 'part') seen.push(...(await measured(page, window, { sizes: WINDOW_SIZES })));
    if (came !== 'window') continue;
    walk.windows += 1;
    const within = await frontWindow(page);
    seen.push(...(await measured(page, window, { within, sizes: WINDOW_SIZES })));
    openers.push(...(await editOpeners(page, opener)));
    seen.push(...(await chosenCuts(page, window, within, WINDOW_SIZES)));
    await withinTime(`closing the window of ${window} with Back`, backClosesTheWindow(page, window), STEP_MS);
    asOpened = (await page.locator(WINDOW).count()) === 0;
    if (asOpened) await onDesk(page, screen.screen);
  }
  // What was pressed, in the run's report: a window the walk stops reaching is seen there.
  if (said.length) await test.info().attach(`windows of ${screen.screen}`, { body: said.join('\n'), contentType: 'text/plain' });
  return onceEach(seen);
}

/** Fails with the texts cut in the windows of `screen` that no line of `declared` waits for, or with what stopped them, and
 *  lets the walk go on: one screen hides none of the others. All it saw, for the lines whose cut no longer shows. */
async function windowsRead(screen: RecordScreen, openersOf: (page: Page) => Promise<Opener[]>, declared: readonly DeclaredWindow[]): Promise<SeenCut[]> {
  let cuts: SeenCut[] = [];
  let stopped: string[] = [];
  try {
    cuts = await windowCuts(screen, openersOf);
  } catch (error) {
    stopped = [`${screen.screen}: ${String(error)}`];
  }
  const undeclared = againstDeclaredWindows(cuts, declared).undeclared.map(described);
  expect.soft([...undeclared, ...stopped], `texts cut in the windows of ${screen.screen}`).toEqual([]);
  return cuts;
}

for (const language of LANGUAGES) {
  test(`every window the lists of every screen open, with their «+», their «Columns» and the actions of their rows, reads its texts whole, in ${language.name}, at the three sizes, on a phone of 320 and with the interface at 120 % @screens`, async () => {
    test.setTimeout(300_000);
    page = await pageSpeaking(page, language.code);
    const screens = screensAmong(await withinTime('reading the routes', registeredRoutes(page), STEP_MS), MEASURED);
    test.setTimeout(300_000 + 30_000 * screens.length);
    walked = [];
    const seen: SeenCut[] = [];
    for (const screen of screens) seen.push(...(await windowsRead({ screen, address: addressOf(screen) }, listOpeners, DECLARED_WINDOWS)));
    expect.soft(appsWithoutWindows(walked), 'apps with a list whose walk opened no window: nothing of theirs was measured').toEqual([]);
    // Only with every app walked: the lines are of the lists of several.
    if (MEASURED.length < hubApps().length) return;
    const gone = againstDeclaredWindows(seen, DECLARED_WINDOWS).gone.map(({ window, kind, box, issue }) => `${window} · ${kind} · ${box} · ${issue}`);
    expect.soft(gone, 'declared cuts no longer seen: their issue is fixed, remove their line from text-fits-declared.ts').toEqual([]);
  });

  test(`every window the screen of one record opens, with its buttons and its lists, reads its texts whole, in ${language.name}, at the three sizes, on a phone of 320 and with the interface at 120 %`, async () => {
    test.setTimeout(300_000);
    page = await pageSpeaking(page, language.code);
    // The editor of an automation opens once: its steps are records of the same address.
    const records = recordScreens.filter(
      ({ address, within }, at) => MEASURED.includes(appOf(address)) && within !== WINDOW && recordScreens.findIndex((other) => other.address === address) === at,
    );
    test.skip(!records.length, 'none of the apps measured has a screen of one record');
    test.setTimeout(300_000 + 30_000 * records.length);
    // The bar's own windows («My apps», the help, the notices) are the same on every screen: opened once, from the start.
    await screenOpened(HOME);
    const common = await buttonHooks(page);
    if (MEASURED.includes('base')) await windowsRead(HOME, buttonOpeners, []);
    for (const record of records) {
      await windowsRead(record, async (on) => [...(await listOpeners(on)), ...(await buttonOpeners(on, common))], DECLARED_WINDOWS);
    }
  });
}
