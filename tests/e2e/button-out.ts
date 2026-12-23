// The buttons that leave the row they are laid in: past its edge a button is over something else, or off the screen where
// nobody can press it. `cutTexts` (text-cut.ts) adds them to the texts it finds.
import type { Frame, Page } from '@playwright/test';

/** The names of the buttons of the page, or inside the first element that matches `within`, that run past the edge of
 *  their row by more than 2 px. A row that scrolls sideways reaches them, and one placed by hand (a ✕ over a corner) or
 *  pulled out by a negative margin is where its page wants it. */
export async function buttonsOut(page: Page | Frame, within = ''): Promise<{ box: string; text: string }[]> {
  return page.evaluate((selector) => {
    const root = selector ? document.querySelector(selector) : document.body;
    if (!root) throw new Error(`buttonsOut: nothing on the page matches ${selector}`);
    const rowOf = (button: Element): Element | null => {
      let row = button.parentElement;
      while (row && getComputedStyle(row).display === 'contents') row = row.parentElement;
      return row;
    };
    const scrolls = (from: Element): boolean => {
      for (let at: Element | null = from; at; at = at.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(at).overflowX) && at.scrollWidth > at.clientWidth) return true;
      }
      return false;
    };
    const isOut = (button: Element): boolean => {
      const style = getComputedStyle(button);
      const row = rowOf(button);
      if (!row || /absolute|fixed/.test(style.position) || !button.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      const [own, its] = [button.getBoundingClientRect(), row.getBoundingClientRect()];
      const right = own.right + Math.min(0, parseFloat(style.marginRight)) - its.right;
      const left = its.left - own.left + Math.min(0, parseFloat(style.marginLeft));
      return own.width > 0 && Math.max(left, right) > 2 && !scrolls(row);
    };
    const pathOf = (button: Element): string => {
      const testid = button.getAttribute('data-testid');
      return button.localName + (testid ? `[data-testid=${testid}]` : '');
    };
    const nameOf = (button: Element): string => (button.getAttribute('aria-label') ?? button.textContent ?? '').trim();
    return [...root.querySelectorAll('button, ion-button')].filter(isOut).map((button) => ({ box: pathOf(button), text: nameOf(button) }));
  }, within);
}
