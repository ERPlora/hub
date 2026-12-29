// flow: BASE-F99 (what the assistant says, checked against what it really did)
// Asked what it has done in the conversation, the assistant tells a change an earlier answer made: the notice under it
// is true beside that change's «Hecho» receipt, which stays further up, and is read whole at the three sizes.
import { expect, test } from '@playwright/test';

import { answers, ask, askForACard, decide, lastAnswer, openPanelInSpanish, panel, receipts } from './assistant-panel';
import { DONE } from './assistant-provider';
import { login } from './login';
import { panelSpec } from './provider-helpers';
import { EVIDENCE_SIZES } from './screen';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';

panelSpec();

const NOTICE = 'En esta respuesta no se ha completado ninguna acción. Si más arriba hay un recibo «Hecho», eso sí se hizo.';

test('asked what it has done, the notice under the answer is true beside the receipt of what was done before', async ({ page }) => {
  await login(page, A, '/');
  await openPanelInSpanish(page);
  const name = `Mesa contada ${Date.now().toString(36)}`;
  await askForACard(page, `E2E-CREATE ${name}`);
  await decide(page, 'submit');
  await expect(lastAnswer(page)).toHaveText(DONE.es);
  await expect(receipts(page)).toHaveText(['Hecho: Crear en Demo']);

  await ask(page, `¿Qué has creado en esta conversación? E2E-OFFER En esta conversación solo he creado una cosa: ${name}.`);
  await expect(answers(page)).toHaveCount(2);
  await expect(answers(page).last()).toContainText(name);
  const notice = panel(page).locator('[data-testid^="assistant-notice-"]');
  await expect(notice).toHaveText([NOTICE]);
  await expect(answers(page).last().locator('[data-testid="assistant-notice-claimed_change"]')).toBeVisible();

  await capturedAtSizes(page, 'assistant-told-again', EVIDENCE_SIZES, async () => {
    await notice.scrollIntoViewIfNeeded();
    // Nothing of the sentence is cut: neither its own box nor the conversation scrolls sideways.
    expect(await notice.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    const thread = panel(page).locator('[data-testid="assistant-thread"]');
    expect(await thread.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
});
