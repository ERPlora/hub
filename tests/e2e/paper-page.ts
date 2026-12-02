// The page a printed paper lays out on in the browser: the name its stylesheet gives it and that page's margin.
import type { Locator } from '@playwright/test';

export interface PaperPage {
  /** The paper's `page`: `auto` when it names none. */
  name: string;
  /** The margin of `@page <name>`; `null` when no stylesheet of the page has one. */
  margin: string | null;
}

export async function paperPage(paper: Locator): Promise<PaperPage> {
  return paper.evaluate((el) => {
    const name = getComputedStyle(el).getPropertyValue('page');
    const rules = [...document.styleSheets].flatMap((sheet) => {
      try {
        return [...sheet.cssRules];
      } catch {
        // A stylesheet of another origin cannot be read; the hub serves its own.
        return [];
      }
    });
    const page = rules.find((rule): rule is CSSPageRule => rule instanceof CSSPageRule && rule.selectorText === name);
    return { name, margin: page ? page.style.margin : null };
  });
}
