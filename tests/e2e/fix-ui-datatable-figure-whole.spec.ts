// flow: EXPENSE-F10
// Expenses › Expenses in Spanish beside a total of five figures, on a desk, a tablet and a phone.
// - With an expense of 12.345,99 € and, in another row, one still named by its file, a long word: the Total column
//   stays in the table and shows the amount whole, «€» included. A figure is never cut, with or without «…»: before
//   that, a less important column goes under the row or the name gives up room. Four figures fit anyway.
// - Drawn in Roboto as an Android tablet or phone draws it, with expenses from «Suministros Barrido», from
//   «Distribuciones Hosteleras» and one of 12.345,67 €: on the phone the total stays beside the supplier, as the app's
//   description asks, and a word of a supplier that does not fit beside it breaks at a syllable, with a hyphen
//   («Distribucio- / nes»), never at any letter («Distribucion / es»); on a tablet and a desk every word reads whole.
// What it creates is deleted.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { expensesSearched, forgetExpenses, insertExpense } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { horizontalOverflow, testid } from './page-on-view';
import { stamp } from './sale-helpers';
import { settled } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;
const RUN = stamp();
const SUPPLIER = `Cifras ${RUN}`;
/** An expense with no supplier yet is named by its file: `e2e-<key>.pdf`, one long word. */
const FILE_KEY = `${RUN}_factura_electricidad_octubre`;
/** «12.345,99 €» as Intl paints it in Spanish, a no-break space before «€». */
const AMOUNT = /^12\.345,99\s€$/;
const NAMES = stamp();
const NAME_KEYS = [`${NAMES}-1`, `${NAMES}-2`, `${NAMES}-3`];
const LIST = '[data-testid="expense-list"] .data-table';
/** Where each word of the suppliers may break, as the count of letters before the hyphen: its syllables. */
const SYLLABLES: Record<string, number[]> = {
  Suministros: [2, 4, 7],
  Barrido: [2, 5],
  Distribuciones: [3, 6, 8, 11],
  Hosteleras: [3, 5, 7],
  Luz: [],
};

appsOnForTheFile(['expense']);
test.beforeAll(() => {
  insertExpense(RUN, `F-${RUN}`, { supplier: SUPPLIER, total: 1234599 });
  insertExpense(FILE_KEY, `G-${RUN}`, { supplier: '' });
  insertExpense(NAME_KEYS[0], `F-${NAMES}-1`, { supplier: 'Suministros Barrido' });
  insertExpense(NAME_KEYS[1], `F-${NAMES}-2`, { supplier: 'Distribuciones Hosteleras' });
  insertExpense(NAME_KEYS[2], `F-${NAMES}-3`, { supplier: 'Luz', total: 1234567 });
});
test.afterAll(() => forgetExpenses([RUN, FILE_KEY, ...NAME_KEYS]));

test('EXPENSE-F10 — an expense of 12.345,99 € shows its total whole in the list, at every size', async ({ browser }) => {
  const { context, page } = await expensesSearched(browser, SIZES[0], RUN);
  try {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await expect(testid(page, 'expense-table-row')).toHaveCount(2);
      const row = testid(page, 'expense-table-row').filter({ hasText: SUPPLIER });
      // The total is the list's most important column: it stays in the table, also on the phone.
      const total = row.locator('[data-column="total"]').getByTestId('expense-total');
      await expect(total).toHaveText(AMOUNT);
      // The text as painted, not its element: a flex item may be narrower than its text, which then runs out of it.
      const cut = await total.evaluate((el) => {
        const holder = el.closest('td') ?? el;
        const style = getComputedStyle(holder);
        const box = holder.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = range.getBoundingClientRect();
        const over = Math.max(text.right - (box.right - parseFloat(style.paddingRight)), box.left + parseFloat(style.paddingLeft) - text.left);
        return Math.max(0, Math.round(over * 10) / 10);
      });
      expect(cut, `the total runs ${cut}px out of its cell at ${size.width}`).toBeLessThanOrEqual(0.5);
      expect(await horizontalOverflow(page), `nothing runs past the right edge at ${size.width}`).toBe(0);
      await capture(page, `FIGURE-WHOLE-expenses-${size.width}`);
    }
  } finally {
    await context.close();
  }
});

interface Broken {
  word: string;
  /** How many letters stand on each line but the last. */
  at: number[];
  /** Whether each of those lines ends at a syllable the table marked (a soft hyphen), where the browser draws a hyphen. */
  hyphenated: boolean;
}

/** Each word of a supplier painted over more than one line, and where its lines start. Runs in the page, so it keeps
 *  everything it uses inside. */
function brokenWords(page: Page): Promise<Broken[]> {
  return page.locator(LIST).evaluate((list) =>
    [...list.querySelectorAll<HTMLElement>('.data-table__identity-title')].flatMap((title) => {
      const text = title.firstChild as Text;
      return [...text.data.matchAll(/\S+/g)].flatMap((word) => {
        const letters = [...word[0]].flatMap((letter, i) => {
          if (letter === '\u00ad') return [];
          const range = document.createRange();
          range.setStart(text, word.index + i);
          range.setEnd(text, word.index + i + 1);
          // The letter after a break also reports the box of the hyphen, at the end of the line above: its own is the last.
          return [{ letter, top: Math.round([...range.getClientRects()].at(-1)!.top), marked: word[0][i - 1] === '\u00ad' }];
        });
        const at = letters.flatMap(({ top }, i) => (i > 0 && top !== letters[i - 1].top ? [i] : []));
        return at.length ? [{ word: letters.map(({ letter }) => letter).join(''), at, hyphenated: at.every((i) => letters[i].marked) }] : [];
      });
    }),
  );
}

/** On the phone the long word does not fit beside the total, and each word that breaks does so at one of its syllables,
 *  with a hyphen, whatever the browser. */
function expectSyllableBreaks(broken: Broken[]): void {
  expect(broken.map((word) => word.word), 'on the phone the long word does not fit beside the total').toContain('Distribuciones');
  for (const word of broken) {
    expect(word.hyphenated, `«${word.word}» breaks with a hyphen`).toBe(true);
    expect(SYLLABLES[word.word], `«${word.word}» breaks after ${word.at.join(', ')} letters`).toEqual(expect.arrayContaining(word.at));
  }
}

test('EXPENSE-F10 — on the phone a supplier breaks only at a syllable beside its total; elsewhere it reads whole', async ({ browser }) => {
  const { context, page } = await expensesSearched(browser, SIZES[0], NAMES);
  try {
    expect(await inRoboto(page), 'Roboto loaded').toBe(true);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      const rows = testid(page, 'expense-table-row');
      await expect(rows).toHaveCount(3);
      // The phone keeps the supplier and the total in view, also beside a total of five figures.
      await expect(rows.filter({ hasText: 'Luz' }).locator('[data-column="total"]').getByTestId('expense-total')).toHaveText(/^12\.345,67\s€$/);
      if (size.width > 375) expect(await brokenWords(page), `every word whole at ${size.width}`).toEqual([]);
      else {
        // The patterns of the language arrive once a word does not fit: until then it breaks at any letter.
        await expect.poll(() => page.locator(LIST).evaluate((list) => list.textContent.includes('\u00ad')), 'the syllables of a name are marked').toBe(true);
        await settled(page);
        expectSyllableBreaks(await brokenWords(page));
      }
      expect(await cutTexts(page, '', LIST), `the list at ${size.width}`).toEqual([]);
      expect(await horizontalOverflow(page), `nothing runs past the right edge at ${size.width}`).toBe(0);
      await capture(page, `NAME-HYPHENS-expenses-${size.width}`);
    }
  } finally {
    await context.close();
  }
});
