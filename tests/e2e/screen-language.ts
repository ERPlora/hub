// What a person reads on a screen and whether it is all in the screen's language: the master QA's check (BASE-F107),
// against the hub's own catalogues (translations.ts), for any spec that walks a screen in Spanish.
import { expect, type Locator, type Page } from '@playwright/test';

import { HUB_DIR } from './paths';
import { type Language, loadCatalog, rawKeys, wrongLanguage } from './translations';

/** The whole page, or only the part of it given (a screen without the side menu). */
const rootOf = (where: Page | Locator): Locator => ('goto' in where ? where.locator('body') : where);

/**
 * Every text a person reads on the page, or on the part of it given: the visible text, in shadow roots too, and the
 * names a control shows. Not what the page writes as code (`<code>`, `<kbd>`, `<samp>`, `<pre>`): an identifier, such
 * as an event's name in System › Logs (BASE-F42), is the same in every language. A select is also heard by its name:
 * Ionic names with it the button it draws inside, out of sight, followed by the chosen option («Order, Last touched»).
 */
export function visibleTexts(where: Page | Locator): Promise<string[]> {
  return rootOf(where).evaluate((root) => {
    const texts: string[] = [];
    const shows = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const code = (el: Element) => el.closest('code, kbd, samp, pre') !== null;
    // What Ionic names its inner button with, less the chosen option it adds after a comma, which is read on view.
    const selectName = (select: Element): string => {
      const heard = select.shadowRoot?.querySelector('button')?.getAttribute('aria-label') ?? '';
      const chosen = select.shadowRoot?.querySelector('.select-text')?.textContent?.trim();
      return chosen && heard.endsWith(`, ${chosen}`) ? heard.slice(0, -chosen.length - 2) : heard;
    };
    const visit = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
        if (node.nodeType === Node.TEXT_NODE) {
          const parent = node.parentElement;
          if (parent && node.textContent?.trim() && shows(parent) && !code(parent)) texts.push(node.textContent);
        } else if (node instanceof Element) {
          if (node.shadowRoot) visit(node.shadowRoot);
          if (!shows(node)) continue;
          if (node.localName === 'ion-select') texts.push(selectName(node));
          for (const name of ['aria-label', 'placeholder', 'title', 'alt']) {
            const value = node.getAttribute(name);
            if (value?.trim()) texts.push(value);
          }
        }
      }
    };
    visit(root);
    return texts;
  });
}

/** The hub's catalogues, read once. */
let catalog: ReturnType<typeof loadCatalog> | undefined;

/** Every text of the screen, or of the part of it given, in `language`: none that only the other language writes, and
 *  no message key. */
export async function expectOneLanguage(page: Page | Locator, language: Language, where: string): Promise<void> {
  catalog ??= loadCatalog(HUB_DIR);
  const texts = await visibleTexts(page);
  expect(wrongLanguage(texts, language, catalog), `${where}: texts in the other language`).toEqual([]);
  expect(rawKeys(texts), `${where}: message keys on view`).toEqual([]);
}
