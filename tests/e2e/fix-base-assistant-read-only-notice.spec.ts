// The panel checks each answer against what ran in its turn (BASE-F99). A turn that only read data may describe what it
// read with a participle («ya está registrado como…», «cuyo cliente se ha borrado»): that is no claim and carries no
// notice. The assistant saying it changed something after only reading still does. The Hub's turn is answered here by
// `page.route` with the frames the Hub streams (a read that ran, then the answer), because the e2e's provider has no
// marker that reads and then answers with a sentence of the spec's choosing; what is checked is the panel's own work.
// flow: BASE-F99
import { expect, type Page, test } from '@playwright/test';

import { ask, lastAnswer, panel, panelAtTheDesk } from './assistant-panel';
import { capture, horizontalOverflow } from './helpers';
import { THREE_SIZES } from './screen';

const TURN = '**/api/assistant/turn';
const DESCRIBES_WHAT_IT_READ =
  'Puedo preparar la página con el nombre del negocio, que ya está registrado como Bar Triana. Para la ubicación y el horario necesito estos datos: la dirección completa y el horario de cada día.';
const SAYS_IT_CHANGED = 'He actualizado el precio de la caña a 2,50 €.';
const claimed = (page: Page) => panel(page).locator('[data-testid="assistant-notice-claimed_change"]');

/** The Hub's turn, answered with a read of the business that ran and then `answer`. */
async function aReadThenSays(page: Page, answer: string): Promise<void> {
  const frames = [
    { type: 'executed', call_id: 'r1', name: 'base.business.get', app: 'base', kind: 'query', outcome: 'ok', code: '' },
    { type: 'text', text: answer },
    { type: 'done', append: [{ role: 'assistant', content: answer }], pending: [], continuation: null },
  ];
  const body = frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
  await page.unroute(TURN);
  await page.route(TURN, (route) => route.fulfill({ status: 200, contentType: 'text/event-stream', body }));
}

test('after a turn that only read data, an answer that describes what it read carries no notice and one that says it changed something does', async ({ page }) => {
  await panelAtTheDesk(page);

  await aReadThenSays(page, DESCRIBES_WHAT_IT_READ);
  await ask(page, 'Quiero empezar la página web del bar: que salga el nombre, dónde estamos y el horario.');
  await expect(lastAnswer(page)).toHaveText(DESCRIBES_WHAT_IT_READ);
  await expect(claimed(page)).toHaveCount(0);

  await aReadThenSays(page, SAYS_IT_CHANGED);
  await ask(page, 'Pon la caña a 2,50 €.');
  await expect(lastAnswer(page)).toHaveText(SAYS_IT_CHANGED);
  await expect(claimed(page)).toHaveCount(1);

  await page.unroute(TURN);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await lastAnswer(page).scrollIntoViewIfNeeded();
    await expect(claimed(page)).toBeVisible();
    expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBe(0);
    await capture(page, `FIX-HUB-BASE-ASSISTANT-READ-ONLY-NOTICE-${size.width}x${size.height}`);
  }
});
