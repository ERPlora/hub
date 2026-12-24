// Printing → Printers in Chrome (PRINTING-F01, F02, F03, F04, F05, F19, F23, F25, F27, F28; apps/printing/WORKBOOK.md): the owner
// adds a network printer through its window, sends it a test page (it waits in the queue, and the summary says
// so and names the printer each role prints on), the device fails it (the printer shows «With errors» and its
// last error), the owner changes its role and deactivates it; «Search printers» says a browser cannot look,
// and inside the app (its bridge answered by the test: no network scan here) opens «New printer» filled in with
// what the device found, and from it sets up a network printer at its factory address, which comes back at a new one and
// opens «New printer» filled in, and gives a WiFi printer the business's WiFi, with the printer's own details
// corrected by hand, which the window tells step by step before «New printer» opens filled in, and an Epson WiFi with
// the printer's own password; the employee sees the printers and tests, without adding or editing. The owner tests
// the cash drawer from the printer's row, and from its window's folded «Advanced» prints the lettered test, picks the
// line that shows € right and then «None of them», back to an image. Screenshots of every flow in the three viewports.
// The printers and jobs made here are deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { shown, testid } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { settled } from './still';
import { dialog, fill, pick } from './inventory-helpers';
import {
  addFirstFound,
  claim,
  editPrinter,
  fail,
  fleetShots,
  flowShots,
  forgetDevices,
  printersReady,
  setUpOnWifi,
  wifiSetupApp,
  type WithWifiApp,
} from './printing-helpers';
import { shots, stamp } from './sale-helpers';
import { offersRowAction, rowAction, rowActionIcon } from './service-helpers';
import { toastSaying } from './toast-helpers';

// One printer goes through every test, in order: a failure stops the rest instead of a new worker's names.
test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const TILL = `e2e Till ${RUN}`;
const FOUND = `e2e Found ${RUN}`;
const FOUND_ADDRESS = '192.168.77.21';
const SET_UP = `e2e Iggual ${RUN}`;
const SET_UP_ADDRESS = '192.168.77.174';
const ON_WIFI = `e2e Iggual WiFi ${RUN}`;
const ON_WIFI_ADDRESS = '192.168.77.175';
const WIFI_PASSWORD = `e2e key ${RUN}`;
const PRINTER_KEY = `e2e printer key ${RUN}`;
const ON_EPSON = `e2e Epson WiFi ${RUN}`;
const ON_EPSON_ADDRESS = '192.168.77.176';
const EPSON_KEY = `e2e epson key ${RUN}`;
/** The device the API plays (PRINTING-F18): the owner's first claim from it sets it up. */
const DEVICE = `e2e printers device ${RUN}`;

interface Printer {
  id: string;
  name: string;
  usage: string;
  is_active: boolean;
  target: string;
  last_error: string;
}

interface Usage {
  usage: string;
  prints_on: string | null;
}

interface Profile {
  print_mode: string;
  encoding: string;
  code_table: number | null;
}

test.afterAll(() => {
  psql(`delete from printing_printjob where printer_id in (select id from printing_printer where name like 'e2e %')`);
  // The test page is named after its printer: once «Till» became a kitchen printer (PRINTING-F04), its pending
  // test page went back to the receipt queue with no printer, out of reach of the line above.
  psql(`delete from printing_printjob where reference in ('${TILL}', '${FOUND}')`);
  // Only the defaults that point at this spec's printers: the hub's own choices stay as they were.
  for (const column of ['receipt_printer_id', 'kitchen_printer_id', 'bar_printer_id', 'label_printer_id']) {
    psql(`update printing_settings set ${column} = null where ${column} in (select id from printing_printer where name like 'e2e %')`);
  }
  forgetDevices('e2e %', { ids: [DEVICE] });
  psql(`delete from printing_printer where name like 'e2e %'`);
  // Nothing of this run stays in the queue: the next spec's device would take it as its own.
  expect(psql(`select count(*) from printing_printjob where reference in ('${TILL}', '${FOUND}')`)).toBe('0');
});

async function jobsReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=printing-jobs-row], [data-testid=printing-jobs-empty]').first().waitFor({ state: 'visible' });
}

async function byName(context: BrowserContext, name: string): Promise<Printer> {
  const listed = await api<{ rows: Printer[] }>(context, A, 'GET', `/printing/printers?search=${encodeURIComponent(name)}`);
  return listed.data.rows.find((p) => p.name === name)!;
}

/** The WiFi set-up of «Search printers», inside the app, with `brand` chosen: it offers the business's WiFi. */
async function wifiSetUp(page: Page, brand: string): Promise<Locator> {
  await login(page, A, '/printing/printers');
  return setUpOnWifi(page, brand);
}

async function printsOn(context: BrowserContext, usage: string): Promise<string | null> {
  const summary = await api<{ usages: Usage[] }>(context, A, 'GET', '/printing/jobs/summary');
  expect(summary.status, JSON.stringify(summary.data)).toBe(200);
  return summary.data.usages.find((u) => u.usage === usage)?.prints_on ?? null;
}

test('PRINTING-F03, F05, F01: the owner adds a network printer and sends it a test page', async ({ page, context }) => {
  await login(page, A, '/printing/printers');
  await printersReady(page);
  await expect(shown(page).locator('[data-testid=printing-summary-heading]')).toBeVisible();
  // In a browser the note speaks of the browser: it cannot reach a printer by itself.
  await expect(shown(page).locator('[data-testid=printing-printers-app-note]')).toContainText(/browser|navegador/);
  await shown(page).locator('[data-testid=printing-printers-add]').click();
  const modal = dialog(page, 'printing-printer');
  await expect(modal).toBeVisible();
  await fill(modal, 'printing-printer-name', TILL);
  const addressError = modal.locator('[data-testid=printing-printer-address] .error-text');
  await fill(modal, 'printing-printer-address', '300.1.1.1');
  await modal.locator('[data-testid=printing-printer-submit]').click();
  await expect(addressError).toHaveText(/Type a valid IP or network name|Escribe una IP o un nombre de red válidos/);
  await flowShots(page, 'PRINTING-F03-mistyped-ip', async () => {
    await expect(addressError).toBeVisible();
  });
  expect(await byName(context, TILL)).toBeUndefined();
  await fill(modal, 'printing-printer-address', '192.168.1.50');
  await expect(addressError).toBeHidden();
  await flowShots(page, 'PRINTING-F03', async () => {
    await expect(modal.locator('[data-testid=printing-printer-submit]')).toBeVisible();
  });
  await modal.locator('[data-testid=printing-printer-submit]').click();
  await expect(modal).toBeHidden();
  const row = shown(page).locator('[data-testid=printing-printers-row]').filter({ hasText: TILL });
  await expect(row).toContainText('192.168.1.50:9100');
  const till = await byName(context, TILL);
  expect(till.target).toBe('network:192.168.1.50:9100');

  await rowAction(page, 'printing-printers', till.id, 'test');
  await expect.poll(async () => (await api<{ total: number }>(context, A, 'GET', `/printing/jobs?printer_id=${till.id}`)).data.total).toBe(1);
  // The summary is live: the receipt role now has a job waiting, and its card names the printer it prints
  // on — the one the server says, the default or else the first active receipt printer.
  const receipt = shown(page).locator('[data-testid=printing-summary-card-receipt]');
  await expect(receipt).toContainText(/Waiting: \d+|En cola: \d+/);
  const on = await printsOn(context, 'receipt');
  expect(on).not.toBeNull();
  await expect(shown(page).locator('[data-testid=printing-summary-prints-on-receipt]')).toHaveText(new RegExp(`(Prints on|Imprime en): ${on!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.`));
  await shots(page, 'printing-printers', printersReady);
  await flowShots(page, 'PRINTING-F01', async (p) => {
    await expect(shown(p).locator('[data-testid=printing-summary-prints-on-receipt]')).toBeVisible();
  });

  // The test page is a job of the queue like any other: «Test page», on this printer.
  await login(page, A, '/printing/jobs');
  await jobsReady(page);
  const sheet = shown(page).locator('[data-testid=printing-jobs-row]').filter({ hasText: /Test page|Hoja de prueba/ }).filter({ hasText: TILL });
  await expect(sheet).toHaveCount(1);
  await expect(sheet).toContainText(/Pending|Pendiente/);
  await flowShots(page, 'PRINTING-F05', async (p) => {
    await expect(shown(p).locator('[data-testid=printing-jobs-row]').filter({ hasText: TILL }).first()).toBeVisible();
  });
});

test('PRINTING-F19: a printer whose job did not come out says so, with its last error', async ({ page, context }) => {
  await login(page, A, '/printing/printers');
  const till = await byName(context, TILL);
  // The device's side (base's /ws/print, by the API): it takes the test page and says it did not print.
  const job = await claim(context, till.id, DEVICE);
  expect(job).not.toBeNull();
  await fail(context, job!, 'paper out', DEVICE);
  expect((await byName(context, TILL)).last_error).toBe('paper out');

  await printersReady(page);
  const state = shown(page).locator(`[data-testid=printing-printers-state-${till.id}]`).first();
  await expect(state).toContainText(/With errors|Con errores/);
  await expect(state).toContainText(/Last error: paper out|Último error: paper out/);
  await flowShots(page, 'PRINTING-F19', async (p) => {
    await expect(shown(p).locator(`[data-testid=printing-printers-state-${till.id}]`).first()).toBeVisible();
  });
});

test('PRINTING-F04: the owner gives the printer another role and deactivates it', async ({ page, context }) => {
  await login(page, A, '/printing/printers');
  const till = await byName(context, TILL);
  const modal = await editPrinter(page, till.id);
  await pick(page, modal.locator('[data-testid=printing-printer-usage]'), /Kitchen|Cocina/);
  await flowShots(page, 'PRINTING-F04', async () => {
    await expect(modal.locator('[data-testid=printing-printer-usage]')).toBeVisible();
  });
  await modal.locator('[data-testid=printing-printer-submit]').click();
  await expect(modal).toBeHidden();
  await expect.poll(async () => (await byName(context, TILL)).usage).toBe('kitchen');
  await rowAction(page, 'printing-printers', till.id, 'toggle');
  await expect.poll(async () => (await byName(context, TILL)).is_active).toBe(false);
  await expect(shown(page).locator(`[data-testid=printing-printers-state-${till.id}]`).first()).toContainText(/Inactive|Inactiva/);
  await rowAction(page, 'printing-printers', till.id, 'toggle');
  await expect.poll(async () => (await byName(context, TILL)).is_active).toBe(true);
});

test('PRINTING-F02: in a browser «Search printers» says it cannot look, and adding by address stays', async ({ page }) => {
  await login(page, A, '/printing/printers');
  await printersReady(page);
  // The search sits in the table's bar, right after the «+».
  await shown(page).locator('[data-testid=printing-printers-add] + [data-testid=printing-printers-primary-action]').click();
  const modal = dialog(page, 'printing-discover');
  await expect(modal.locator('[data-testid=printing-discover-browser]')).toBeVisible();
  await expect(modal.locator('[data-testid=printing-discover-again]')).toHaveCount(0);
  await modal.locator('[data-testid=printing-discover-submit]').click();
  const form = dialog(page, 'printing-printer');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=printing-printer-name] input')).toHaveValue('');
});

test('PRINTING-F02: inside the app «Search printers» lists what the device found and adds it filled in', async ({ page, context }) => {
  // The app's bridge (ERPlora/app `erplora_discover_printers`), answered here: one receipt printer on the
  // network and one office printer (IPP, no ESC/POS) that cannot be added. Any other command is refused.
  await context.addInitScript(
    ({ name, address }) => {
      const invoke = (command: string) =>
        command === 'erplora_discover_printers'
          ? Promise.resolve({
              status: 'scanned',
              printers: [
                { id: `network:${address}:9100`, name, type: 'network', paper_width: 80 },
                { id: 'network:192.168.77.40:631', name: 'Office laser', type: 'network', category: 'a4' },
              ],
            })
          : Promise.reject('unknown_command');
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke } };
    },
    { name: FOUND, address: FOUND_ADDRESS },
  );
  await login(page, A, '/printing/printers');
  await printersReady(page);
  // Inside the app nobody is told about a browser.
  await expect(shown(page).locator('[data-testid=printing-printers-app-note]')).not.toContainText(/browser|navegador/);
  await shown(page).locator('[data-testid=printing-printers-primary-action]').click();
  const modal = dialog(page, 'printing-discover');
  await expect(modal.locator('[data-testid=printing-discover-row]')).toHaveCount(1);
  await expect(modal.locator('[data-testid=printing-discover-row]')).toContainText(FOUND);
  await expect(modal.locator('[data-testid=printing-discover-row]')).toContainText(`${FOUND_ADDRESS}:9100`);
  await flowShots(page, 'PRINTING-F02', async () => {
    await expect(modal.locator('[data-testid=printing-discover-row-0-add]')).toBeVisible();
  });
  const form = await addFirstFound(page, modal);
  await expect(form.locator('[data-testid=printing-printer-name] input')).toHaveValue(FOUND);
  await expect(form.locator('[data-testid=printing-printer-address] input')).toHaveValue(FOUND_ADDRESS);
  await form.locator('[data-testid=printing-printer-submit]').click();
  await expect(form).toBeHidden();
  await expect.poll(async () => (await byName(context, FOUND))?.target).toBe(`network:${FOUND_ADDRESS}:9100`);

  // Searching again: the business already has it.
  await shown(page).locator('[data-testid=printing-printers-primary-action]').click();
  await expect(modal.locator('[data-testid=printing-discover-row-0-added]')).toBeVisible();
  await expect(modal.locator('[data-testid=printing-discover-row-0-add]')).toHaveCount(0);
});

test('PRINTING-F25: inside the app a new network printer is switched to automatic and opens «New printer» filled in', async ({ page, context }) => {
  // The app's set-up commands (ERPlora/app `discovery::setup`), answered here: an Iggual at its factory address,
  // which the search cannot see, comes back at the address the router gives it.
  await context.addInitScript((address) => {
    const answers: Record<string, unknown> = {
      erplora_discover_printers: { status: 'scanned', printers: [] },
      erplora_printer_setup_brands: [{ id: 'iggual', name: 'Iggual' }],
      erplora_find_printers_to_set_up: [{ mac: '00:52:2C:AA:32:C5', ip: '192.168.1.100', automatic: false }],
      erplora_set_up_network_printer: { id: `network:${address}:9100`, name: `Iggual (${address})`, type: 'network', paper_width: 80 },
    };
    const invoke = (command: string) => (command in answers ? Promise.resolve(answers[command]) : Promise.reject('unknown_command'));
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke } };
  }, SET_UP_ADDRESS);
  await login(page, A, '/printing/printers');
  await printersReady(page);
  await shown(page).locator('[data-testid=printing-printers-primary-action]').click();
  const discover = dialog(page, 'printing-discover');
  await expect(discover.locator('[data-testid=printing-discover-empty]')).toBeVisible();
  await fleetShots(page, 'APP-PRINTING-F25-search', async () => {
    await expect(discover.locator('[data-testid=printing-discover-set-up]')).toBeVisible();
  });
  await discover.locator('[data-testid=printing-discover-set-up]').click();
  const setup = dialog(page, 'printing-setup');
  await expect(setup.locator('[data-testid=printing-setup-row]')).toContainText('Iggual · 192.168.1.100');
  await expect(setup.locator('[data-testid=printing-setup-row]')).toContainText('00:52:2C:AA:32:C5');
  await fleetShots(page, 'APP-PRINTING-F25-setup', async () => {
    await expect(setup.locator('[data-testid=printing-setup-row-0-setup]')).toBeVisible();
  });
  await setup.locator('[data-testid=printing-setup-row-0-setup]').click();
  await expect(toastSaying(page, new RegExp(`(Printer ready at|Impresora lista en) ${SET_UP_ADDRESS}`))).toBeVisible();
  const form = dialog(page, 'printing-printer');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=printing-printer-name] input')).toHaveValue(`Iggual (${SET_UP_ADDRESS})`);
  await expect(form.locator('[data-testid=printing-printer-address] input')).toHaveValue(SET_UP_ADDRESS);
  await fill(form, 'printing-printer-name', SET_UP);
  await form.locator('[data-testid=printing-printer-submit]').click();
  await expect(form).toBeHidden();
  await expect.poll(async () => (await byName(context, SET_UP))?.target).toBe(`network:${SET_UP_ADDRESS}:9100`);
});

test('PRINTING-F27: inside the app a WiFi printer out of the box takes the business’s WiFi and opens «New printer» filled in', async ({ page, context }) => {
  // The app's WiFi set-up (ERPlora/app `discovery::setup`), answered here: the first try does not reach the
  // printer; the second, with the printer's own details the person corrected, tells its steps on the channel when
  // the test says so, and finds the printer on the business's WiFi. What the app was asked is kept on the window to
  // check the passwords went there.
  await wifiSetupApp(context, {
    brands: [{ id: 'iggual', name: 'Iggual' }, { id: 'iggual_wifi', name: 'Iggual WiFi', wifi: true }],
    name: `Iggual WiFi (${ON_WIFI_ADDRESS})`,
    address: ON_WIFI_ADDRESS,
    refuseFirst: 'printer_network_unavailable',
  });
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));

  const setup = await wifiSetUp(page, 'Iggual WiFi');
  await expect(setup.locator('[data-testid=printing-setup-row]')).toHaveCount(0);
  await expect(setup.locator('[data-testid=printing-setup-details]')).toBeVisible();
  await setup.locator('[data-testid=printing-setup-submit]').click();
  await expect(setup.locator('[data-testid=printing-setup-password]')).toHaveClass(/ion-invalid/);
  await fill(setup, 'printing-setup-password', WIFI_PASSWORD);
  await fleetShots(page, 'APP-PRINTING-F27-form', async () => {
    await expect(setup.locator('[data-testid=printing-setup-submit]')).toHaveJSProperty('disabled', false);
  });

  await setup.locator('[data-testid=printing-setup-submit]').click();
  const unavailable = setup.locator('[data-testid=printing-setup-network-unavailable]');
  await expect(unavailable).toContainText(/The tablet could not connect to the printer|La tableta no se ha podido conectar a la impresora/);
  await expect(unavailable.locator('ol > li')).toHaveCount(5);
  await expect(unavailable).toContainText('FEED');
  await fleetShots(page, 'APP-PRINTING-F27-unreachable', async () => {
    await expect(setup.locator('[data-testid=printing-setup-submit]')).toHaveJSProperty('disabled', false);
  });

  // The printer's own details, as they come from the factory, corrected with what its sheet says.
  await setup.locator('[data-testid=printing-setup-details]').click();
  await expect(setup.locator('[data-testid=printing-setup-printer-ssid] input')).toHaveValue('Printer');
  await expect(setup.locator('[data-testid=printing-setup-printer-password] input')).toHaveValue('');
  await expect(setup.locator('[data-testid=printing-setup-printer-address] input')).toHaveValue('10.10.100.254');
  await fill(setup, 'printing-setup-printer-ssid', 'HF-A11');
  await fill(setup, 'printing-setup-printer-password', PRINTER_KEY);
  await fleetShots(page, 'APP-PRINTING-F27-details', async () => {
    await expect(setup.locator('[data-testid=printing-setup-details-hint]')).toBeVisible();
  });

  await setup.locator('[data-testid=printing-setup-submit]').click();
  const working = setup.locator('[data-testid=printing-setup-working]');
  await expect(working).toHaveText(/Connecting to the printer|Conectando con la impresora/);
  await fleetShots(page, 'APP-PRINTING-F27-connecting', async () => {
    await expect(working).toBeVisible();
  });
  await page.evaluate(() => (window as unknown as WithWifiApp).e2eWifiApp.step('searching'));
  await expect(working).toHaveText(/Waiting for the printer on the business's WiFi|Esperando a la impresora en la WiFi del negocio/);
  expect(await page.evaluate(() => (window as unknown as WithWifiApp).e2eWifiApp.asked)).toEqual([
    { brand: 'iggual_wifi', ssid: 'e2e Bar WiFi', password: WIFI_PASSWORD },
    // Only what was changed: the app still reads the printer's address from its network.
    { brand: 'iggual_wifi', ssid: 'e2e Bar WiFi', password: WIFI_PASSWORD, printer: { ssid: 'HF-A11', password: PRINTER_KEY } },
  ]);
  await page.evaluate(() => (window as unknown as WithWifiApp).e2eWifiApp.done());

  await expect(toastSaying(page, new RegExp(`(Printer ready at|Impresora lista en) ${ON_WIFI_ADDRESS}`))).toBeVisible();
  const form = dialog(page, 'printing-printer');
  await expect(form.locator('[data-testid=printing-printer-name] input')).toHaveValue(`Iggual WiFi (${ON_WIFI_ADDRESS})`);
  await expect(form.locator('[data-testid=printing-printer-address] input')).toHaveValue(ON_WIFI_ADDRESS);
  await fill(form, 'printing-printer-name', ON_WIFI);
  await form.locator('[data-testid=printing-printer-submit]').click();
  await expect(form).toBeHidden();
  await expect.poll(async () => (await byName(context, ON_WIFI))?.target).toBe(`network:${ON_WIFI_ADDRESS}:9100`);
  // The passwords only went to the app: never to the server, nor kept in the browser.
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  for (const key of [WIFI_PASSWORD, PRINTER_KEY]) {
    expect(sent.join('\n')).not.toContain(key);
    expect(kept).not.toContain(key);
  }
});

test('PRINTING-F28: inside the app an Epson WiFi takes the business’s WiFi with the printer’s password', async ({ page, context }) => {
  // The app's Epson set-up, answered here: it tells its steps when the test says so and finds the printer on the
  // business's WiFi, with no MAC for it.
  const epson = { id: 'epson_wifi', name: 'Epson WiFi', wifi: true, needs_printer_password: true };
  const brands = [{ id: 'iggual', name: 'Iggual' }, { id: 'xprinter', name: 'Xprinter' }, epson];
  await wifiSetupApp(context, { brands, name: `Epson WiFi (${ON_EPSON_ADDRESS})`, address: ON_EPSON_ADDRESS });
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  const setup = await wifiSetUp(page, 'Epson WiFi');
  await expect(setup.locator('[data-testid=printing-setup-details]')).toBeVisible();
  await fill(setup, 'printing-setup-password', WIFI_PASSWORD);
  await setup.locator('[data-testid=printing-setup-submit]').click();
  await expect(setup.locator('[data-testid=printing-setup-printer-key]')).toHaveClass(/ion-invalid/);
  await fill(setup, 'printing-setup-printer-key', EPSON_KEY);
  await fleetShots(page, 'APP-PRINTING-F28-form', async () => {
    await expect(setup.locator('[data-testid=printing-setup-submit]')).toHaveJSProperty('disabled', false);
  });
  await setup.locator('[data-testid=printing-setup-submit]').click();
  const working = setup.locator('[data-testid=printing-setup-working]');
  await expect(working).toHaveText(/Connecting to the printer|Conectando con la impresora/);
  await page.evaluate(() => (window as unknown as WithWifiApp).e2eWifiApp.step('searching'));
  await expect(working).toHaveText(/Waiting for the printer|Esperando a la impresora/);
  expect(await page.evaluate(() => (window as unknown as WithWifiApp).e2eWifiApp.asked)).toEqual([
    { brand: 'epson_wifi', ssid: 'e2e Bar WiFi', password: WIFI_PASSWORD, printer: { password: EPSON_KEY } },
  ]);
  await page.evaluate(() => (window as unknown as WithWifiApp).e2eWifiApp.done());
  const form = dialog(page, 'printing-printer');
  await expect(form.locator('[data-testid=printing-printer-address] input')).toHaveValue(ON_EPSON_ADDRESS);
  await fill(form, 'printing-printer-name', ON_EPSON);
  await form.locator('[data-testid=printing-printer-submit]').click();
  await expect(form).toBeHidden();
  await expect.poll(async () => (await byName(context, ON_EPSON))?.target).toBe(`network:${ON_EPSON_ADDRESS}:9100`);
  for (const key of [WIFI_PASSWORD, EPSON_KEY]) expect(sent.join('\n')).not.toContain(key);
});

test('PRINTING-F03: the employee does not open the printers: «No access» by their address, with no add', async ({ page }) => {
  await login(page, A, '/printing/printers', EMPLOYEE);
  // Not in an employee's menu (BASE-F118): the till prints without opening them.
  await expect(testid(page, 'no-access')).toBeVisible();
  await expect(shown(page).locator('[data-testid=printing-printers-add]')).toHaveCount(0);
  await expect(shown(page).locator('[data-testid=printing-printers-primary-action]')).toHaveCount(0);
});

test('PRINTING-F23: the owner tests the cash drawer from the printer’s row', async ({ page, context }) => {
  await login(page, A, '/printing/printers');
  const till = await byName(context, TILL);
  await printersReady(page);
  // A row shows two buttons at most: the drawer test is one of them or an entry of its «⋮», with its icon and text.
  expect(await offersRowAction(page, 'printing-printers', till.id, 'testDrawer')).toBe(true);
  // Read in its «⋮», the menu stays open for its shot.
  if ((await rowActionIcon(page, 'printing-printers', till.id, 'testDrawer', 'material-symbols:point-of-sale')) === 'in «⋮»') {
    const rowMenu = page.locator('ion-popover.data-table__row-menu').last();
    await rowMenu.waitFor({ state: 'visible' });
    await expect(rowMenu.locator(`[data-testid=printing-printers-row-${till.id}-testDrawer]`)).toContainText(/Test the drawer|Probar el cajón/);
    await settled(page);
    await capture(page, 'APP-PRINTING-PRINTING-F23-row-menu');
    await page.keyboard.press('Escape');
    await rowMenu.waitFor({ state: 'hidden' });
  }
  await rowAction(page, 'printing-printers', till.id, 'testDrawer');
  await expect(toastSaying(page, new RegExp(`(Drawer test sent to the queue of|Prueba del cajón enviada a la cola de) ${TILL}`))).toBeVisible();
  const jobs = async () => (await api<{ rows: { kind: string }[] }>(context, A, 'GET', `/printing/jobs?printer_id=${till.id}`)).data.rows;
  await expect.poll(async () => (await jobs()).filter((job) => job.kind === 'drawer').length).toBe(1);
  await flowShots(page, 'PRINTING-F23', async (p) => {
    await expect(shown(p).locator('[data-testid=printing-printers-row]').filter({ hasText: TILL }).first()).toBeVisible();
  });
});

test('PRINTING-F05, F03: «Advanced» is folded; the lettered test asks which line shows € right, and the one picked is saved', async ({ page, context }) => {
  await login(page, A, '/printing/printers');
  const till = await byName(context, TILL);
  const modal = await editPrinter(page, till.id);
  // Every printer prints as an image: no mode nor character set in sight, the cut is.
  await expect(modal.locator('[data-testid=printing-printer-auto-cut]')).toBeVisible();
  await expect(modal.locator('[data-testid=printing-printer-print-mode]')).toBeHidden();
  await expect(modal.locator('[data-testid=printing-printer-paper-hint]')).toContainText('58 mm: 32');
  // Each shot scrolls the window to what it shows: on a phone the end of the form is below the fold.
  await flowShots(page, 'PRINTING-F03-window', async () => {
    await modal.locator('[data-testid=printing-printer-advanced-summary]').scrollIntoViewIfNeeded();
    await expect(modal.locator('[data-testid=printing-printer-advanced-summary]')).toBeVisible();
  });
  await modal.locator('[data-testid=printing-printer-advanced-summary]').click();
  await expect(modal.locator('[data-testid=printing-printer-print-mode]')).toBeVisible();
  await expect(modal.locator('[data-testid=printing-printer-advanced-hint]')).toBeVisible();
  await flowShots(page, 'PRINTING-F03-advanced', async () => {
    await modal.locator('[data-testid=printing-probe-run]').scrollIntoViewIfNeeded();
    await expect(modal.locator('[data-testid=printing-probe-run]')).toBeVisible();
  });

  await modal.locator('[data-testid=printing-probe-run]').click();
  await expect(toastSaying(page, /Lettered test sent to the queue of|Prueba por letras enviada a la cola de/)).toBeVisible();
  const question = modal.locator('[data-testid=printing-probe-question]');
  await expect(question).toBeVisible();
  await expect(question.locator('[data-testid^=printing-probe-line-]')).toHaveText([/Line A|Línea A/, /Line B|Línea B/, /Line C|Línea C/, /Line D|Línea D/, /Line E|Línea E/]);
  await flowShots(page, 'PRINTING-F05-lettered', async () => {
    await question.scrollIntoViewIfNeeded();
    await expect(question).toBeVisible();
  });
  await question.locator('[data-testid=printing-probe-line-B]').click();
  await expect(toastSaying(page, /The printer prints as text with line B|La impresora imprime en texto con la línea B/)).toBeVisible();
  await expect(question).toBeHidden();
  await expect.poll(async () => {
    const saved = (await byName(context, TILL)) as Printer & Profile;
    return [saved.print_mode, saved.encoding, saved.code_table];
  }).toEqual(['text', 'cp1252', 16]);
  // The window shows what was saved, and closes without asking about it.
  const printMode = modal.locator('[data-testid=printing-printer-print-mode]');
  await expect.poll(() => printMode.evaluate((el) => (el as HTMLElement & { value?: string }).value)).toBe('text');
  // «None of them» puts it back to printing as an image, also after a line was picked.
  await modal.locator('[data-testid=printing-probe-run]').click();
  await question.locator('[data-testid=printing-probe-none]').click();
  await expect(toastSaying(page, /The printer prints as an image|La impresora imprime como imagen/)).toBeVisible();
  await expect.poll(async () => ((await byName(context, TILL)) as Printer & Profile).print_mode).toBe('graphic');
  await fleetShots(page, 'APP-PRINTING-F05-none', async () => {
    await printMode.scrollIntoViewIfNeeded();
    await expect.poll(() => printMode.evaluate((el) => (el as HTMLElement & { value?: string }).value)).toBe('graphic');
  });
  await modal.locator('[data-testid=printing-printer-cancel]').click();
  await expect(modal).toBeHidden();
});
