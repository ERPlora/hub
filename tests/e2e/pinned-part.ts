// A part pinned inside a box that scrolls (a sheet's foot, a notice on top of a list), touched while the box scrolls.
import type { Locator } from '@playwright/test';

export interface PinnedPart {
  /** How far the box scrolls. */
  scrolled: number;
  /** What was touched on the pinned part and is not the part: the nearest `data-testid`, each once. */
  over: string[];
}

/** Scrolls `scroller` from top to bottom and, at each stop, touches `pinned` (a selector inside it) at both ends and in
 *  the middle, all the way down. It leaves the box scrolled back to the top. */
export function touchedOverPinned(scroller: Locator, pinned: string): Promise<PinnedPart> {
  return scroller.evaluate((box, selector) => {
    const STEP = 6;
    const EDGE = 20;
    const part = box.querySelector(selector);
    if (!part) throw new Error(`nothing matches ${selector} in the box`);
    const touched = (): string[] => {
      const { left, right, top, bottom } = part.getBoundingClientRect();
      const found: string[] = [];
      for (let y = top + 2; y < bottom; y += STEP) {
        for (const x of [left + EDGE, (left + right) / 2, right - EDGE]) {
          const hit = document.elementFromPoint(x, y);
          if (!hit || !part.contains(hit)) found.push(hit?.closest('[data-testid]')?.getAttribute('data-testid') ?? 'nothing');
        }
      }
      return found;
    };
    const over = new Set<string>();
    const end = box.scrollHeight - box.clientHeight;
    for (let at = 0; at < end + STEP; at += STEP) {
      box.scrollTop = Math.min(at, end);
      touched().forEach((name) => over.add(name));
    }
    box.scrollTop = 0;
    return { scrolled: end, over: [...over] };
  }, pinned);
}
