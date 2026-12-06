// Turning an app on and off, and the plan's limit of apps (BASE-F18, F23, F24), in the
// three viewports, as the owner of hub `a`: Apps counts the apps the business chose against the plan's `max_apps`
// (Gratis, 20); Tasks' switch turned off asks with its name and, confirmed, takes it out of «My apps» and of the
// topbar's «My apps» (the menu), and its screens say why they do not open; on again, it is back. With 20 chosen apps on, the
// 21st is refused with the plan's notice and «Upgrade plan» (erplora.com's plans). Each flow leaves a capture at each
// width. The photo is sent the way the SaaS sends it (`PUT /internal/hubs/{id}/state`,
// signed); `a`'s photo is put back after the run and its rows of `base_appactivation` are put back after each test
// to every app on with the roots chosen, as `seed_local_hubs` leaves the local hubs (a business is born with
// every app off: `a` stands for a hub from before that, which kept them on).
// In Spanish, each flow with its capture: «Activar» an app the business does not use (BASE-F18); «Desactivar»
// Reservations names Tables, which came along only with it, and «Activar» brings both back, naming it (BASE-F19,
// BASE-F23, BASE-F24); Tables while Reservations needs it is refused with what to turn off first, in a notice that
// stays until it is closed (BASE-F25); and VeriFactu, with a ticket whose record is not in the AEAT yet,
// offers no «Desactivar» and says its own reason on its row, as the server does when asked directly (BASE-F25,
// VERIFACTU-F32, hub#618). That ticket is issued through Invoicing's API and deleted after the run with its record
// (`cleanInvoices`), the numbering given back.
// flow: BASE-F14 BASE-F16 BASE-F18 BASE-F19 BASE-F23 BASE-F24 BASE-F25 BASE-F26
import { expect, type Page, test } from '@playwright/test';

import { appRow, expectSwitch, flipApp } from './apps-switch-helpers';
import {
  everyApp,
  GRATIS,
  hubAAroundTheFile,
  hubId,
  namesCutShort,
  PRINTING,
  printingNotMadeYet,
  pushPhoto,
  ring,
  schemaBack,
  search,
  SET_UP_MS,
  signedIn,
  stored,
  VIEWPORTS,
  writeApps,
} from './base-app-activation-helpers';
import { capture, shot } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { openInside } from './router';
import { menuApps } from './topbar';
import { ensureIssuer, issuedIds } from './invoice-helpers';
import { expectInOpenedRow, ONE_LOOK, openedRow } from './opened-row';
import { toastSaying } from './toast-helpers';

/** The state `id`'s row reads, in the row or, where its column does not fit, under it. */
const stateReads = (page: Page, id: string, text: string) =>
  expectInOpenedRow(page, appRow(page, id), (opened) => expect(opened.locator('[data-testid="apps-state"]').first()).toHaveText(text, ONE_LOOK));

hubAAroundTheFile();

/** The capture of a step, once the screen settled and nothing scrolls sideways. */
async function snap(page: Page, key: string, width: number): Promise<void> {
  await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
  await untilStill(page);
  const overflow = await horizontalOverflow(page);
  expect(overflow, `${key} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await page.screenshot({ path: shot(`APP-BASE-ACTIVATION-${key}-${width}`) });
}

test.describe.configure({ mode: 'serial' });

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F23 BASE-F24 — turn Tasks off and on again at ${width}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    const { context, page } = await signedIn(browser, viewport, '/apps');
    try {
      const listed = await api<{ apps: { id: string; path: string | null }[] }>(context, A, 'GET', '/apps');
      const tasksScreen = listed.data.apps.find((app) => app.id === 'task')?.path ?? '';
      expect(tasksScreen, 'Tasks has a screen for the owner').toBeTruthy();

      // The baseline: every app on (with the reference app of development), 20 chosen places of Gratis's 20:
      // the counter says both (hub#1286).
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp} apps turned on · 20 of 20 in your plan`);
      await search(page, 'Tasks');
      await expect(appRow(page, 'task')).toBeVisible();
      expect(await menuApps(page)).toContain('Tasks');
      await snap(page, 'counter', width);

      // Tasks' own screen, visited while on and left behind (as Ionic keeps the pages one came from): the gate below
      // must win over it in the same address.
      await openInside(page, tasksScreen);
      await expect(testid(page, 'task-views')).toBeVisible();
      await openInside(page, '/apps');
      await expect(testid(page, 'apps-counter')).toBeVisible();

      // BASE-F23 — its switch turned off asks with its name; confirmed, Tasks leaves «My apps» and the menu.
      await flipApp(page, 'task');
      const confirm = page.locator('.ep-confirm-dialog').last();
      await expect(confirm).toContainText('Turn off Tasks?');
      await expect(confirm).toContainText('Nothing is deleted');
      await expect(confirm.getByRole('button', { name: 'Turn off' })).toBeInViewport({ ratio: 1 });
      await untilStill(page);
      await page.screenshot({ path: shot(`APP-BASE-ACTIVATION-confirm-off-${width}`) });
      await confirm.getByRole('button', { name: 'Turn off' }).click();
      await expect(appRow(page, 'task')).toHaveCount(0);
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp - 1} apps turned on · 19 of 20 in your plan`);
      await expect.poll(() => menuApps(page), { message: 'the menu follows without a reload' }).not.toContain('Tasks');
      await snap(page, 'off', width);

      // Its screen says why it does not open, and its data is not touched (BASE-F26), opened from inside the Hub (as a
      // link of a notice would), left and opened again, and loaded cold (a bookmark), with no error of the page any way:
      // the gate's page is mounted in Tasks' address, and the outlet looked it up by that address, found none and read
      // `ionPageElement` of nothing (the page that was on screen stayed there, inside the Hub).
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      const apps = page.locator('[data-testid="apps-counter"]');
      await openInside(page, tasksScreen);
      await expect(testid(page, 'app-blocked-missing')).toBeVisible();
      await expect.soft(apps, 'Apps slid out').toBeHidden();
      await openInside(page, '/apps');
      await expect(testid(page, 'apps-counter')).toBeVisible();
      await openInside(page, tasksScreen);
      await expect(testid(page, 'app-blocked-missing')).toBeVisible();
      await expect.soft(apps, 'Apps slid out again').toBeHidden();
      // The page it left, as Ionic brings back any page: not a second copy on every visit.
      await expect(page.locator('[data-testid="app-blocked-missing"]'), 'one page of the gate').toHaveCount(1);
      await page.goto(`${A}${tasksScreen}`);
      await expect(testid(page, 'app-blocked-missing')).toBeVisible();
      await snap(page, 'blocked-screen', width);
      expect(errors, 'no error of the page on the screen of an app turned off').toEqual([]);

      // BASE-F24 — «Add apps»: Tasks is there, «Off», with its name; its switch turned on brings it back to the menu.
      await page.goto(`${A}/apps#all`);
      await search(page, 'Tasks');
      await stateReads(page, 'task', 'Off');
      await flipApp(page, 'task');
      await stateReads(page, 'task', 'Active');
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp} apps turned on · 20 of 20 in your plan`);
      await expect.poll(() => menuApps(page), { message: 'the menu follows without a reload' }).toContain('Tasks');
      await snap(page, 'on-again', width);
      expect(psql("select state || ':' || chosen from base_appactivation where host = 'a' and app = 'task'")).toBe('on:true');
    } finally {
      await context.close();
    }
  });

  test(`a Gratis business with 20 apps chosen cannot turn on the 21st at ${width}`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, viewport, '/apps#all');
    try {
      // 20 apps chosen and on, Website off: what an existing business of Gratis may have, at its limit.
      const listed = await api<{ apps: { id: string }[] }>(context, A, 'GET', '/apps');
      const ids = listed.data.apps.map((app) => app.id).filter((id) => id !== 'website');
      expect(ids.length, 'the deployment has more than 20 apps besides Website').toBeGreaterThan(20);
      const values = [
        ...ids.map((id, index) => `('a', '${id}', 'on', ${index < 20 ? 'true' : 'false'})`),
        "('a', 'website', 'off', false)",
      ];
      // In place of the rows `baseline` put back (every app on).
      await writeApps(
        "delete from base_appactivation where host = 'a'; " +
          'insert into base_appactivation (id, host, app, state, chosen, changed_at) ' +
          `select gen_random_uuid(), v.host, v.app, v.state, v.chosen, now() from (values ${values.join(', ')}) as v(host, app, state, chosen)`,
      );
      await pushPhoto(GRATIS);
      await page.reload();

      // Every app on but Website, 20 of them chosen: the plan's part is at its limit.
      await expect(testid(page, 'apps-counter')).toHaveText(`${ids.length} apps turned on · 20 of 20 in your plan`);
      await search(page, 'Website');
      await stateReads(page, 'website', 'Off');
      await flipApp(page, 'website');

      const notice = testid(page, 'apps-limit');
      await expect(notice).toContainText('You have reached the 20-app limit of your plan. Upgrade your plan or turn one off.');
      const upgrade = notice.locator('[data-testid="apps-limit-upgrade"]');
      await expect(upgrade).toHaveText('Upgrade plan');
      await expect(upgrade).toHaveAttribute('href', new RegExp(`/dashboard/store/plans\\?business=${hubId}$`));
      await stateReads(page, 'website', 'Off');
      expect(psql("select state from base_appactivation where host = 'a' and app = 'website'")).toBe('off');
      await snap(page, 'limit', width);
    } finally {
      await context.close();
    }
  });
}

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F18 — «Activar» in «Añadir apps» an app the business does not use puts it in «Mis apps» and the menu, at ${width}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    const { context, page } = await signedInSpanish(browser, viewport, '/apps#all');
    try {
      // A business that does not use Automations (as one born from a vertical without it): off, not in the menu.
      const off = await api<{ app: string; state: string }>(context, A, 'POST', '/apps/disable', { app: 'flow' });
      expect(off, 'Automations off before the flow').toMatchObject({ status: 200, data: { app: 'flow', state: 'off' } });
      await page.reload();
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp - 1} apps activadas · 19 de 20 de tu plan`);
      await expect(shown(page).locator('[data-testid="apps-row"]').first()).toBeVisible();
      expect(await namesCutShort(page), `every name whole or ending in «…» at ${width}`).toEqual([]);
      expect(await menuApps(page)).not.toContain('Automatizaciones');
      await search(page, 'Automatizaciones');
      await stateReads(page, 'flow', 'Desactivada');

      // It needs no other app: «Activar» turns it on at once, without a question.
      await flipApp(page, 'flow');
      await expect(toastSaying(page, 'Automatizaciones está activada.')).toBeVisible();
      await expect(page.locator('.ep-confirm-dialog:visible')).toHaveCount(0);
      await stateReads(page, 'flow', 'Activa');
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp} apps activadas · 20 de 20 de tu plan`);
      expect(stored('flow')).toBe('on:true');
      await expect.poll(() => menuApps(page), { message: 'the menu follows without a reload' }).toContain('Automatizaciones');

      // «Mis apps» lists it, with «Abrir».
      await page.goto(`${A}/apps`);
      await search(page, 'Automatizaciones');
      await stateReads(page, 'flow', 'Activa');
      await snap(page, 'mine', width);
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-BASE-F18-${width}`) });
    } finally {
      await context.close();
    }
  });

  test(`BASE-F19 BASE-F23 BASE-F24 — «Desactivar» Reservas takes Mesas with it and «Activar» brings both back, naming it, at ${width}${width === 1440 ? ' @smoke' : ''}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    const { context, page } = await signedInSpanish(browser, viewport, '/apps');
    try {
      // Online orders needs Tables too: off, Reservations is the only app on that needs it.
      expect((await api(context, A, 'POST', '/apps/disable', { app: 'online_order' })).status).toBe(200);
      await page.reload();
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp - 1} apps activadas · 19 de 20 de tu plan`);
      expect(await menuApps(page)).toEqual(expect.arrayContaining(['Reservas', 'Mesas']));
      await search(page, 'Reservas');

      // BASE-F23 — the question names the app and what goes off with it: Tables, which only Reservations needed.
      await flipApp(page, 'reservation');
      const askOff = page.locator('.ep-confirm-dialog').last();
      await expect(askOff).toContainText('¿Desactivar Reservas?');
      await expect(askOff).toContainText('Mesas se desactiva con ella: solo la necesitaba Reservas.');
      await expect(askOff).toContainText('No se borra nada: al volver a activarla, tiene sus datos.');
      await expect(askOff.getByRole('button', { name: 'Desactivar' })).toBeInViewport({ ratio: 1 });
      await untilStill(page);
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-BASE-F23-${width}`) });
      await askOff.getByRole('button', { name: 'Desactivar' }).click();
      await expect(toastSaying(page, 'Reservas está desactivada. También se ha desactivado: Mesas.')).toBeVisible();
      await expect(appRow(page, 'reservation')).toHaveCount(0);
      // Both go off (two fewer turned on); only Reservations was chosen (one fewer of the plan's).
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp - 3} apps activadas · 18 de 20 de tu plan`);
      expect([stored('reservation'), stored('table')]).toEqual(['off:false', 'off:false']);
      const both = async () => (await menuApps(page)).filter((name) => name === 'Reservas' || name === 'Mesas');
      await expect.poll(both, { message: 'both leave the menu without a reload' }).toEqual([]);

      // BASE-F19 and BASE-F24 — «Activar» asks first, naming what turns on with it; the notice names it again.
      await page.goto(`${A}/apps#all`);
      await search(page, 'Reservas');
      await stateReads(page, 'reservation', 'Desactivada');
      await flipApp(page, 'reservation');
      const askOn = page.locator('.ep-confirm-dialog').last();
      await expect(askOn).toContainText('¿Activar Reservas?');
      await expect(askOn).toContainText('Reservas necesita Mesas: se activa con ella.');
      await expect(askOn.getByRole('button', { name: 'Activar' })).toBeInViewport({ ratio: 1 });
      await untilStill(page);
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-BASE-F19-${width}`) });
      await askOn.getByRole('button', { name: 'Activar' }).click();
      await expect(toastSaying(page, 'Reservas está activada. También se ha activado: Mesas.')).toBeVisible();
      await stateReads(page, 'reservation', 'Activa');
      await expect(testid(page, 'apps-counter')).toHaveText(`${everyApp - 1} apps activadas · 19 de 20 de tu plan`);
      // Reservations chosen; Tables came along with it, so it does not count.
      expect([stored('reservation'), stored('table')]).toEqual(['on:true', 'on:false']);
      await expect
        .poll(() => menuApps(page), { message: 'both are back in the menu without a reload' })
        .toEqual(expect.arrayContaining(['Reservas', 'Mesas']));
      await snap(page, 'reservations-on-again', width);
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-BASE-F24-${width}`) });
    } finally {
      await context.close();
    }
  });

  test(`BASE-F25 — «Desactivar» Mesas while Reservas needs it changes nothing and says what to turn off first, until closed, at ${width}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    const { context, page } = await signedInSpanish(browser, viewport, '/apps');
    try {
      await search(page, 'Mesas');
      const before = stored('table'); // on, brought along by Reservas (`baseline`)
      expect(before).toBe('on:false');
      await flipApp(page, 'table');

      // No question: it cannot go off. The notice says why and what to do, and stays past a toast's time.
      const refused = testid(page, 'apps-refused');
      await expect(refused).toContainText('No se ha cambiado nada');
      await expect(refused).toContainText('Desactiva antes Pedidos online y Reservas.');
      await expect(page.locator('.ep-confirm-dialog:visible')).toHaveCount(0);
      await page.waitForTimeout(5_500); // longer than the 5 s of an error toast
      await expect(refused).toBeVisible();
      await stateReads(page, 'table', 'Activa');
      expect(stored('table'), 'nothing written').toBe(before);
      await snap(page, 'refused', width);
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-BASE-F25-${width}`) });
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-WORKBOOK-AND-FLOWS-${width}`) });

      // The server says the same if asked anyway: 409, naming the app that needs it.
      const direct = await api<{ error: { code: string; message: string; required_by: string[] } }>(
        context,
        A,
        'POST',
        '/apps/disable',
        { app: 'table' },
      );
      expect(direct.status).toBe(409);
      expect(direct.data.error).toMatchObject({ code: 'base.app_required', message: 'Desactiva antes Pedidos online y Reservas.', required_by: ['online_order', 'reservation'] });
      expect(await menuApps(page)).toContain('Mesas');

      // Closed, it goes; nothing else changed.
      await refused.locator('button.close').click();
      await expect(refused).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
}

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F25 — VeriFactu with a record still to send to the AEAT offers no «Desactivar» and says its reason, at ${width}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    const { context, page } = await signedInSpanish(browser, viewport, '/apps');
    try {
      // A ticket issued through Invoicing: VeriFactu seals its record, «Pending» until the AEAT answers (never here).
      if (issuedIds.size === 0) {
        await ensureIssuer(context);
        const issued = await api<{ id: string; verifactu_status: string | null }>(context, A, 'POST', '/invoice/invoices', {
          series_code: 'TICKET',
          lines: [{ description: 'e2e BASE-F25 veto', quantity: '1', unit_price: 1000, tax_rate: '21' }],
        });
        expect(issued.status, 'Invoicing issues the ticket').toBe(201);
        expect(issued.data.verifactu_status, 'its record is sealed, still to send').toBe('sealed');
        issuedIds.add(issued.data.id);
      }

      await search(page, 'VeriFactu');
      const before = [stored('verifactu'), stored('invoice')]; // VeriFactu chosen, Invoicing along with it (`baseline`)
      expect(before).toEqual(['on:true', 'on:false']);
      // VeriFactu's own reason, in Spanish, on its row, and nothing to press; nothing changed.
      const neverOff = 'VeriFactu no se puede desactivar una vez activada: la ley obliga a que tus facturas sigan llegando a la AEAT.';
      await expectSwitch(page, 'verifactu', { checked: true, disabled: true, note: neverOff });
      await stateReads(page, 'verifactu', 'Activa');
      // The server says the same if asked anyway.
      const direct = await api<{ error: { code: string; message: string; app: string } }>(context, A, 'POST', '/apps/disable', { app: 'verifactu' });
      expect(direct.status).toBe(409);
      expect(direct.data.error).toMatchObject({ code: 'base.app_vetoed', message: neverOff, app: 'verifactu' });
      expect([stored('verifactu'), stored('invoice')], 'nothing written').toEqual(before);
      expect(await menuApps(page)).toEqual(expect.arrayContaining(['VeriFactu', 'Facturación']));
      await snap(page, 'vetoed', width);
      await page.screenshot({ path: shot(`FIX-HUB-BASE-APP-ACTIVATION-BASE-F25-veto-${width}`) });
    } finally {
      await context.close();
    }
  });
}

// hub#997 (part 2): an app the business's country requires — `a` has none, so it is in Spain: Taxes everywhere,
// VeriFactu in Spain — says «Obligatoria en España» next to its state, on or off (BASE-F14, BASE-F16). Taxes on offers
// no «Desactivar» and says base's reason, as the server does when asked directly (BASE-F25), and turning off Sales,
// which it came along with, leaves it on and never names it (BASE-F23). `a` stands here for a business that turned on
// Sales alone: Taxes and Customers came along with it, everything else is off (VeriFactu too).
for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F14 BASE-F23 BASE-F25 — an app mandatory in Spain says so, never goes off and stays on when Sales goes, at ${width}`, async ({ browser }) => {
    await pushPhoto(GRATIS);
    await writeApps(
      [
        "update base_appactivation set state = 'off', chosen = false where host = 'a'",
        "update base_appactivation set state = 'on', chosen = (app = 'sale') where host = 'a' and app in ('sale', 'tax', 'customer')",
      ].join('; '),
    );
    const { context, page } = await signedInSpanish(browser, viewport, '/apps');
    try {
      const mandatory = 'Impuestos es obligatoria para los negocios de España: no se puede desactivar.';
      await search(page, 'Impuestos');
      await expectInOpenedRow(page, appRow(page, 'tax'), (opened) => expect(opened.locator('[data-testid="apps-mandatory"]').first()).toHaveText('Obligatoria en España', ONE_LOOK));
      await stateReads(page, 'tax', 'Activa');
      await expectSwitch(page, 'tax', { checked: true, disabled: true, note: mandatory });
      await snap(page, 'mandatory', width);
      await capture(page, `FIX-HUB-997-MANDATORY-MINE-${width}`);
      // The server says the same if asked anyway, and nothing is written.
      const direct = await api<{ error: { code: string; message: string; app: string } }>(context, A, 'POST', '/apps/disable', { app: 'tax' });
      expect(direct.status).toBe(409);
      expect(direct.data.error).toMatchObject({ code: 'base.app_vetoed', message: mandatory, app: 'tax' });
      expect(stored('tax'), 'nothing written').toBe('on:false');

      // BASE-F23 — «Desactivar» Sales names Customers, which came along only with it, never Taxes, which stays on.
      await search(page, 'Ventas');
      await expect((await openedRow(page, appRow(page, 'sale'))).locator('[data-testid="apps-mandatory"]')).toHaveCount(0);
      await flipApp(page, 'sale');
      const askOff = page.locator('.ep-confirm-dialog').last();
      await expect(askOff).toContainText('Clientes se desactiva con ella: solo la necesitaba Ventas / TPV.');
      await expect(askOff).not.toContainText('Impuestos');
      await askOff.getByRole('button', { name: 'Desactivar' }).click();
      await expect(toastSaying(page, 'Ventas / TPV está desactivada. También se ha desactivado: Clientes.')).toBeVisible();
      expect([stored('sale'), stored('customer'), stored('tax')]).toEqual(['off:false', 'off:false', 'on:false']);
      await search(page, 'Impuestos');
      await stateReads(page, 'tax', 'Activa');

      // BASE-F16 — in «Añadir apps», VeriFactu, off, is labelled too, and can be turned on.
      await page.goto(`${A}/apps#all`);
      await search(page, 'VeriFactu');
      await expectInOpenedRow(page, appRow(page, 'verifactu'), (opened) => expect(opened.locator('[data-testid="apps-mandatory"]').first()).toHaveText('Obligatoria en España', ONE_LOOK));
      await stateReads(page, 'verifactu', 'Desactivada');
      await expectSwitch(page, 'verifactu', { checked: false, disabled: false });
      await snap(page, 'mandatory-off', width);
      await capture(page, `FIX-HUB-997-MANDATORY-ALL-${width}`);
    } finally {
      await context.close();
    }
  });
}

// ── An app whose tables the business's own database lacks is set up first (BASE-F21, F22) ───────────────────────────
// `a` has its own database with every app's tables (`seed_local_hubs`); control's copy of what it has
// (`base_hub.schema_apps`) is told it lacks Printing, so turning Printing on goes through the whole path of a business
// whose database does not have it: the Hub answers 202 «creating», the run's worker (`run_worker --databases-only`) makes
// its tables (`ensure_schema`, a no-op on tables already there: the DDL itself is pytest's, on real databases) and turns
// it on, and the screen and the topbar's «My apps» follow without reloading. «Turning on…» and «Could not turn on» are
// written on the row (the worker set off, or a failure as it leaves it) so each is seen and captured whatever the
// worker's tick; «Retry» goes through the API and the worker again. Each step is captured at each width.

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  const width = Number(label);

  test(`BASE-F21 BASE-F22 — an app the business's database lacks is set up, then on, live, at ${width}`, async ({ browser }) => {
    test.setTimeout(180_000);
    await printingNotMadeYet();
    const { context, page } = await signedIn(browser, viewport, '/apps#all');
    try {
      await search(page, 'Printing');
      // Its state, in the row or, on a phone, under it (the row is opened again after each reload).
      const state = shown(page)
        .locator(`[data-testid="apps-row"][data-id="${PRINTING}"] [data-testid="apps-state"], [id$="-${PRINTING}-detail"] [data-testid="apps-state"]`)
        .first();
      await openedRow(page, appRow(page, PRINTING));
      await expect(state).toHaveText('Off');

      // «Turn on»: 202 «creating», and the toast says it is being set up.
      const answered = page.waitForResponse((response) => response.url().endsWith('/api/apps/enable'));
      await flipApp(page, PRINTING);
      const response = await answered;
      expect([response.status(), (await response.json()).state]).toEqual([202, 'creating']);
      await expect(toastSaying(page, 'Turning on Printing… It will be ready in a moment.')).toBeVisible();

      // The worker sets it up and turns it on: the row and the topbar's «My apps» follow without a reload.
      await expect(state).toHaveText('Active', { timeout: SET_UP_MS });
      expect(stored(PRINTING)).toBe('on:true');
      expect(psql(`select schema_apps ? '${PRINTING}' from base_hub where slug = 'a'`)).toBe('t');
      // The menu is the session's: AppsFollower reads it again when the live list changes, a moment after.
      await expect.poll(() => menuApps(page), { timeout: SET_UP_MS }).toContain('Printing');
      await snap(page, 'S3-on', width);

      // «Turning on…», as the worker leaves it: no «Open», its switch waiting on, and «Turn off» in «⋮» to change its mind.
      await writeApps(
        `update base_appactivation set state = 'creating', next_attempt_at = now() + interval '10 minutes' ` +
          `where host = 'a' and app = '${PRINTING}'`,
      );
      await page.reload();
      await search(page, 'Printing');
      await openedRow(page, appRow(page, PRINTING));
      await expect(state).toHaveText('Turning on…');
      await expectSwitch(page, PRINTING, { checked: true, disabled: true });
      await expect(testid(page, `apps-row-${PRINTING}-menu`)).toBeVisible();
      await expect(testid(page, `apps-row-${PRINTING}-open`)).toHaveCount(0);
      await snap(page, 'S3-creating', width);

      // Its time comes: the worker turns it on and the screen says so, live.
      psql(`update base_appactivation set next_attempt_at = null where host = 'a' and app = '${PRINTING}'`);
      ring();
      await expect(state).toHaveText('Active', { timeout: SET_UP_MS });

      // «Could not turn on», as a failure leaves the row: «Retry» sets it up again through the worker.
      await writeApps(
        `update base_appactivation set state = 'failed', attempts = 1, last_error = 'schema_failed: e2e', ` +
          `next_attempt_at = now() + interval '1 hour' where host = 'a' and app = '${PRINTING}'`,
      );
      await page.reload();
      await search(page, 'Printing');
      await openedRow(page, appRow(page, PRINTING));
      await expect(state).toHaveText('Could not turn on');
      await snap(page, 'S3-failed', width);
      const retried = page.waitForResponse((answer) => answer.url().endsWith('/api/apps/retry'));
      await testid(page, `apps-row-${PRINTING}-retry`).click();
      expect((await retried).status()).toBe(202);
      await expect(toastSaying(page, 'Turning on Printing… It will be ready in a moment.')).toBeVisible();
      await expect(state).toHaveText('Active', { timeout: SET_UP_MS });
      expect(psql(`select attempts || ':' || last_error from base_appactivation where host = 'a' and app = '${PRINTING}'`)).toBe(
        '0:',
      );
    } finally {
      await context.close();
      schemaBack();
    }
  });
}
