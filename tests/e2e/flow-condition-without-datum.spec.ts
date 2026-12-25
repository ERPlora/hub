// flow: FLOW-F10 FLOW-F11 FLOW-F25
// A condition with its value typed and no «Dato» chosen was dropped on «Guardar», which said «Guardada.»: the step ran
// always, and «Solo cuando…» started with every event. None of the three places saves it now: each marks the row, with
// what was typed. Then «Solo si…» unticked is really gone from the step, on screen and once saved. At the three sizes.
import { expect, type Locator, test } from '@playwright/test';

import { choose, deleteFlowsNamed, idFromUrl, newAutomationIn, withAppsOn } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const CHOOSE = 'Elige el «Dato» de esta condición.';

/** Adds to the condition `rows` a comparison with 200 and no datum. */
async function halfARow(editor: Locator, rows: string): Promise<void> {
  await editor.locator(`[data-testid=${rows}-add]`).click();
  await editor.locator(`[data-testid=${rows}-value-0] input`).fill('200');
}

/** Presses «Guardar» until `answered`: a business of the stack on a loaded machine may say it is busy, and save nothing. */
async function save(editor: Locator, answered: () => Promise<void>): Promise<void> {
  await expect(async () => {
    await editor.locator('[data-testid=flow-editor-save]').click();
    await answered();
  }).toPass({ timeout: 60_000 });
}

/** Saving is refused: the row of `rows` is marked, says why and keeps the 200. */
async function refusedAt(editor: Locator, rows: string): Promise<void> {
  await save(editor, () => expect(editor.locator(`[data-testid=${rows}-path-0]`)).toHaveClass(/ion-invalid/));
  const reason = editor.locator(`[data-testid=${rows}-path-0] .error-text, [data-testid=${rows}-reason]`);
  await expect(reason.filter({ hasText: CHOOSE })).toBeVisible();
  await expect(editor.locator(`[data-testid=${rows}-value-0] input`)).toHaveValue('200');
}

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`a condition without its datum is not saved and says so in its row, at ${at}`, async ({ browser }) => {
    test.setTimeout(240_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow', 'task'], spanish: true }, async (page, context) => {
      const name = `Sin dato ${at}`;
      const editor = await newAutomationIn(page, 'es');
      await editor.locator('[data-testid=flow-editor-name] input').fill(name);
      await editor.locator('[data-testid=flow-editor-add-delay]').click();
      await editor.locator('[data-testid=flow-step-options-toggle-s1]').click();
      await editor.locator('[data-testid=flow-step-runif-s1]').click();
      await halfARow(editor, 'flow-step-runif-cond-s1');
      await refusedAt(editor, 'flow-step-runif-cond-s1');
      await expect(editor.locator('[data-testid=flow-editor-notice]')).toHaveCount(0);
      await editor.locator('[data-testid=flow-step-runif-cond-s1-row-0]').scrollIntoViewIfNeeded();
      await capturedFitting(page, `FLOW-F25-condition-without-datum-${at}`, at);

      await editor.locator('[data-testid=flow-step-runif-s1]').click();
      await expect(editor.locator('[data-testid=flow-step-runif-cond-s1-row-0]')).toHaveCount(0);

      await editor.locator('[data-testid=flow-editor-add-condition]').click();
      await halfARow(editor, 'flow-step-cond-s2');
      await refusedAt(editor, 'flow-step-cond-s2');
      await editor.locator('[data-testid=flow-step-remove-s2]').click();

      await editor.locator('[data-testid=flow-trigger-open]').click();
      await choose(page, 'flow-trigger-kind', 'Pasa algo');
      await editor.locator('[data-testid=flow-trigger-event] input').click();
      await page.locator('[data-testid="flow-trigger-event-option-task.task.created"]').click();
      await halfARow(editor, 'flow-trigger-filter');
      await refusedAt(editor, 'flow-trigger-filter');
      await editor.locator('[data-testid=flow-trigger-filter-row-0]').scrollIntoViewIfNeeded();
      await capturedFitting(page, `FLOW-F10-condition-without-datum-${at}`, at);

      await editor.locator('[data-testid=flow-trigger-filter-remove-0]').click();
      try {
        await save(editor, () => expect(editor.locator('[data-testid=flow-editor-notice]')).toBeVisible());
        await expect(page).not.toHaveURL(/\/new$/);
        const kept = await api<{ steps: object[] }>(context, A, 'GET', `/flow/flows/detail?id=${idFromUrl(page)}`);
        expect(kept.data.steps).toEqual([{ id: 's1', kind: 'delay', seconds: 3600 }]);
        await saveSessionForTheSweep(context);
      } finally {
        deleteFlowsNamed(name);
      }
    });
  });
}
