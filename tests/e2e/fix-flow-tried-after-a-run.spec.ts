// flow: FLOW-F14, FLOW-F15
// An automation that is on said «Todavía no la has probado» every time it was opened, even after it had run and its
// History said «Terminó bien». It says so only while it has never run: the run of «Ejecutar ahora» takes it away at once,
// and opened again it does not come back. At the three sizes; everything is named «E2E Probada …».
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { confirmDialog, deleteFlowsNamed, manualFlow, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const TAG = 'E2E Probada';
const NOT_TRIED = 'Todavía no la has probado: abre Probar para ver qué haría.';

test.afterEach(() => deleteFlowsNamed(TAG));

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`an automation that has run no longer says it was not tried, also opened again, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow', 'task'], spanish: true }, async (page, context) => {
      const step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: `${TAG} ${at}` } };
      const id = await manualFlow(context, `${TAG} ${at}`, [step], ['task.task.create']);
      await openWhenFree(page, `${A}/flow/automations/${id}`);
      const warning = shown(page).locator('[data-testid=flow-editor-warning]');
      await expect(warning).toHaveText(NOT_TRIED);

      await shown(page).locator('[data-testid=flow-editor-run]').click();
      await confirmDialog(page, '¿Ejecutarla ahora?');
      await expect(toastSaying(page, 'Ejecutada. Mírala en Historial.')).toBeVisible();
      await expect(warning).toBeHidden();

      await openWhenFree(page, `${A}/flow/automations/${id}`);
      await expect(shown(page).locator('[data-testid=flow-editor-name] input')).toHaveValue(`${TAG} ${at}`);
      await expect(warning).toBeHidden();
      await capturedFitting(page, `FLOW-F14-tried-after-a-run-${at}`, at);
      await saveSessionForTheSweep(context);
    });
  });
}
