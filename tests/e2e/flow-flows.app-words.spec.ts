// Automations' editor in Spanish names what Sales and Schedule start and do with each app's own word, never another
// app's: a section of Sales and a temporary change of Schedule. The rest of Automations' flows are in flow-flows.spec.ts;
// what both share, in flow-flows-helpers.ts. Nothing is saved, so this spec has nothing to clean.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { goesByItsWords, inSpanishEditor, onSomethingHappens, search } from './flow-flows-helpers';
import { choose } from './flow-helpers';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';

// flow: FLOW-F10 FLOW-F11 — in Spanish, what the «Secciones» tab of Sales lists is a «sección»
// here too: in what starts an automation, in what a step does and in the datum it asks for, never a «departamento».
// Nothing is saved. Each width leaves its capture of the steps' list.
const SALE_SECTION_EVENTS: Array<[string, string]> = [
  ['sale.department.created', 'se crea una sección de ventas'],
  ['sale.department.deleted', 'se borra una sección de ventas'],
  ['sale.department.updated', 'cambia una sección de ventas'],
];
const SALE_SECTION_COMMANDS: Array<[string, string]> = [
  ['sale.department.create', 'Crear una sección de ventas'],
  ['sale.department.delete', 'Borrar una sección de ventas'],
  ['sale.department.update', 'Cambiar una sección de ventas'],
];

for (const viewport of VIEWPORTS) {
  test(`FLOW-F10 y FLOW-F11: a section of Sales goes by that word in Spanish at ${viewport.label}`, async ({ browser }) => {
    await inSpanishEditor(browser, viewport, async (page, editor) => {

      // FLOW-F10: «Elige qué pasa».
      await onSomethingHappens(page, editor);
      await goesByItsWords(page, 'flow-trigger-event', 'departamento', 'sección de ventas', SALE_SECTION_EVENTS);
      await page.locator('[data-testid="flow-trigger-event-option-sale.department.created"]').click();
      await expect(editor.locator('[data-testid=flow-trigger-open]')).toContainText('Cuando se crea una sección de ventas');

      // FLOW-F11: «Qué hacer», «Qué consultar» and the datum the step asks for.
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await goesByItsWords(page, 'flow-step-action-s1', 'departamento', 'sección de ventas', SALE_SECTION_COMMANDS);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `FIX-FLOW-SALE-SECTION-WORD-steps-${viewport.label}`);
      await page.locator('[data-testid="flow-step-action-s1-option-sale.department.update"]').click();
      await choose(page, 'flow-step-addinfo-s1', 'Sección');
      await expect(editor.locator('[data-testid=flow-step-param-s1-department]')).toContainText('Sección');
      await editor.locator('[data-testid=flow-editor-add-query]').click();
      await search(page, 'flow-step-action-s2', 'secciones de ventas');
      await expect(page.locator('[data-testid="flow-step-action-s2-option-sale.department.list"]')).toContainText(
        'Buscar secciones de ventas',
      );
    });
  });
}

// flow: FLOW-F10 FLOW-F11 · hub#934 — in Spanish, what the «Cambios temporales» list of Schedule holds is a «cambio
// temporal» here too: in what starts an automation, in what a step does or reads and in the datum it asks for, never an
// «excepción». Nothing is saved. Each width leaves its capture of the steps' list.
const SCHEDULE_OVERRIDE_EVENTS: Array<[string, string]> = [
  ['schedule.override.created', 'se crea un cambio temporal'],
  ['schedule.override.deleted', 'se borra un cambio temporal'],
  ['schedule.override.updated', 'se edita un cambio temporal'],
];
const SCHEDULE_OVERRIDE_COMMANDS: Array<[string, string]> = [
  ['schedule.override.create', 'Crear un cambio temporal'],
  ['schedule.override.update', 'Editar un cambio temporal'],
];
const SCHEDULE_OVERRIDE_QUERIES: Array<[string, string]> = [
  ['schedule.override.list', 'Buscar cambios temporales'],
  ['schedule.override.get', 'Leer un cambio temporal'],
];

for (const viewport of VIEWPORTS) {
  test(`FLOW-F10 y FLOW-F11: a temporary change of Schedule goes by that word in Spanish at ${viewport.label}`, async ({ browser }) => {
    await inSpanishEditor(browser, viewport, async (page, editor) => {

      // FLOW-F10: «Elige qué pasa», and the summary of the trigger's card.
      await onSomethingHappens(page, editor);
      await goesByItsWords(page, 'flow-trigger-event', 'excepción', 'cambio temporal', SCHEDULE_OVERRIDE_EVENTS);
      await page.locator('[data-testid="flow-trigger-event-option-schedule.override.created"]').click();
      await expect(editor.locator('[data-testid=flow-trigger-open]')).toContainText('Cuando se crea un cambio temporal');
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `FIX-FLOW-SCHEDULE-OVERRIDE-WORD-trigger-${viewport.label}`);

      // FLOW-F11: «Qué hacer», the datum the step asks for and «Qué consultar».
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await goesByItsWords(page, 'flow-step-action-s1', 'excepción', 'cambio temporal', SCHEDULE_OVERRIDE_COMMANDS);
      await noHorizontalScroll(page, viewport.label);
      await capture(page, `FIX-FLOW-SCHEDULE-OVERRIDE-WORD-steps-${viewport.label}`);
      await page.locator('[data-testid="flow-step-action-s1-option-schedule.override.update"]').click();
      await choose(page, 'flow-step-addinfo-s1', 'Cambio temporal');
      await expect(editor.locator('[data-testid=flow-step-param-s1-override]')).toContainText('Cambio temporal');
      await editor.locator('[data-testid=flow-editor-add-query]').click();
      await goesByItsWords(page, 'flow-step-action-s2', 'excepción', 'temporal', SCHEDULE_OVERRIDE_QUERIES);
    });
  });
}
