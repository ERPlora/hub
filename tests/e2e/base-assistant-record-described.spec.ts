// flow: BASE-F99 (what the assistant says, checked against what it really did)
// An answer that only says how a record is, in a relative clause («…, que ya está registrado como…», «…, cuyo cliente se
// ha borrado…»), carries no «no action was completed» notice; one that tells a change as done with nothing run still
// does. The provider answers each question with the lines after its `E2E-OFFER` (assistant-provider.ts).
import { expect, type Locator, type Page, test } from '@playwright/test';

import { login, saveSessionForTheSweep } from './login';
import { A } from './stack';
import { answers, ask, openPanelInSpanish, shots } from './assistant-panel';
import { panelSpec } from './provider-helpers';

panelSpec();

const REGISTERED = [
  'Puedo preparar la página con el nombre del negocio, que ya está registrado como Bar Pepe.',
  'Para la ubicación y el horario necesito la dirección del bar y el horario de cada día.',
];
const DELETED = 'La devolución es del ticket T-0040, cuyo cliente se ha borrado, así que sale sin nombre.';
const CLAIMED = 'Listo, ya está registrado como cliente.';
const CLAIMED_NOTICE = 'En esta respuesta no se ha completado ninguna acción. Si más arriba hay un recibo «Hecho», eso sí se hizo.';

const noticesOf = (answer: Locator): Locator => answer.locator('[data-testid^="assistant-notice-"]');

/** Asks with `said` as the answer and returns that answer's row (bubble and notices), found again by its words. */
async function answered(page: Page, question: string, said: string[]): Promise<Locator> {
  await ask(page, `${question} E2E-OFFER ${said.join(' | ')}`);
  const answer = answers(page).filter({ hasText: said[0] }).last();
  for (const line of said) await expect(answer).toContainText(line);
  return answer;
}

test('an answer that only says how a record is carries no notice; a change told as done with nothing run still does', async ({ page }) => {
  await login(page, A, '/');
  await openPanelInSpanish(page);

  const registered = await answered(page, 'Quiero empezar la página web del bar.', REGISTERED);
  const deleted = await answered(page, '¿De quién es la devolución?', [DELETED]);
  const claimed = await answered(page, 'Registra a Ana como cliente.', [CLAIMED]);

  await expect(noticesOf(claimed)).toHaveCount(1);
  await expect(claimed.locator('[data-testid="assistant-notice-claimed_change"]')).toHaveText(CLAIMED_NOTICE);
  await expect(noticesOf(registered)).toHaveCount(0);
  await expect(noticesOf(deleted)).toHaveCount(0);
  await shots(page, 'BASE-F99-described', () => registered.scrollIntoViewIfNeeded());

  // The notices stay with their message: after reloading, still only the claim carries one.
  await page.reload();
  await expect(claimed).toBeVisible();
  await expect(noticesOf(claimed)).toHaveCount(1);
  await expect(noticesOf(registered)).toHaveCount(0);
  await expect(noticesOf(deleted)).toHaveCount(0);
  await saveSessionForTheSweep(page.context());
});
