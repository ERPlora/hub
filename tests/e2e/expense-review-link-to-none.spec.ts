// EXPENSE-F04 when it fails: a link to an expense that no longer exists, also one copied wrong whose id is not one, says
// in the person's language that the expense no longer exists, and offers no «Retry» that could not bring it back.
import { expect, test } from '@playwright/test';

import { appsOnForTheFile } from './local-owner-apps';
import { whileSignedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';

appsOnForTheFile(['invoice', 'expense']);

const LINKS = [
  ['copied wrong', '/expense/expenses/no-es-un-gasto'],
  ['to an expense that no longer exists', '/expense/expenses/01900000-0000-7000-8000-000000000000'],
] as const;

for (const size of FLEET_SIZES) {
  for (const [what, link] of LINKS) {
    test(`At ${size.width}, EXPENSE-F04: a link ${what} says, in Spanish, that the expense no longer exists, with no retry`, async ({ browser }) => {
      // flow: EXPENSE-F04
      await whileSignedInSpanish(browser, size, link, async (page) => {
        await expect(shown(page).getByText('Este gasto ya no existe.')).toBeVisible();
        await expect(shown(page).getByText('Invalid parameters.')).toHaveCount(0);
        await expect(shown(page).getByRole('button', { name: 'Reintentar' })).toHaveCount(0);
      });
    });
  }
}
