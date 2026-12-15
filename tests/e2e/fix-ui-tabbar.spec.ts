// flow: ui:shell — on a phone (320×568, 360×740, 375×667, 390×844) the section tabbar of an
// app with four or five tabs shows EVERY tab whole, as a bottom navigation bar does (iOS tab bar,
// Material's navigation bar: three to five destinations, all on screen, labels never cut): no tab past
// the edge of the screen, no strip hiding tabs behind a sideways scroll, no tab spilling into the next,
// and no label cut, neither by its own box nor by its tab. Customers has four tabs, Sales and Inventory
// five; all in Spanish and in English, the source, with screenshots of Customers at 375, 390, 834 and 1440.
// Inventory's «Movimientos» / «Movements» is a word wider than a fifth of the strip: its tab takes the
// room it needs and the others share the rest. Only more tabs than fit (the owner's six tabs of Staff,
// STAFF-F21's «Commissions») keep scrolling with the next tab peeking (`tabbar-peek.ts`), and once the screen
// widens enough for them (a phone turned, a window made wider) they show every tab whole again.
// flow: none — Sales' tabbar at 375 px: Sales & POS has five tabs whose fourth label is one word wider
// than a fifth of a phone's strip, with its screenshots at 375, 390, 834 and 1440.
import { type Browser, type BrowserContext, type Page, expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { record, shot } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { measureInOneFont } from './text-cut';
import { topbarApps } from './topbar';

/** 320: the narrowest phone the market still supports, where five tabs of the 56px floor still fit. 360: the most common
 *  Android width. */
const PHONES = [
  { label: '320', width: 320, height: 568 },
  { label: '360', width: 360, height: 740 },
  { label: '375', width: 375, height: 667 },
  { label: '390', width: 390, height: 844 },
];

const PAGES = [
  { app: 'customer', path: '/customer/customers', tabs: 4 },
  { app: 'sale', path: '/sale/sales', tabs: 5 },
  { app: 'inventory', path: '/inventory/dashboard', tabs: 5 },
];

const LOCALES = ['es', 'en'] as const;

/** The owner on `a` in `language`: the Hub's language cookie, as the sign-in sets it from the account. In Roboto, the font
 *  the Android phones and tablets draw the Hub in, whatever fonts this machine has. */
async function ownerPage(browser: Browser, language: (typeof LOCALES)[number]): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 375, height: 667 }, locale: language === 'es' ? 'es-ES' : 'en-GB' });
  await measureInOneFont(context);
  const page = await context.newPage();
  await login(page, A, PAGES[0].path);
  await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
  return { context, page };
}

/** Opens `path` and waits until its tabbar is painted and laid out (the peek sizes it on the next frame). */
async function openTabbar(page: Page, path: string, tabs: number): Promise<void> {
  await page.goto(`${A}${path}`);
  await topbarApps(page).waitFor({ state: 'visible' });
  await expect(shown(page).locator('ion-footer.section-tabbar ion-segment-button')).toHaveCount(tabs);
  await page.waitForTimeout(600);
}

/** What the visible page's tabbar looks like: the strip, every tab and its label, in viewport pixels. */
async function tabbarGeometry(page: Page) {
  return page.evaluate(() => {
    const view = document.querySelector('ion-router-outlet > .ion-page:not(.ion-page-hidden)') as HTMLElement;
    const segment = view.querySelector('ion-footer.section-tabbar ion-segment') as HTMLElement;
    const round = (n: number) => Math.round(n * 10) / 10;
    const tabs = Array.from(segment.querySelectorAll<HTMLElement>('ion-segment-button')).map((tab) => {
      const label = tab.querySelector('ion-label') as HTMLElement;
      const tabBox = tab.getBoundingClientRect();
      const labelBox = label.getBoundingClientRect();
      const style = getComputedStyle(label);
      return {
        text: label.textContent?.trim() ?? '',
        tabLeft: round(tabBox.left),
        tabRight: round(tabBox.right),
        labelLeft: round(labelBox.left),
        labelRight: round(labelBox.right),
        labelTop: round(labelBox.top),
        labelBottom: round(labelBox.bottom),
        tabTop: round(tabBox.top),
        tabBottom: round(tabBox.bottom),
        scrollWidth: label.scrollWidth,
        clientWidth: label.clientWidth,
        scrollHeight: label.scrollHeight,
        clientHeight: label.clientHeight,
        lines: Math.round(labelBox.height / (parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.1)),
        textOverflow: style.textOverflow,
      };
    });
    return {
      windowWidth: window.innerWidth,
      stripScrollWidth: segment.scrollWidth,
      stripClientWidth: segment.clientWidth,
      overflow: segment.dataset.overflow ?? null,
      tabMin: segment.style.getPropertyValue('--ep-tabbar-min'),
      tabs,
    };
  });
}

type TabbarGeometry = Awaited<ReturnType<typeof tabbarGeometry>>;

/** Every tab on screen, the strip hiding nothing, every label whole inside its tab, in two lines at most. */
function expectAllTabsWhole(g: TabbarGeometry, where: string): void {
  const detail = `${where}: ${JSON.stringify(g)}`;
  expect(g.stripScrollWidth, `the strip hides no tab behind a sideways scroll — ${detail}`).toBeLessThanOrEqual(g.stripClientWidth + 1);
  expect(g.overflow, `no edge fade: nothing is hidden — ${detail}`).toBe('none');
  for (const tab of g.tabs) {
    const at = `«${tab.text}» ${detail}`;
    expect(tab.tabLeft, `the tab starts on screen — ${at}`).toBeGreaterThanOrEqual(0);
    expect(tab.tabRight, `the tab ends on screen — ${at}`).toBeLessThanOrEqual(g.windowWidth);
    // `scroll*` and `client*` are integers rounded apart: a 14.3px label reads 15 and 14. Hence the 1px.
    expect(tab.scrollWidth, `the label is not cut sideways — ${at}`).toBeLessThanOrEqual(tab.clientWidth + 1);
    expect(tab.scrollHeight, `the label is not cut below — ${at}`).toBeLessThanOrEqual(tab.clientHeight + 1);
    expect(tab.labelLeft, `the label starts inside its tab — ${at}`).toBeGreaterThanOrEqual(tab.tabLeft - 0.5);
    expect(tab.labelRight, `the label ends inside its tab — ${at}`).toBeLessThanOrEqual(tab.tabRight + 0.5);
    expect(tab.labelBottom, `the label ends above the tab's bottom — ${at}`).toBeLessThanOrEqual(tab.tabBottom + 0.5);
    expect(tab.lines, `the label takes two lines at most — ${at}`).toBeLessThanOrEqual(2);
    expect(tab.textOverflow, `no «…» — ${at}`).not.toBe('ellipsis');
  }
  // Each tab is its own column, side by side with no gap, as in a bottom navigation bar: none spills into the next
  // (Ionic's segment button keeps `min-width: 70px`, wider than a fifth of a phone's strip).
  for (const [i, tab] of g.tabs.slice(0, -1).entries()) {
    expect(g.tabs[i + 1].tabLeft - tab.tabRight, `«${tab.text}» does not spill into the next tab — ${detail}`).toBeGreaterThanOrEqual(-0.5);
  }
  const last = g.tabs[g.tabs.length - 1];
  expect(last.tabRight, `the last tab is inside the screen — ${detail}`).toBeLessThanOrEqual(g.windowWidth);
}

for (const language of LOCALES) {
  test(`ui:shell — every tab of a 4- and a 5-tab tabbar is whole on a phone (320, 360, 375, 390) in «${language}»`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await ownerPage(browser, language);
    const measured: Record<string, TabbarGeometry> = {};
    try {
      for (const phone of PHONES) {
        await page.setViewportSize({ width: phone.width, height: phone.height });
        for (const { app, path, tabs } of PAGES) {
          await openTabbar(page, path, tabs);
          const g = await tabbarGeometry(page);
          const key = `${language}-${app}-${phone.label}`;
          measured[key] = g;
          await page.screenshot({ path: shot(`FIX-UI-TABBAR-375-${key}`) });
          expectAllTabsWhole(g, key);
        }
      }
    } finally {
      record(`FIX-UI-TABBAR-375-${language}`, measured);
      await context.close();
    }
  });
}

// The strip of Staff's six tabs slides at 320 with wider tabs so the next one peeks; at 375 they fit, yet the strip kept
// the width it had given them and went on sliding with a tab cut by its edge.
test('ui:shell — a tabbar that slid on a narrow phone shows every tab whole once the screen widens enough for them', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await ownerPage(browser, 'es');
  const turnedOn: string[] = [];
  try {
    await turnOnMissing(context, A, ['staff'], turnedOn);
    // Without the strip's hint on entry: its slide would derive the edge fade again while the screen widens.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 568 });
    await openTabbar(page, '/staff/members', 6);
    const narrow = await tabbarGeometry(page);
    expect(narrow.stripScrollWidth, `six tabs slide at 320 — ${JSON.stringify(narrow)}`).toBeGreaterThan(narrow.stripClientWidth + 1);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: shot('FIX-UI-TABBAR-WIDENED-es-staff-375') });
    expectAllTabsWhole(await tabbarGeometry(page), 'es-staff-320-then-375');
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  }
});

/** The screenshots that go beside the old hub's: a phone, a big phone, a tablet and a desktop. */
const EVIDENCE_VIEWPORTS = [
  { label: '375', width: 375, height: 667 },
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];

for (const { app, title, evidence } of [
  { app: 'customer', title: 'Customers', evidence: 'FIX-UI-TABBAR-375' },
  { app: 'sale', title: 'Sales & POS', evidence: 'FIX-SALE-TABBAR-LABEL' },
]) {
  const { path, tabs } = PAGES.find((page) => page.app === app)!;
  test(`ui:shell — ${title} with its tabbar at 375, 390, 834 and 1440, every tab whole (evidence for the old hub)`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await ownerPage(browser, 'es');
    try {
      for (const viewport of EVIDENCE_VIEWPORTS) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await openTabbar(page, path, tabs);
        await page.screenshot({ path: shot(`${evidence}-${viewport.label}`) });
        expectAllTabsWhole(await tabbarGeometry(page), `es-${app}-${viewport.label}`);
      }
    } finally {
      await context.close();
    }
  });
}
