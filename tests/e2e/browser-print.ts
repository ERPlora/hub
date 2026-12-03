// The browser's print dialog in a spec: stubbed, so each paper the hub hands it is counted instead of opening it; and
// the margin of the page the browser prints on.
import type { Page } from '@playwright/test';

type Counted = { __printed?: number; print: () => void };

/** From now on, `window.print` counts its calls instead of opening the dialog (read them with `browserPrints`). */
export async function stubBrowserPrint(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Counted;
    w.__printed = 0;
    w.print = () => {
      w.__printed = (w.__printed ?? 0) + 1;
    };
  });
}

/** How many papers the page handed the browser since `stubBrowserPrint`. */
export const browserPrints = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as Counted).__printed ?? 0);

/** The margin of the page the browser prints on: the last `@page` rule with no name among the page's stylesheets. */
export async function printedPageMargin(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const flat = (rules: CSSRuleList): CSSRule[] =>
      [...rules].flatMap((rule) => (rule instanceof CSSGroupingRule && !(rule instanceof CSSPageRule) ? flat(rule.cssRules) : [rule]));
    const rules = [...document.styleSheets].flatMap((sheet) => {
      try {
        return flat(sheet.cssRules);
      } catch {
        // A stylesheet of another origin cannot be read; the hub serves its own.
        return [];
      }
    });
    const pages = rules.filter((rule): rule is CSSPageRule => rule instanceof CSSPageRule && rule.selectorText === '');
    return pages.at(-1)?.style.margin ?? null;
  });
}
