// The first column of a DataTable names its row whole: never cut with «…»; where it does not fit, it wraps between
// words, at a space or after a hyphen, as the table measures them.
import { expect, type Locator } from '@playwright/test';

/** What of `cell` is painted cut: the texts that end in «…» and the words split inside across two lines. Runs in the
 *  page, so it keeps everything it uses inside. */
function cutsIn(cell: Element): { ellipsis: string[]; split: string[] } {
  const ellipsis = [...cell.querySelectorAll<HTMLElement>('*')]
    .filter((box) => !box.childElementCount && box.textContent?.trim() && box.scrollWidth > box.clientWidth + 1)
    .map((box) => box.textContent!.trim());
  const split: string[] = [];
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    for (const word of node.data.matchAll(/[^\s-]+-?/g)) {
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) split.push(word[0]);
    }
  }
  return { ellipsis, split };
}

/** `cell`, the first column of a row, shows its whole name: nothing ends in «…» and no word breaks inside. */
export async function expectNameWhole(cell: Locator, where: string): Promise<void> {
  await expect.poll(() => cell.evaluate(cutsIn), where).toEqual({ ellipsis: [], split: [] });
}
