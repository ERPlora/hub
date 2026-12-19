// A page the website wears takes the screen under its bar (`ws-screen`, site.css), sharing the page's height with the
// bar: on a phone the bar's menu, opened by Bootstrap's collapse, would squeeze it into a strip. While the menu is open
// the screen keeps the height it had and the page scrolls to the rest; once it has closed, the screen follows the page
// again.
import { describe, expect, it } from 'vitest';

import { holdScreenUnderMenu } from './screen';

function page(screen = true): { doc: Document; main: HTMLElement; menu: HTMLElement } {
  const doc = document.implementation.createHTMLDocument('site');
  doc.body.innerHTML = `<header><nav><div class="collapse navbar-collapse" id="ws-nav"></div></nav></header>
    <main class="${screen ? 'ws-screen' : ''}" data-ep-page></main>`;
  const main = doc.querySelector('main') as HTMLElement;
  main.getBoundingClientRect = () => ({ height: 640.5 }) as DOMRect;
  return { doc, main, menu: doc.getElementById('ws-nav') as HTMLElement };
}

/** Bootstrap's own events of a collapse: they bubble from the menu. */
const collapse = (menu: HTMLElement, name: string) => menu.dispatchEvent(new Event(`${name}.bs.collapse`, { bubbles: true }));

describe('holdScreenUnderMenu', () => {
  it('as the menu starts to open, the screen keeps the height it has', () => {
    const { doc, main, menu } = page();
    holdScreenUnderMenu(doc);
    expect(main.style.minBlockSize).toBe('');
    collapse(menu, 'show');
    expect(main.style.minBlockSize).toBe('640.5px');
  });

  it('once the menu has closed, the screen follows the page again', () => {
    const { doc, main, menu } = page();
    holdScreenUnderMenu(doc);
    collapse(menu, 'show');
    collapse(menu, 'hide');
    expect(main.style.minBlockSize, 'still closing').toBe('640.5px');
    collapse(menu, 'hidden');
    expect(main.style.minBlockSize).toBe('');
  });

  it('a page without a screen under the bar (the chat page alone, or in the website’s window) is left as it is', () => {
    const { doc, main, menu } = page(false);
    holdScreenUnderMenu(doc);
    collapse(menu, 'show');
    expect(main.style.minBlockSize).toBe('');
  });
});
