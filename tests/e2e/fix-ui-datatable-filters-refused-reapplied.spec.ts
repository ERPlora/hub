// flow: INVOICE-F16
// In the filters panel of a list, an amount that cannot be read («xyz») turns the funnel red, is said under its box and
// does not narrow the list. Touching the box hides that message while it is corrected. Left as unreadable as before (its
// last letter deleted and typed again) and applied once more, the funnel went back to its normal colour and the box
// said nothing, while the list was still not narrowed by it: the person believed the list was filtered by its total.
// The message now behaves as a form field's: gone while it is corrected, back with the red funnel at each «Aplicar»
// that leaves the same value applied, and when the panel is closed without applying. On the QA's tablet held sideways
// (the app's window, 1280x761), in Invoicing › Invoices.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { untilStill } from './still';

const KEY = 'FIX-UI-DATATABLE-FILTERS-REFUSED-REAPPLIED';
const TABLET_SIDEWAYS = { width: 1280, height: 761 };
const TABLE = 'invoice-list';
/** «Total: hasta», the end the QA typed in. */
const END = 'total_amount_to';
const NOT_AN_AMOUNT = 'Esto no es un importe. Escribe una cifra, por ejemplo 12,50.';
const FUNNEL_REFUSED = 'Filtros (revisa los marcados)';

appsOnForTheFile(['invoice']);

const hook = (page: Page, suffix: string): Locator => shown(page).locator(`[data-testid=${TABLE}-${suffix}]`);
const field = (page: Page): Locator => hook(page, `filter-${END}`);
const box = (page: Page): Locator => field(page).locator('input');

async function openPanel(page: Page): Promise<void> {
  if (!(await hook(page, 'filters-panel').isVisible())) await hook(page, 'filters-toggle').click();
  await expect(hook(page, 'filters-panel')).toBeVisible();
  await untilStill(page);
}

async function closingPanel(page: Page, button: 'apply' | 'close'): Promise<void> {
  await hook(page, `filters-${button}`).click();
  await expect(hook(page, 'filters-panel'), `«${button}» closes the panel`).toBeHidden();
}

/** The funnel red and named «revisa los marcados»; the panel opened again says why under «Total: hasta». */
async function expectRefused(page: Page, when: string): Promise<void> {
  await expect(hook(page, 'filters-toggle'), `${when}: the funnel`).toHaveAttribute('data-invalid', 'true');
  await expect(hook(page, 'filters-toggle'), `${when}: the funnel's name`).toHaveAttribute('aria-label', FUNNEL_REFUSED);
  await openPanel(page);
  await expect(box(page), `${when}: the value applied`).toHaveValue('xyz');
  await expect(field(page).getByText(NOT_AN_AMOUNT), `${when}: the message under the box`).toBeVisible();
}

/** The last letter of the box deleted (its message goes) and typed again: as unreadable as before. */
async function touchAndLeaveAsItWas(page: Page): Promise<void> {
  await box(page).click();
  await box(page).press('End');
  await box(page).press('Backspace');
  await expect(field(page).getByText(NOT_AN_AMOUNT), 'gone while it is corrected').toHaveCount(0);
  await box(page).pressSequentially('z');
  await expect(box(page)).toHaveValue('xyz');
}

test('an unreadable total applied again after touching it turns the funnel red and is said under its box again', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, TABLET_SIDEWAYS, '/invoice/invoices');
  try {
    await saveSessionForTheSweep(context);
    await expect(hook(page, 'filters-toggle')).toBeVisible();

    await test.step('the first «Aplicar» of «xyz»', async () => {
      await openPanel(page);
      await box(page).fill('xyz');
      await closingPanel(page, 'apply');
      await expectRefused(page, 'the first «Aplicar»');
      await capture(page, `${KEY}-first-apply`);
    });

    await test.step('the same «xyz», touched and applied again', async () => {
      await touchAndLeaveAsItWas(page);
      await closingPanel(page, 'apply');
      await expectRefused(page, 'the second «Aplicar»');
      await capture(page, `${KEY}-second-apply`);
    });

    await test.step('touched and the panel closed without applying', async () => {
      await touchAndLeaveAsItWas(page);
      await box(page).press('Backspace');
      await closingPanel(page, 'close');
      await expectRefused(page, 'closed without applying');
    });

    await test.step('a total it can read, applied, filters and says nothing', async () => {
      await box(page).fill('12,50');
      await closingPanel(page, 'apply');
      await expect(hook(page, 'filters-toggle')).not.toHaveAttribute('data-invalid', 'true');
      await expect(hook(page, 'filters-count')).toHaveText('1');
      await openPanel(page);
      await expect(field(page).getByText(NOT_AN_AMOUNT)).toHaveCount(0);
      await closingPanel(page, 'close');
    });
  } finally {
    await context.close();
  }
});
