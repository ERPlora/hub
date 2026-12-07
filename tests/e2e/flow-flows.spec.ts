// flow: FLOW-F01 FLOW-F02 FLOW-F03 FLOW-F04 FLOW-F05 FLOW-F06 FLOW-F07 FLOW-F08 FLOW-F09 FLOW-F10 FLOW-F11 FLOW-F12 FLOW-F13 FLOW-F14 FLOW-F15 FLOW-F16 FLOW-F18 FLOW-F19
// Every flow of Automations with a screen (apps/flow/WORKBOOK.md), end to end in each of the three sizes, as the owner
// and against the real Tasks app, with one screenshot per flow and size. The guide (F08) and a link to a card (F05, an
// unknown one opens nothing) come first; a card of the gallery is used (F04), back by the same link lands on it again,
// and it is allowed and withdrawn (F12). One automation is built from scratch (F09): «Something happens» (which the
// worker's relay starts on its own, F21) finds an event by its words, then a weekly schedule keeps its day
// when the time changes (F10); a task, a condition that compares two data and a wait that is removed (F11); tried
// (F13), allowed, turned on and saved (F14), run by hand (F15) and read in its history (F16). The list searches,
// filters, sorts, switches by its named switch and in bulk (F02, F03), copies and deletes (F06, F07). Two drafts of the
// assistant: one discarded (F19), the other reviewed, saved, allowed, turned on and run (F18). What a run creates is
// tagged `E2E FlowF` (plus the ids of the cards it used) and goes. A section of Sales and a temporary change of Schedule
// said in Spanish are in flow-flows.app-words.spec.ts; what both specs share, in flow-flows-helpers.ts.
import { expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { pickTime } from './date-time-fields';
import { asSpanishOwner, flowFlowsAroundTheFile, fromCards, inSpanishEditor, search, TAG } from './flow-flows-helpers';
import { choose, confirmDialog, filterList, idFromUrl, signedIn } from './flow-helpers';
import { expectInOpenedRow, expectRowShows, ONE_LOOK, openedRow } from './opened-row';
import { noHorizontalScroll, settled, VIEWPORTS } from './schedule-helpers';
import { rowAction } from './service-helpers';
import { pick } from './task-helpers';
import { expectBarAction } from './topbar';

flowFlowsAroundTheFile();

for (const viewport of VIEWPORTS) {
  test(`every flow of Automations with a screen at ${viewport.label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const stamp = `${viewport.label}-${Date.now().toString(36)}`;
    const name = `${TAG} ${stamp}`;
    const title = `${TAG} task ${stamp}`;
    const draftTitle = `${TAG} draft task ${stamp}`;
    const { context, page } = await signedIn(browser, '/flow/automations', viewport);
    const snap = async (flow: string): Promise<void> => {
      await settled(page);
      await page.screenshot({ path: shot(`APP-FLOW-1-${flow}-${viewport.label}`) });
    };
    try {
      // FLOW-F01: the drafts (if any), the automations (if any) and the gallery, always.
      await expect(shown(page).locator('[data-testid=flow-gallery]')).toBeVisible();
      await expectBarAction(page, 'flow-new');
      await expect(shown(page).locator('[data-testid=flow-card-welcome]')).toBeVisible();
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F01');

      // FLOW-F08: the guide, with what it cannot do yet.
      await shown(page).locator('[data-testid=flow-gallery-guide]').click();
      await page.waitForURL(/\/flow\/automations\/guide$/);
      for (const part of ['what', 'first', 'permissions', 'worked', 'limits']) {
        await expect(shown(page).locator(`[data-testid=flow-guide-section-${part}]`)).toBeVisible();
      }
      // flow: FLOW-F08 — the same limits as GuidePage.test.ts: a customer
      // is messaged by WhatsApp only. What it already does (starting on its own when something happens, FLOW-F21;
      // sending a WhatsApp, FLOW-F31; asking the assistant, FLOW-F37) is not listed as a limit.
      const limits = shown(page).locator('[data-testid=flow-guide-section-limits]');
      await expect(limits).not.toContainText('Asking the assistant');
      await expect(limits).toContainText('Messages to a customer go by WhatsApp only, not by email.');
      await expect(limits).not.toContainText('Sending messages');
      await expect(limits).not.toContainText('Starting on its own');
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F08');
      await shown(page).locator('[data-testid=topbar-back]').click();
      await page.waitForURL(/\/flow\/automations$/);

      // FLOW-F05: a link to a card that does not exist opens nothing; a real one, its card.
      await page.goto(`${A}/flow/automations?template=nothing`);
      await expect(shown(page).locator('[data-testid=flow-gallery]')).toBeVisible();
      await expect(shown(page).locator('[data-testid^=flow-card-panel-]')).toHaveCount(0);
      await page.goto(`${A}/flow/automations?template=welcome`);
      const welcome = shown(page).locator('[data-testid=flow-card-panel-welcome]');
      await expect(welcome).toBeInViewport();
      await snap('FLOW-F05');

      // FLOW-F04: what the card does and asks, in words; on a wide screen the cards share the
      // row; «Use this one» opens the new one, paused, on its Permissions.
      await expect(welcome).toContainText('Create a task');
      await expect(welcome).not.toContainText('task.task.create');
      if (viewport.width >= 1440) {
        const first = await shown(page).locator('[data-testid=flow-card-bigSaleNote]').boundingBox();
        const second = await shown(page).locator('[data-testid=flow-card-bigSaleTask]').boundingBox();
        expect(Math.abs((first?.y ?? 0) - (second?.y ?? -100)), 'two cards on the same row').toBeLessThan(2);
      }
      await snap('FLOW-F04');
      await shown(page).locator('[data-testid=flow-card-use-welcome]').click();
      await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+\?tab=permissions$/);
      const cardFlow = idFromUrl(page);
      fromCards.push(cardFlow);
      // Back by the same link, with the editor open, lands on the card, now «See it» first.
      await page.goBack();
      await page.waitForURL(/\/flow\/automations\?template=welcome$/);
      await expect(shown(page).locator('[data-testid=flow-card-panel-welcome]')).toBeVisible();
      await expect(shown(page).locator('[data-testid=flow-card-see-welcome]')).toBeVisible();
      await expect(shown(page).locator('[data-testid=flow-card-use-welcome]')).toBeVisible();

      // FLOW-F12: what it lacks, allowed whole, one withdrawn and allowed again.
      await page.goto(`${A}/flow/automations/${cardFlow}?tab=permissions`);
      const missing = shown(page).locator('[data-testid="flow-perm-missing-task.task.create"]');
      await expect(missing).toContainText('Waiting for your permission');
      await shown(page).locator('[data-testid=flow-perm-grantall]').click();
      await expect(shown(page).locator('[data-testid="flow-perm-granted-task.task.create"]')).toContainText('Allowed');
      await shown(page).locator('[data-testid="flow-perm-withdraw-task.task.create"]').click();
      await expect(missing).toBeVisible();
      await shown(page).locator('[data-testid=flow-perm-grantall]').click();
      await expect(shown(page).locator('[data-testid="flow-perm-granted-task.task.create"]')).toBeVisible();
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F12');

      // FLOW-F09, F10: from scratch. «Something happens» (no «not on its own yet» notice: FLOW-F21) finds an
      // event by its words, with its app under it; a weekly schedule keeps its day when the time changes.
      await page.goto(`${A}/flow/automations/new`);
      const editor = shown(page);
      await expect(editor.locator('[data-testid=flow-editor-nosteps]')).toBeVisible();
      await expect(editor.locator('[data-testid=flow-editor-save]')).toHaveText('Save');
      await editor.locator('[data-testid=flow-editor-name] input').fill(name);
      await editor.locator('[data-testid=flow-trigger-open]').click();
      await choose(page, 'flow-trigger-kind', 'Something happens');
      await expect(editor.locator('[data-testid=flow-trigger-event-notice]')).toHaveCount(0);
      const eventInput = editor.locator('[data-testid=flow-trigger-event] input');
      await eventInput.click();
      await eventInput.fill('a task is completed');
      await page.locator('[data-testid="flow-trigger-event-option-task.task.completed"]').click();
      await expect(editor.locator('[data-testid=flow-trigger-open]')).toContainText('When');
      await choose(page, 'flow-trigger-kind', 'On a schedule');
      await choose(page, 'flow-trigger-every', 'Every week');
      await choose(page, 'flow-trigger-weekday', 'Friday');
      await pickTime(page, editor.locator('[data-testid=flow-trigger-time]'), '18:00');
      await expect(editor.locator('[data-testid=flow-trigger-open]')).toContainText('Every Friday at 6:00 PM');
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F10');

      // FLOW-F11: a task with its title; a condition that compares a datum with another one, as a pill
      // whose «one of» hint leaves «Data» and «Is» where they were; a wait, removed.
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      await pick(page, 'flow-step-action-s1', 'task', 'Create a task');
      await editor.locator('[data-testid=flow-step-param-s1-title-text-0]').fill(title);
      await editor.locator('[data-testid=flow-editor-add-condition]').click();
      await editor.locator('[data-testid=flow-step-cond-s2-add]').click();
      await choose(page, 'flow-step-cond-s2-path-0', 'Title');
      await choose(page, 'flow-step-cond-s2-op-0', 'one of');
      await expect(editor.locator('[data-testid=flow-step-cond-s2-hint-0]')).toHaveText('Separate the values with commas.');
      if (viewport.width >= 834) {
        const path = await editor.locator('[data-testid=flow-step-cond-s2-path-0]').boundingBox();
        const op = await editor.locator('[data-testid=flow-step-cond-s2-op-0]').boundingBox();
        expect(Math.abs((path?.y ?? 0) - (op?.y ?? -100)), '«Data» and «Is» on one line').toBeLessThan(2);
      }
      await choose(page, 'flow-step-cond-s2-op-0', 'equal to');
      await editor.locator('[data-testid=flow-step-cond-s2-insert-0]').click();
      const picker = page.locator('ion-modal[data-testid=flow-picker]');
      await expect(picker).toBeVisible();
      await picker.locator('[data-testid="flow-picker-steps.s1.title"]').click();
      await expect(picker).toBeHidden();
      await expect(editor.locator('[data-testid=flow-step-cond-s2-pill-0]')).toContainText('Title');
      await editor.locator('[data-testid=flow-editor-add-delay]').click();
      await expect(editor.locator('[data-testid=flow-step-s3]')).toBeVisible();
      await editor.locator('[data-testid=flow-step-remove-s3]').click();
      await expect(editor.locator('[data-testid=flow-step-s3]')).toHaveCount(0);
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F11');

      // FLOW-F09: saved, paused, the editor stays on it.
      await editor.locator('[data-testid=flow-editor-save]').click();
      await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/);
      const flowId = idFromUrl(page);
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Saved.');
      await expect(shown(page).locator('[data-testid=flow-editor-state]')).toContainText('Paused');
      await snap('FLOW-F09');

      // FLOW-F13: «Try it» runs nothing, and says the task is not allowed yet.
      await shown(page).locator('[data-testid=flow-editor-test]').click();
      await expect(shown(page).locator('[data-testid=flow-test-banner]')).toContainText('None of this is real.');
      await expect(shown(page).locator('[data-testid=flow-test-step-s1]')).toHaveAttribute('data-outcome', 'not_allowed');
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F13');

      // FLOW-F14: allowed, on and saved; the four tabs whole on a phone too.
      await shown(page).locator('[data-testid=flow-editor-tab-permissions]').click();
      await shown(page).locator('[data-testid=flow-perm-grantall]').click();
      await expect(shown(page).locator('[data-testid="flow-perm-granted-task.task.create"]')).toBeVisible();
      await shown(page).locator('[data-testid=flow-editor-enabled]').click();
      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveText('Saved.');
      await expect(shown(page).locator('[data-testid=flow-editor-state]')).toContainText('Active');
      for (const tab of ['steps', 'test', 'permissions', 'history']) {
        const cut = await shown(page)
          .locator(`[data-testid=flow-editor-tab-${tab}]`)
          .evaluate((element) => element.scrollWidth > element.clientWidth + 1);
        expect(cut, `the tab ${tab} is whole`).toBe(false);
      }
      await snap('FLOW-F14');

      // FLOW-F15: run by hand, asked first.
      await shown(page).locator('[data-testid=flow-editor-run]').click();
      await confirmDialog(page, 'Run it now?', () => snap('FLOW-F15'));
      await expect(page.getByTestId('toast').filter({ hasText: 'See it in History' }).first()).toBeVisible();

      // FLOW-F16: its history says it finished well, step by step; the task is in Tasks.
      await shown(page).locator('[data-testid=flow-editor-tab-history]').click();
      const run = shown(page).locator('[data-testid^=flow-run-]').filter({ hasText: 'Finished well' }).first();
      await expect(run).toBeVisible();
      await run.locator('[data-testid^=flow-run-toggle-]').click();
      await expect(run.locator('[data-testid^=flow-run-steps-]')).toContainText('Did: Create a task');
      await expect(run.locator('[data-testid^=flow-run-steps-]')).toContainText('The condition held');
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F16');
      const tasks = await api<{ rows: { title: string }[] }>(context, A, 'GET', `/task/tasks?search=${encodeURIComponent(title)}`);
      expect(tasks.data.rows.map((row) => row.title)).toEqual([title]);

      // FLOW-F19, F18: two drafts of the assistant; one discarded, the other reviewed, saved, allowed, on
      // and run.
      const draftDefinition = {
        trigger: { kind: 'manual' },
        steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: draftTitle } }],
      };
      const kept = await api<{ id: string }>(context, A, 'POST', '/flow/drafts', { name: `${TAG} draft ${stamp}`, definition: draftDefinition, notes: ['I guessed the title.'] });
      expect(kept.status).toBe(201);
      const gone = await api<{ id: string }>(context, A, 'POST', '/flow/drafts', { name: `${TAG} other ${stamp}`, definition: draftDefinition, notes: [] });
      expect(gone.status).toBe(201);
      await page.goto(`${A}/flow/automations`);
      await expect(shown(page).locator(`[data-testid=flow-draft-${gone.data.id}]`)).toBeVisible();
      await shown(page).locator(`[data-testid=flow-draft-dismiss-${gone.data.id}]`).click();
      await expect(shown(page).locator(`[data-testid=flow-draft-${gone.data.id}]`)).toHaveCount(0);
      await expect(shown(page).locator(`[data-testid=flow-draft-${kept.data.id}]`)).toBeVisible();
      await snap('FLOW-F19');
      await shown(page).locator(`[data-testid=flow-draft-review-${kept.data.id}]`).click();
      await expect(shown(page).locator('[data-testid=flow-editor-draft]')).toContainText('I guessed the title.');
      await snap('FLOW-F18');
      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await page.waitForURL(/\/flow\/automations\/[0-9a-f-]+$/);
      await shown(page).locator('[data-testid=flow-editor-tab-permissions]').click();
      await shown(page).locator('[data-testid=flow-perm-grantall]').click();
      await expect(shown(page).locator('[data-testid="flow-perm-granted-task.task.create"]')).toBeVisible();
      await shown(page).locator('[data-testid=flow-editor-enabled]').click();
      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await expect(shown(page).locator('[data-testid=flow-editor-state]')).toContainText('Active');
      await shown(page).locator('[data-testid=flow-editor-run]').click();
      await confirmDialog(page, 'Run it now?');
      await expect(page.getByTestId('toast').filter({ hasText: 'See it in History' }).first()).toBeVisible();
      const drafted = await api<{ rows: { title: string }[] }>(context, A, 'GET', `/task/tasks?search=${encodeURIComponent(draftTitle)}`);
      expect(drafted.data.rows.map((row) => row.title)).toEqual([draftTitle]);

      // FLOW-F02: the list searches, filters and sorts; nothing matching says so and clears.
      await page.goto(`${A}/flow/automations`);
      await expect(shown(page).locator(`[data-testid=flow-draft-${kept.data.id}]`)).toHaveCount(0);
      await shown(page).locator('[data-testid=flow-list-search] input').fill(stamp);
      const row = shown(page).locator('[data-testid=flow-list-row]', { hasText: name });
      await expect(row).toContainText('Every Friday at 6:00 PM');
      // Its last run waits under the row where it does not fit (a phone).
      await expectInOpenedRow(page, row, (opened) => expect(opened.getByText('Finished well').first()).toBeVisible(ONE_LOOK));
      await choose(page, 'flow-list-sort', 'Name');
      await filterList(page, 'flow-list', 'state', 'Only the paused ones');
      await expect(shown(page).locator('[data-testid=flow-list-nomatch]')).toContainText('Nothing here matches that.');
      await shown(page).locator('[data-testid=flow-list-clear]').click();
      await expect(row).toBeVisible();
      await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
      await expect(shown(page).locator('[data-testid=flow-list-row]')).toHaveCount(1);
      await noHorizontalScroll(page, viewport.label);
      await snap('FLOW-F02');

      // FLOW-F03: the switch of a row has its name; several, in bulk.
      const named = shown(page).getByRole('switch', { name: `Turn “${name}” on or off` });
      await named.click();
      // Its state and its switch, in the row or under it where they do not fit (a phone).
      const state = await openedRow(page, row);
      await expect(state.getByText('Paused', { exact: true }).first()).toBeVisible();
      await expect(state.locator('ion-toggle')).not.toHaveClass(/toggle-checked/);
      await row.locator('ion-checkbox').click();
      await shown(page).locator('[data-testid=flow-list-bulk-enable]').click();
      await expect(state.getByText('Active', { exact: true }).first()).toBeVisible();
      await expect(state.locator('ion-toggle')).toHaveClass(/toggle-checked/);
      // The knob is on the «on» side; it slides there in its shadow root, which `settled` (in `snap`) sees too, so the
      // shot waits until it rests.
      await expect
        .poll(() =>
          state.locator('ion-toggle').evaluate((toggle) => {
            const knob = toggle.shadowRoot?.querySelector('.toggle-icon-wrapper');
            return !!knob && new DOMMatrix(getComputedStyle(knob).transform).m41 > 0;
          }),
        )
        .toBe(true);
      await snap('FLOW-F03');

      // FLOW-F06: a copy, paused and without permissions.
      await rowAction(page, 'flow-list', flowId, 'duplicate');
      await shown(page).locator('[data-testid=flow-list-search] input').fill(stamp);
      const copy = shown(page).locator('[data-testid=flow-list-row]', { hasText: `Copy of ${name}` });
      const copyId = await copy.getAttribute('data-id');
      // Paused, in the row or, on a phone, under it.
      await expectRowShows(page, 'flow-list', copyId!, 'Paused');
      await snap('FLOW-F06');

      // FLOW-F07: deleted, asked first.
      await rowAction(page, 'flow-list', copyId!, 'delete');
      await confirmDialog(page, `Delete “Copy of ${name}”?`, () => snap('FLOW-F07'));
      await expect(copy).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

// flow: FLOW-F10 FLOW-F11 — in Spanish, what Payments sends and does is
// said in Payments' own words (its «Métodos» tab, «Cancelar pago»): «método de pago» and «se cancela un pago». «Forma
// de pago» stays Sales' word, so a trigger or a step of each app is told apart. Nothing is saved.
const PAYMENT_EVENTS: Array<[string, string]> = [
  ['payment.method.activated', 'se activa un método de pago'],
  ['payment.method.created', 'se crea un método de pago'],
  ['payment.method.deactivated', 'se desactiva un método de pago'],
  ['payment.method.updated', 'cambia un método de pago'],
  ['payment.payment.cancelled', 'se cancela un pago'],
];
const PAYMENT_COMMANDS: Array<[string, string]> = [
  ['payment.method.activate', 'Activar un método de pago'],
  ['payment.method.create', 'Crear un método de pago'],
  ['payment.method.deactivate', 'Desactivar un método de pago'],
  ['payment.method.update', 'Cambiar un método de pago'],
];
const PAYMENT_QUERIES: Array<[string, string]> = [
  ['payment.method.get', 'Leer un método de pago'],
  ['payment.method.list', 'Buscar métodos de pago'],
];

for (const viewport of VIEWPORTS) {
  test(`FLOW-F10 y FLOW-F11: the triggers and steps of Payments say its own words in Spanish at ${viewport.label}`, async ({ browser }) => {
    await inSpanishEditor(browser, viewport, async (page, editor) => {

      // FLOW-F10: «Elige qué pasa». Sales' own keeps «forma de pago»; none of Payments' answers to it.
      await editor.locator('[data-testid=flow-trigger-open]').click();
      await choose(page, 'flow-trigger-kind', 'Pasa algo');
      const byForma = await search(page, 'flow-trigger-event', 'forma de pago');
      await expect(page.locator('[data-testid="flow-trigger-event-option-sale.payment_method.created"]')).toContainText(
        'se añade una forma de pago a las ventas',
      );
      await expect(byForma.and(page.locator('[data-testid^="flow-trigger-event-option-payment."]'))).toHaveCount(0);
      const events = await search(page, 'flow-trigger-event', 'pagos');
      for (const [event, words] of PAYMENT_EVENTS) {
        await expect(page.locator(`[data-testid="flow-trigger-event-option-${event}"]`)).toContainText(words);
      }
      const ofPayments = events.and(page.locator('[data-testid^="flow-trigger-event-option-payment."]'));
      await expect(ofPayments).toHaveCount(9);
      await expect(ofPayments.filter({ hasText: /forma de pago|anula/ })).toHaveCount(0);
      await noHorizontalScroll(page, viewport.label);
      await settled(page);
      await page.screenshot({ path: shot(`FIX-FLOW-PAYMENT-LABELS-NOT-PAGOS-TERMS-${viewport.label}`) });
      await page.locator('[data-testid="flow-trigger-event-option-payment.payment.cancelled"]').click();
      await expect(editor.locator('[data-testid=flow-trigger-open]')).toContainText('Cuando se cancela un pago');

      // FLOW-F11: «Qué hacer» and «Qué consultar», with the same words.
      await editor.locator('[data-testid=flow-editor-add-command]').click();
      const commands = await search(page, 'flow-step-action-s1', 'método de pago');
      for (const [action, words] of PAYMENT_COMMANDS) {
        await expect(page.locator(`[data-testid="flow-step-action-s1-option-${action}"]`)).toContainText(words);
      }
      await expect(commands.filter({ hasText: 'forma de pago' })).toHaveCount(0);
      await settled(page);
      await page.screenshot({ path: shot(`FIX-FLOW-PAYMENT-LABELS-NOT-PAGOS-TERMS-steps-${viewport.label}`) });
      await page.locator('[data-testid="flow-step-action-s1-option-payment.method.create"]').click();
      await editor.locator('[data-testid=flow-editor-add-query]').click();
      await search(page, 'flow-step-action-s2', 'método');
      for (const [query, words] of PAYMENT_QUERIES) {
        await expect(page.locator(`[data-testid="flow-step-action-s2-option-${query}"]`)).toContainText(words);
      }
    });
  });
}

// flow: FLOW-F11 — in Spanish, what a read of an appointment leaves is named in
// Spanish in «Dato» and in «¿Qué dato?» («Fecha de inicio, en texto»: the day Appointments leaves ready to say), never by
// its internal name made readable («Start date label»). Nothing is saved.
for (const viewport of VIEWPORTS) {
  test(`FLOW-F11: what a read of an appointment leaves is named in Spanish at ${viewport.label}`, async ({ browser }) => {
    await inSpanishEditor(browser, viewport, async (page, editor) => {

      // «Consultar algo» → «Leer una cita»; then «Solo sigue si…», whose «Dato» offers what the read leaves.
      await editor.locator('[data-testid=flow-editor-add-query]').click();
      await search(page, 'flow-step-action-s1', 'leer una cita');
      await page.locator('[data-testid="flow-step-action-s1-option-appointment.appointment.get"]').click();
      await expect(editor.locator('[data-testid=flow-step-action-s1] input')).toHaveValue('Leer una cita');
      await editor.locator('[data-testid=flow-editor-add-condition]').click();
      await editor.locator('[data-testid=flow-step-cond-s2-add]').click();
      await editor.locator('[data-testid=flow-step-cond-s2-path-0]').click();
      const data = page.locator('ion-popover.select-popover:not(.overlay-hidden)');
      await expect(data.locator('ion-radio', { hasText: '1. Leer una cita › Fecha de inicio, en texto' })).toHaveCount(1);
      await expect(data.locator('ion-radio', { hasText: '1. Leer una cita › Hora de inicio, en texto' })).toHaveCount(1);
      await expect(data.locator('ion-radio', { hasText: /\blabel\b/i })).toHaveCount(0);
      // The list shows each name whole, never cut with «…» (two «1. Leer una cita › Nomb…» could not be told apart).
      const cut = await data.locator('ion-radio').evaluateAll((radios) =>
        radios
          .filter((radio) => {
            const label = radio.shadowRoot?.querySelector<HTMLElement>('[part=label]');
            return !label || label.scrollWidth > label.clientWidth;
          })
          .map((radio) => radio.textContent?.trim() ?? ''),
      );
      expect(cut, 'names cut in «Dato»').toEqual([]);
      await settled(page);
      await page.screenshot({ path: shot(`FIX-HUB-FLOW-EDITOR-FIELD-LABELS-ENGLISH-data-${viewport.label}`) });
      await data.locator('ion-radio', { hasText: 'Fecha de inicio, en texto' }).click();
      await expect(data).toHaveCount(0);
      await expect(editor.locator('[data-testid=flow-step-cond-s2-path-0]')).toContainText('Fecha de inicio, en texto');

      // «Insertar un dato» opens «¿Qué dato?»: the same words.
      const picker = page.locator('ion-modal[data-testid=flow-picker]');
      const presented = picker.evaluate((modal) => new Promise<void>((resolve) => modal.addEventListener('ionModalDidPresent', () => resolve(), { once: true })));
      await editor.locator('[data-testid=flow-step-cond-s2-insert-0]').click();
      await presented;
      await expect(picker.locator('ion-title')).toHaveText('¿Qué dato?');
      await expect(picker.locator('[data-testid="flow-picker-steps.s1.start_date_label"]')).toContainText('1. Leer una cita › Fecha de inicio, en texto');
      await expect(picker.locator('[data-testid="flow-picker-steps.s1.start_time_label"]')).toContainText('1. Leer una cita › Hora de inicio, en texto');
      await expect(picker.locator('.flow-picker__label', { hasText: /\blabel\b/i })).toHaveCount(0);
      await picker.locator('[data-testid="flow-picker-steps.s1.start_date_label"]').scrollIntoViewIfNeeded();
      await settled(page);
      await page.screenshot({ path: shot(`FIX-HUB-FLOW-EDITOR-FIELD-LABELS-ENGLISH-${viewport.label}`) });
      await picker.locator('[data-testid=flow-picker-close]').click();
      await expect(picker).toBeHidden();
      await noHorizontalScroll(page, viewport.label);
    });
  });
}

// flow: FLOW-F11 — the editor's name, at its head next to «En pausa», is read whole or
// ends in «…», never cut mid-letter («Automatización sin nombr»): empty (its placeholder) and with a long name, in `ios` and
// `md`, and the pill stays on the screen. Nothing is saved.
const LONG_NAME = 'Recordar la cita del día siguiente a cada cliente por WhatsApp con su hora, su profesional y cómo cambiarla';

/** Whether the name's box shows what it holds (its value, or the placeholder when empty) cut with no «…». */
async function nameCut(page: Page): Promise<boolean> {
  return shown(page)
    .locator('[data-testid=flow-editor-name] input')
    .evaluate((input: HTMLInputElement) => {
      const style = getComputedStyle(input);
      const context = document.createElement('canvas').getContext('2d');
      if (!context) return true;
      context.font = style.font;
      const room = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const overflow = input.value ? style.textOverflow : getComputedStyle(input, '::placeholder').textOverflow;
      return context.measureText(input.value || input.placeholder).width > room && overflow !== 'ellipsis';
    });
}

for (const viewport of [{ label: '375', width: 375, height: 667 }, ...VIEWPORTS]) {
  test(`FLOW-F11: the editor's name is never cut mid-letter at ${viewport.label}`, async ({ browser }) => {
    await asSpanishOwner(browser, viewport, async (page) => {
      for (const mode of ['ios', 'md']) {
        await page.goto(`${A}/flow/automations/new?ionic:mode=${mode}`);
        await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
        const editor = shown(page);
        const name = editor.locator('[data-testid=flow-editor-name] input');
        await expect(name).toHaveAttribute('placeholder', 'Automatización sin nombre');
        expect(await nameCut(page), `${mode}: «Automatización sin nombre» cut with no «…»`).toBe(false);
        if (viewport.label === '375' && mode === 'ios') {
          // The catalog has come (its «Enviar un mensaje» shows), so the picture is the whole editor.
          await expect(editor.locator('[data-testid=flow-editor-add-message]')).toBeVisible();
          await settled(page);
          await page.screenshot({ path: shot('FIX-HUB-FLOW-EDITOR-FIELD-LABELS-ENGLISH-375-title') });
        }
        await name.fill(LONG_NAME);
        await editor.locator('[data-testid=flow-editor-nosteps]').click();
        await expect(name).not.toBeFocused();
        expect(await nameCut(page), `${mode}: a long name cut with no «…»`).toBe(false);
        const pill = await editor.locator('[data-testid=flow-editor-state]').boundingBox();
        expect((pill?.x ?? viewport.width) + (pill?.width ?? 0), `${mode}: «En pausa» on the screen`).toBeLessThanOrEqual(viewport.width);
        await noHorizontalScroll(page, viewport.label);
        if (viewport.label === '375' && mode === 'ios') {
          await settled(page);
          await page.screenshot({ path: shot('FIX-HUB-FLOW-EDITOR-FIELD-LABELS-ENGLISH-375-title-long') });
        }
      }
    });
  });
}
