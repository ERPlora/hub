// flow: FLOW-F09, FLOW-F14
// A new automation tried in «Probar» before its first «Guardar» said «Todavía no la has probado» right after it was saved:
// once saved it goes on in its own page, which started counting again. «Probar» opened before the first save counts
// there too, also when it was saved back on «Pasos». At the three sizes; everything is named «E2E Probada antes …».
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { deleteFlowsNamed, triedStep, withAppsOn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const TAG = 'E2E Probada antes';

test.afterEach(() => deleteFlowsNamed(TAG));

for (const size of THREE_SIZES) {
  const at = `${size.width}x${size.height}`;
  test(`a new automation tried before its first save does not say it was not tried once saved, at ${at}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await withAppsOn({ browser, viewport: size, apps: ['flow'], spanish: true }, async (page, context) => {
      await openWhenFree(page, `${A}/flow/automations/new`);
      await shown(page).locator('[data-testid=flow-editor-name] input').fill(`${TAG} ${at}`);
      await shown(page).locator('[data-testid=flow-editor-add-delay]').click();
      await triedStep(page, 's1');
      await shown(page).locator('[data-testid=flow-editor-tab-steps]').click();
      await shown(page).locator('[data-testid=flow-editor-enabled]').click();
      await shown(page).locator('[data-testid=flow-editor-save]').click();

      await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/);
      // «Ejecutar ahora» is only on the page of a saved automation that is on, once it is read: that editor is on view.
      await expect(shown(page).locator('[data-testid=flow-editor-run]')).toBeVisible();
      await expect(shown(page).locator('[data-testid=flow-editor-state]')).toContainText('Activa');
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Guardada.');
      await expect(shown(page).locator('[data-testid=flow-editor-warning]')).toHaveCount(0);
      await capturedFitting(page, `FLOW-F14-tried-before-first-save-${at}`, at);
      await saveSessionForTheSweep(context);
    });
  });
}
