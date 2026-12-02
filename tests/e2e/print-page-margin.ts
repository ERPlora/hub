// The margin of the page the browser prints on: the last `@page` rule with no name among the page's stylesheets.
import type { Page } from '@playwright/test';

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
