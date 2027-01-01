// Helpers of the printing specs (apps/printing/WORKBOOK.md): the screenshots of a flow in the three sizes the
// migration asks for (`APP-PRINTING-<KEY>-390`, `-834`, `-1440` in `.artifacts/`), the device's side of the
// queue by the API (claim, then confirm or fail: what `/ws/print` will do for the app of the device), the device's print
// host saying it is there (its hello on `/ws/print`), the hub's pages as the installed app (only there does Devices set
// a device up) and letting go of the devices a spec printed from (PRINTING-F18: the owner's claim sets the device up).
// Also the two browsers of a spec about the plan's cap of devices (BASE-F57): the owner entering on one of their own,
// a device setting itself up to print and whether a browser still has its session.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { OWNER } from './saas-sign-in';
import { A } from './stack';
import { painted, settled } from './still';
import { dropPlanFromPhoto, restorePhotoFrom } from './business';
import { dialog, pick } from './inventory-helpers';
import { rowAction } from './service-helpers';

/** What a screen says of a paper that waits in `printer`'s queue because no device prints that printer now. */
export const waitsIn = (printer: string): string =>
  `In ${printer}'s queue, but no device is printing now: it comes out once the one next to that printer is on and set up in Printing › Devices.`;

/** Printing → Printers is painted: its printers, or its empty list. */
export async function printersReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=printing-printers-row], [data-testid=printing-printers-empty]').first().waitFor({ state: 'visible' });
}

/** On Printing → Printers, the window of the printer `id`, opened with «Edit» on its row. */
export async function editPrinter(page: Page, id: string): Promise<Locator> {
  await printersReady(page);
  await rowAction(page, 'printing-printers', id, 'edit');
  const modal = dialog(page, 'printing-printer');
  await expect(modal).toBeVisible();
  return modal;
}

/** «Add» on the first printer «Search printers» (`modal`) found: the «New printer» window it opens, filled in with it. */
export async function addFirstFound(page: Page, modal: Locator): Promise<Locator> {
  await modal.locator('[data-testid=printing-discover-row-0-add]').click();
  const form = dialog(page, 'printing-printer');
  await expect(form).toBeVisible();
  return form;
}

/** Phone, tablet and desktop: 390×844, 834×1112 and 1440×900. */
export const FLOW_VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
] as const;

/** Screenshots of `key` (a flow, `PRINTING-F01`) in the three sizes, each once `ready` says the page is painted. */
export async function flowShots(page: Page, key: string, ready: (page: Page) => Promise<void>, restore = { width: 1280, height: 860 }): Promise<void> {
  for (const viewport of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await ready(page);
    // The table refits to its box and a sheet slides to its new size: a frame, then until nothing moves (a
    // spinner never stops, so it does not count) and painted, not a fixed wait.
    await painted(page);
    await settled(page);
    await capture(page, `APP-PRINTING-${key}-${viewport.label}`);
  }
  await page.setViewportSize(restore);
}

/** Screenshots `<key>-<width>x<height>` at the fleet's sizes, each once `ready` says what it shows is there. */
export async function fleetShots(page: Page, key: string, ready: (page: Page) => Promise<void>): Promise<void> {
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await ready(page);
    await capture(page, `${key}-${size.width}x${size.height}`);
  }
}

interface Claimed {
  job: { id: string; attempts: number } | null;
}

/** The device's side: takes the next job of `printerId` as `device`; `null` when nothing waits. */
export async function claim(context: BrowserContext, printerId: string, device = 'e2e device'): Promise<{ id: string; attempts: number } | null> {
  const res = await api<Claimed>(context, A, 'POST', '/printing/jobs/claim', { printers: [printerId], device });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
  return res.data.job;
}

/** The jobs in the queue of the printer `printerId`, newest first (a page of 100). */
export async function printerJobs<T>(context: BrowserContext, printerId: string): Promise<T[]> {
  const res = await api<{ rows: T[] }>(context, A, 'GET', `/printing/jobs?printer_id=${printerId}&limit=100`);
  expect(res.status).toBe(200);
  return res.data.rows;
}

/** The device says the job did not come out, with `error`. */
export async function fail(context: BrowserContext, job: { id: string; attempts: number }, error: string, device = 'e2e device'): Promise<void> {
  const res = await api(context, A, 'POST', '/printing/jobs/fail', { job_id: job.id, error, device, attempt: job.attempts });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
}

/**
 * The context's hub pages as the installed ERPlora app (PRINTING-F18): Tauri's bridge, the only door to a printer, so
 * Printing → Devices offers «Print from this device». The SaaS's login stays a browser's. Its print channel
 * (`/ws/print`) is shut: the spec, not the page, takes the jobs, and its bridge prints nothing. Before the first page.
 */
export async function asTheApp(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    if (window.location.hostname.startsWith('a.')) Object.assign(window, { __TAURI__: { core: { invoke: async () => null } } });
  });
  await context.routeWebSocket(/\/ws\/print$/, (socket) => socket.close());
}

/**
 * Lets go of the devices a spec printed from (PRINTING-F18): the printers named `like` leave every device, and
 * the devices it used — by their own `ids` (the hub keeps their SHA-256, never the id) or by `names` (`like`
 * patterns) — go, their jobs' mark first. Run after the spec's jobs are deleted and before its printers are: a
 * device names the printers it reaches.
 */
export function forgetDevices(like: string, { ids = [], names = [] }: { ids?: readonly string[]; names?: readonly string[] } = {}): void {
  psql(`delete from printing_printdevice_printers where printer_id in (select id from printing_printer where name like '${like}')`);
  const which = [...ids.map((id) => `key = encode(sha256('${id}'::bytea), 'hex')`), ...names.map((name) => `name like '${name}'`)];
  if (which.length === 0) return;
  const where = which.join(' or ');
  psql(`update printing_printjob set print_device_id = null where print_device_id in (select id from printing_printdevice where ${where})`);
  psql(`delete from printing_printdevice_printers where printdevice_id in (select id from printing_printdevice where ${where})`);
  psql(`delete from printing_printdevice where ${where}`);
}

/** The print host of `device` connects from `page` the way the app does (/ws/print, `hello` with `printer`): it is
 *  there, with the session and the device of the business of that page. The socket stays open as `printSocket`. */
export async function printHostHello(page: Page, device: string, printer: string): Promise<void> {
  const ready = await page.evaluate(
    ([deviceId, printerId]) =>
      new Promise<string>((resolve, reject) => {
        const socket = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws/print`);
        (window as unknown as { printSocket: WebSocket }).printSocket = socket;
        socket.onopen = () => socket.send(JSON.stringify({ type: 'hello', session: '', deviceId, printers: [printerId] }));
        socket.onmessage = (event) => resolve((JSON.parse(event.data as string) as { type: string }).type);
        socket.onerror = () => reject(new Error('the print socket failed'));
      }),
    [device, printer],
  );
  expect(ready).toBe('ready');
}

/** Lets go of what a spec made under `tag`: the jobs of its printers, the devices named after it and its printers. */
export function forgetTagged(tag: string): void {
  psql(`delete from printing_printjob where printer_id in (select id from printing_printer where name like '${tag} %')`);
  forgetDevices(`${tag} %`, { names: [`${tag} %`] });
  psql(`delete from printing_printer where name like '${tag} %'`);
}

/** Switches off every printer of the business that is on, for a run where nothing may be queued (the device prints);
 *  returns them, for `printersBackOn` after it. */
export function printersOff(): string[] {
  const on = psql("select string_agg(id::text, ',') from printing_printer where is_active").split(',').filter(Boolean);
  if (on.length) psql(`update printing_printer set is_active = false where id in (${on.map((id) => `'${id}'`).join(',')})`);
  return on;
}

/** Switches back on the printers `printersOff` switched off. */
export function printersBackOn(ids: readonly string[]): void {
  if (ids.length) psql(`update printing_printer set is_active = true where id in (${ids.map((id) => `'${id}'`).join(',')})`);
}

/** `a` on the Free plan's one device for the spec, its photo kept in the table `kept` and put back after; what the spec
 *  makes under `tag` (`forgetTagged`) is let go of before and after. */
export function onTheFreePlan(kept: string, tag: string): void {
  test.beforeAll(() => {
    forgetTagged(tag);
    dropPlanFromPhoto(kept);
    psql(
      "update base_hub set state = state || jsonb_build_object('plan', jsonb_build_object('slug', 'free', 'max_devices', 1)) " +
        "where slug = 'a'",
    );
  });
  test.afterAll(() => {
    restorePhotoFrom(kept);
    forgetTagged(tag);
  });
}

/** `a`'s owner entering on a browser of their own, in Spanish: a new device of the hub, never another one's session.
 *  An entry the plan's cap holds back is entered anyway, as `login` does. */
export async function ownerOn(browser: Browser, next: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  const page = await context.newPage();
  await login(page, A, next, OWNER, { fresh: true });
  // The entry sets the account's language; the pages opened after it are in Spanish.
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  return { context, page };
}

/** A network printer for a spec, added by the owner of `a` through the API before its tests; its id. */
export async function printerOfTheRun(browser: Browser, printer: { name: string; address: string; usage: string }): Promise<string> {
  const context = await browser.newContext({ baseURL: A });
  try {
    await login(await context.newPage(), A, '/printing/printers');
    const created = await api<{ id: string }>(context, A, 'POST', '/printing/printers', { kind: 'network', ...printer });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    return created.data.id;
  } finally {
    await context.close();
  }
}

/** The owner on `a` in Spanish in a browser of `viewport`, signed in on the Home and its session saved for the sweep;
 *  the next page opened is in Spanish (`spanishHome`). */
export async function spanishOwner(browser: Browser, viewport: { width: number; height: number }): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: A, viewport, locale: 'es-ES' });
  const page = await context.newPage();
  await login(page, A, '/');
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await saveSessionForTheSweep(context);
  return { context, page };
}

/** `page` on the Home again, in Spanish and painted. */
export async function spanishHome(page: Page): Promise<void> {
  await page.goto(`${A}/`);
  await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
  await expect(shown(page).locator('[data-testid="home-my-apps"]')).toBeVisible();
}

/** Sets the device `deviceId` up to print on `printer` as `name`, from that device itself (its `X-Device-Id`), as
 *  Devices does in the app; the id of its row. */
export async function setUpFromItself(context: BrowserContext, deviceId: string, name: string, printer: string): Promise<string> {
  const host = new URL(A).hostname;
  const csrf = (await context.cookies(A)).find((c) => c.name === 'csrftoken' && c.domain === host)?.value ?? '';
  const res = await context.request.post(`${A}/api/printing/devices`, {
    headers: { 'X-CSRFToken': csrf, Accept: 'application/json', 'X-Device-Id': deviceId },
    data: { name, printers: [printer] },
  });
  expect(res.status(), await res.text()).toBe(201);
  const row = (await res.json()) as { id: string; signed_out: boolean };
  expect(row.signed_out, 'just set up from the device: its session is open').toBe(false);
  return row.id;
}

/** Whether the browser of `context` still has a session on `a`. */
export async function signedIn(context: BrowserContext): Promise<boolean> {
  const me = await context.request.get(`${A}/api/me`, { headers: { Accept: 'application/json' } });
  return ((await me.json()) as { user: unknown }).user !== null;
}

/** What a test reads and drives of the app `wifiSetupApp` answers with: what it was asked, a step and the end. */
export type WithWifiApp = { e2eWifiApp: { asked: unknown[]; step: (step: string) => void; done: () => void } };


/** From Printing › Printers already open inside the app (`wifiSetupApp`): «Set up a printer» with the WiFi printer
 *  `brand` picked, its window filled in with the business's WiFi the app answers. */
export async function setUpOnWifi(page: Page, brand: string): Promise<Locator> {
  await printersReady(page);
  await shown(page).locator('[data-testid=printing-printers-primary-action]').click();
  await dialog(page, 'printing-discover').locator('[data-testid=printing-discover-set-up]').click();
  const setup = dialog(page, 'printing-setup');
  await pick(page, setup.locator('[data-testid=printing-setup-brand]'), brand);
  await expect(setup.locator('[data-testid=printing-setup-ssid] input')).toHaveValue('e2e Bar WiFi');
  return setup;
}
/** The app's set-up commands in the page, answered by the test (ERPlora/app `discovery::setup`): the brands it can set
 *  up, the device's WiFi and a WiFi set-up that refuses its first try with `refuseFirst` (when given), and then tells
 *  `connecting` and waits for the test's `step` and `done` (`window.e2eWifiApp`) to find the printer `name` at `address`.
 *  What it is asked is kept, without its channel, to check where the passwords went. */
export async function wifiSetupApp(
  context: BrowserContext,
  setup: { brands: readonly object[]; name: string; address: string; refuseFirst?: string },
): Promise<void> {
  await context.addInitScript(({ brands, name, address, refuseFirst }) => {
    class Channel {
      onmessage: (message: unknown) => void = () => {};
    }
    const answers: Record<string, unknown> = {
      erplora_discover_printers: { status: 'scanned', printers: [] },
      erplora_printer_setup_brands: brands,
      erplora_find_printers_to_set_up: [],
      erplora_current_wifi: { ssid: 'e2e Bar WiFi' },
    };
    const app: WithWifiApp['e2eWifiApp'] = { asked: [], step: () => {}, done: () => {} };
    const setUpWifi = (args: { onStep: Channel }) => {
      if (app.asked.push({ ...args, onStep: undefined }) === 1 && refuseFirst) return Promise.reject(refuseFirst);
      app.step = (step) => args.onStep.onmessage(step);
      app.step('connecting');
      const printer = { id: `network:${address}:9100`, name, type: 'network', paper_width: 80, mac: null };
      return new Promise((resolve) => (app.done = () => resolve(printer)));
    };
    const invoke = (command: string, args: { onStep: Channel }) => {
      if (command === 'erplora_set_up_wifi_printer') return setUpWifi(args);
      return command in answers ? Promise.resolve(answers[command]) : Promise.reject('unknown_command');
    };
    Object.assign(window, { __TAURI__: { core: { invoke, Channel } }, e2eWifiApp: app });
  }, setup);
}
