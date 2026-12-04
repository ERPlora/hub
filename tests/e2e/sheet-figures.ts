// The figures of a sheet's table (a quote's or a manual invoice's) that a person cannot read whole.
import type { Locator } from '@playwright/test';

/** The figures of the table's rows on `paper` that do not fit their cell, as `text (needs > has)`: the width of the text
 *  against its cell's box without borders and padding (an input's clientWidth is not its box in Chrome). Hidden cells
 *  are left out. */
export function cutFigures(paper: Locator): Promise<string[]> {
  return paper.locator('.sheet-row__qty, .sheet-row__price, .sheet-row__rate, .sheet-row__amount').evaluateAll((cells) => {
    const ruler = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
    const px = (style: CSSStyleDeclaration, ...sides: string[]) => sides.reduce((sum, side) => sum + parseFloat(style.getPropertyValue(side)), 0);
    return cells.flatMap((cell) => {
      const text = cell instanceof HTMLInputElement ? cell.value : (cell.textContent ?? '').trim();
      const width = cell.getBoundingClientRect().width;
      if (!text || !width) return [];
      const style = getComputedStyle(cell);
      ruler.font = style.font;
      const needs = ruler.measureText(text).width;
      const has = width - px(style, 'border-left-width', 'border-right-width', 'padding-left', 'padding-right');
      return needs > has + 0.5 ? [`${text} (${needs.toFixed(1)} > ${has.toFixed(1)})`] : [];
    });
  });
}
