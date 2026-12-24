// The sheet of a quote and of a manual invoice with a description, a section, a note, a free block and a footnote too
// long for one line: each box grows with its text and shows it whole, as the PDF prints it, at the three sizes; nothing
// is left under the box's edge, and no row's «⋮» lies over its box.
// flow: INVOICE-F36, INVOICE-F28, INVOICE-F38
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { pickInMenu } from './invoice-helpers';
import { untilStill } from './still';

const SHEETS = [
  { name: 'quote', address: '/invoice/quotes/new', paper: 'quote-sheet-paper' },
  { name: 'invoice', address: '/invoice/invoices/new', paper: 'invoice-sheet-paper' },
] as const;

const LONG = 'Implantación del nuevo circuito de facturación electrónica, con la formación del equipo de administración y el soporte del primer trimestre';
const FOOTNOTE = 'Mitad por adelantado.\nEl resto, a la entrega.\nValidez del presupuesto: treinta días.\nPrecios sin IVA.';
const SCOPE = '- Alojamiento del servidor\n- Cambios de diseño fuera de lo acordado\n- Formación de personas que se incorporen después';

interface Box {
  testid: string;
  lines: number;
  hidden: number;
}

/** The rows of the paper whose «⋮» lies over their description's box. */
function coveredRows(paper: Locator): Promise<string[]> {
  return paper.locator('.sheet-row').evaluateAll((rows) =>
    rows.flatMap((row) => {
      const box = row.querySelector('textarea')?.getBoundingClientRect();
      const more = row.querySelector('[data-testid$=-more]')?.getBoundingClientRect();
      if (!box || !more) return [];
      const apart = more.left >= box.right || more.right <= box.left || more.top >= box.bottom || more.bottom <= box.top;
      return apart ? [] : [row.getAttribute('data-testid') ?? ''];
    }),
  );
}

/** Every text box of the paper: how many lines it shows and how many pixels of its text stay under its edge. */
function boxes(paper: Locator): Promise<Box[]> {
  return paper.locator('textarea').evaluateAll((areas) =>
    (areas as HTMLTextAreaElement[]).map((area) => {
      const style = getComputedStyle(area);
      const inner = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      return {
        testid: area.dataset.testid ?? '',
        lines: Math.round(inner / parseFloat(style.lineHeight === 'normal' ? style.fontSize : style.lineHeight)),
        hidden: area.scrollHeight - area.clientHeight,
      };
    }),
  );
}

for (const sheet of SHEETS) {
  for (const size of THREE_SIZES) {
    test(`a ${sheet.name}'s long description, section, note, free block and footnote read whole at ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await login(page, A, sheet.address);
      await saveSessionForTheSweep(page.context());
      const paper = shown(page).locator(`[data-testid=${sheet.paper}]`);
      await expect(paper).toBeVisible();

      await paper.locator('.sheet-row--item [data-testid$=-description]').first().fill(LONG);
      for (const kind of ['section', 'note'] as const) {
        await paper.locator(`[data-testid=sheet-add-${kind}]`).click();
        await paper.locator(`.sheet-row--${kind} [data-testid$=-description]`).last().fill(LONG);
      }
      await pickInMenu(page, paper.locator('[data-testid=sheet-insert-after-start]'), 'sheet-insert-after-start-menu', 'footnote');
      await paper.locator('[data-testid=sheet-footnote]').fill(FOOTNOTE);
      await pickInMenu(page, paper.locator('[data-testid=sheet-insert-after-start]'), 'sheet-insert-after-start-menu', 'text');
      await paper.locator('[data-testid^=sheet-block-][data-testid$=-body]').last().fill(SCOPE);
      await untilStill(page, `the ${sheet.name} at ${size.width}x${size.height}`);

      const written = (await boxes(paper)).filter((box) => /-(description|body)$|^sheet-footnote$/.test(box.testid));
      expect(written).toHaveLength(5);
      for (const box of written) {
        expect(box.hidden, `${box.testid}: text under the edge`).toBeLessThanOrEqual(1);
        expect(box.lines, `${box.testid}: lines shown`).toBeGreaterThanOrEqual(2);
      }
      expect(await coveredRows(paper)).toEqual([]);
      await paper.locator('[data-testid=sheet-footnote]').scrollIntoViewIfNeeded();
      await capture(page, `invoice-sheet-long-text-${sheet.name}-${size.width}x${size.height}`);
    });
  }
}
