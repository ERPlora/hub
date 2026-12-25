// flow: BASE-F64 (base/WORKBOOK.md, «Acceso»)
// The way in of a business on the Free plan (one device at a time), two people and two browsers: the owner enters with
// their erplora.com account on a first device (A), names themselves (the side menu takes the name at once) and chooses
// a PIN in «My profile», names the device in Settings and sees it in use in System › «Usage and plan»; the employee enters with theirs on a till (B), which asks them to create their PIN and ends A's
// session (the plan covers one device) once they enter anyway. On B: sign out (the PIN pad), a wrong and a right PIN, a badge, «Switch user»
// over the screen in use, the idle lock, a session that ends, removing the unused device and the one in hand. Fresh
// accounts signed up on the SaaS's screens and a business created through its API, as the panel creates it
// (base-session-revoke.spec.ts).
// Never a PIN in the hubs `a`/`b` (it would change every other spec's way in); the business's dial is put back after.
import { createHmac } from 'node:crypto';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { choosePin, pressPin, userMenu } from './access-door';
import { turnOn } from './app-commands';
import { capture, shot } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { horizontalOverflow, shown, THREE_SIZES as SIZES } from './page-on-view';
import { INTERFACE_SIZE_KEY } from './screen';
import { collectProblems } from './problems';
import { psql } from './psql';
import { settled, untilStill } from './still';
import { MY_APPS_DOOR } from './topbar';
import { businessOnSaas, joinsAsEmployee, type SaasBusiness, type SaasOwner, signUpOnSaas } from './saas-owner';
import { cleanSales } from './sale-helpers';
import { signInOnView } from './saas-sign-in';
import { SAAS, STACK } from './stack';

const SAAS_STEP = 30_000;
const OWNER_PIN = '4826';
const EMPLOYEE_PIN = '9071';
/** A card's number, one per run: a badge opens one person's door only, so a run never reuses another run's. */
const BADGE = `77${String(Date.now()).slice(-8)}`;
/** Where the Sales app's till keeps the check it has on screen (`useCurrentCheck`). */
const CURRENT_CHECK_KEY = 'erplora.sale.pos.currentCheck';

type Person = SaasOwner;
type Business = SaasBusiness;

async function businessOf(owner: Person): Promise<Business> {
  const business = await businessOnSaas(owner, { name: `Access ${Date.now().toString(36)}`, country: 'ES' });
  // The plan's photo (Free: one device at a time) comes with the business's ready state.
  await expect
    .poll(() => psql(`SELECT state->'plan'->>'max_devices' FROM base_hub WHERE id = '${business.id}'`), {
      timeout: SAAS_STEP,
      message: 'the plan in the photo',
    })
    .toBe('1');
  return business;
}

/**
 * `ready` at each size once the page has settled at it (right after a resize the side menu keeps the previous size's
 * place for a frame or two, and the page beside it is narrower), and a capture once nothing moves (a page pushed over
 * another slides in for half a second: mid-way, the screen it leaves shows at its edge); back at 1440 after.
 */
async function atEverySize(page: Page, key: string, ready: () => Promise<void>): Promise<void> {
  for (const { label, width, height } of SIZES) {
    await page.setViewportSize({ width, height });
    await settled(page);
    await ready();
    await untilStill(page);
    await page.screenshot({ path: shot(`APP-BASE-3-${key}-${label}`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The screen in hand scrolled back to its top (the capture shows its head, not where the last step left it). */
async function toTop(page: Page): Promise<void> {
  await shown(page)
    .locator('ion-content')
    .first()
    .evaluate((content) => (content as unknown as { scrollToTop: (duration: number) => Promise<void> }).scrollToTop(0));
}

async function fill(field: Locator, value: string): Promise<void> {
  await field.locator('input').fill(value);
}

/** The labels of a segment that do not fit their button (its text ends in «…»). */
async function cutLabels(segment: Locator): Promise<string[]> {
  return segment
    .locator('ion-label')
    .evaluateAll((labels) => labels.filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent ?? ''));
}

/** The name the session gives the person in hand (`base.session.me`). */
async function whoIsIn(page: Page, origin: string): Promise<string | null> {
  const me = await api<{ user: { label: string } | null }>(page.context(), origin, 'GET', '/me');
  return me.data.user?.label ?? null;
}

const usernameOf = (email: string): string => psql(`SELECT username FROM auth_user WHERE email = '${email}'`);

test.describe.configure({ mode: 'serial' });

let owner: Person;
let employee: Person;
let business: Business;
let origin: string;
let till: Page;
let problems: Awaited<ReturnType<typeof collectProblems>>;
/** Every answer of 400 or more the till got from the hub, its method and path (erplora.com's, its own suite judges). */
const refused: string[] = [];
/** `sql` on the business this file signs up: its tables live in its own database,
 *  control's where they are (`psql`). */
const own = (sql: string): string => psql(sql, business.slug);

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'access-owner');
  employee = await signUpOnSaas(browser, 'access-employee');
  business = await businessOf(owner);
  await joinsAsEmployee(owner, employee, business);
  origin = STACK.hub(business.slug);
});

test.afterAll(async () => {
  // The check of «Switch user» (its title is `e2e …`), with the Sales app's own cleanup.
  cleanSales();
  // The business's dial back to the factory's, in its own database.
  if (business) own("UPDATE base_accesssettings SET pin_policy = 'per_shift', pin_inactivity_minutes = 5, pin_length = 4");
  await owner?.context.close();
  await employee?.context.close();
});

test('the owner enters with the account, names themselves and chooses their PIN @smoke', async () => {
  const page = owner.page;
  await login(page, origin, '/profile', owner.credentials);
  // A business is born with every app off: Sales, for the sale «Switch user» takes over on the till.
  await turnOn(owner.context, origin, 'sale');
  const profile = shown(page);
  await expect(profile.getByTestId('profile-summary')).toBeVisible();
  // BASE-F11: entered with the account, the owner's menu has «Manage on erplora.com» (entered with a badge, it has
  // none).
  await expect(page.locator('ion-menu [data-testid="menu-manage"]')).toBeVisible();
  await fill(profile.getByTestId('profile-first-name'), 'Ana');
  await fill(profile.getByTestId('profile-last-name'), 'López');
  await profile.getByTestId('profile-save').click();
  await expect(profile.getByTestId('profile-saved')).toHaveText('Profile saved');
  // The side menu (pinned at 1440) takes the new name at once, without a reload.
  await expect(page.locator('ion-menu [data-testid="user-menu-trigger"] .sidebar-user-name')).toHaveText('Ana López');
  await expect(profile.getByTestId('profile-pin-current')).toHaveCount(0);
  await fill(profile.getByTestId('profile-pin-new'), OWNER_PIN);
  await fill(profile.getByTestId('profile-pin-repeat'), OWNER_PIN);
  await profile.getByTestId('profile-pin-save').click();
  await expect(profile.getByTestId('profile-pin-saved')).toHaveText('PIN updated');
  await expect(profile.getByTestId('profile-pin-current')).toBeVisible();
  expect(own(`SELECT count(*) FROM base_credential WHERE username = '${usernameOf(owner.credentials.email)}' AND pin_hash <> ''`)).toBe('1');
  await atEverySize(page, 'BASE-G125', async () => {
    await expect(shown(page).getByTestId('profile-summary')).toContainText('Ana López');
    // «System (auto)», «Light» and «Dark» whole at every size, never «System (au…».
    expect(await cutLabels(shown(page).getByTestId('profile-mode'))).toEqual([]);
    await toTop(page);
  });
});

test('BASE-F64: the interface size is kept by the device, painted and fits at every viewport', async () => {
  const page = owner.page;
  await page.goto(`${origin}/profile`);
  const profile = shown(page);
  const range = profile.getByTestId('profile-scale');
  const value = profile.getByTestId('profile-scale-value');
  await expect(range).toBeVisible();

  async function expectScale(scale: number): Promise<void> {
    await expect(range).toHaveJSProperty('value', scale);
    await expect(value).toHaveText(`${scale}%`);
    await expect.poll(() => page.evaluate(() => document.documentElement.style.zoom)).toBe(`${scale}%`);
  }

  async function chooseScale(scale: number): Promise<void> {
    await range.evaluate((control, next) => {
      (control as HTMLElement & { value: number }).value = next;
      control.dispatchEvent(new CustomEvent('ionChange', { bubbles: true, detail: { value: next } }));
    }, scale);
    await expectScale(scale);
    expect(await page.evaluate((key) => localStorage.getItem(key), INTERFACE_SIZE_KEY)).toBe(String(scale));
  }

  await expectScale(100);
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/me/preferences')) asked.push(request.method());
  });
  for (const scale of [60, 70, 80, 90, 100, 110, 120] as const) {
    await chooseScale(scale);
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await untilStill(page);
      expect(await horizontalOverflow(page), `${scale}% at ${size.label}`).toBeLessThanOrEqual(1);
      if ((scale === 60 || scale === 120) && size.width === 834) {
        await range.scrollIntoViewIfNeeded();
        await capture(page, `APP-BASE-3-BASE-F64-scale-${scale}-834`, { fullPage: true });
      }
    }
  }
  // The account keeps no size: nothing is saved for the person, and their profile does not name one.
  expect(asked).toEqual([]);
  expect((await api<Record<string, unknown>>(owner.context, origin, 'GET', '/me/profile')).data).not.toHaveProperty('ui_scale');

  await page.reload();
  await expectScale(120);
  await chooseScale(100);
  await page.reload();
  await expectScale(100);
});

/** How the head of «My profile» lays its name out: in how many lines, whether it fits its box, and whether what does not
 *  fit ends in «…» (the whole name stays in its `title`). */
async function nameLayout(name: Locator) {
  return name.evaluate((heading) => {
    const range = document.createRange();
    range.selectNodeContents(heading);
    const tops = new Set([...range.getClientRects()].filter((rect) => rect.width > 0).map((rect) => Math.round(rect.top)));
    const style = getComputedStyle(heading);
    const box = heading.getBoundingClientRect();
    return {
      lines: tops.size,
      fits: heading.scrollWidth <= heading.clientWidth + 1,
      ellipsis: style.textOverflow === 'ellipsis' && style.overflowX === 'hidden',
      inside: box.right <= document.documentElement.clientWidth + 1,
      title: heading.getAttribute('title'),
    };
  });
}

test('a name that is an email address shows whole or ends in «…» at every size, never cut mid-word', async () => {
  const page = owner.page;
  const address = 'ana.lopez.fernandez@restaurante-ejemplo.es';
  await page.goto(`${origin}/profile`);
  const profile = shown(page);
  await fill(profile.getByTestId('profile-first-name'), address);
  await fill(profile.getByTestId('profile-last-name'), '');
  await profile.getByTestId('profile-save').click();
  await expect(profile.getByTestId('profile-saved')).toHaveText('Profile saved');
  for (const size of [{ label: '375', width: 375, height: 667 }, ...SIZES]) {
    await page.setViewportSize({ width: size.width, height: size.height });
    const name = shown(page).getByTestId('profile-name');
    await expect(name).toHaveText(address);
    await untilStill(page);
    const layout = await nameLayout(name);
    // One line, inside the screen: whole where it fits, else ending in «…»; never broken across lines mid-word.
    expect({ size: size.label, ...layout }).toMatchObject({ size: size.label, lines: 1, inside: true, title: address });
    expect(layout.fits || layout.ellipsis, `${size.label}: cut without «…»`).toBe(true);
    if (size.width >= 834) expect(layout.fits, `${size.label}: whole`).toBe(true);
    await toTop(page);
    await page.screenshot({ path: shot(`APP-BASE-3-BASE-G125-email-${size.label}`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  // The name the rest of the run expects.
  await fill(shown(page).getByTestId('profile-first-name'), 'Ana');
  await fill(shown(page).getByTestId('profile-last-name'), 'López');
  await shown(page).getByTestId('profile-save').click();
  await expect(shown(page).getByTestId('profile-name')).toHaveText('Ana López');
});

test('Settings › General shows this device, the PIN pad and the devices; one is named', async () => {
  const page = owner.page;
  await page.goto(`${origin}/settings`);
  const settings = shown(page);
  await expect(settings.getByTestId('device-mode-card')).toBeVisible();
  await expect(settings.getByTestId('pin-policy-consequence')).toContainText('Staff choose their name and type their PIN');
  const mine = settings.getByTestId('device-row').filter({ hasText: 'The one you are using' });
  await expect(mine).toHaveCount(1);
  await mine.getByTestId('device-rename').click();
  await fill(mine.getByTestId('device-name'), 'Office');
  await mine.getByTestId('device-name-save').click();
  await expect(settings.getByTestId('device-row').filter({ hasText: 'The one you are using' })).toContainText('Office');
  await atEverySize(page, 'BASE-G63', async () => {
    await expect(shown(page).getByTestId('devices-card')).toContainText('Office');
    await toTop(page);
  });
});

test('BASE-F40: «Usage and plan» counts the devices in use: the one in hand, of the one the Free plan covers', async () => {
  const page = owner.page;
  await page.goto(`${origin}/system#usage`);
  const devices = shown(page).getByTestId('system-usage-row-devices');
  await expect(devices).toContainText('1 of 1');
  // At its limit, «Full»: a Free business with its one device in use is fine, and nothing turns amber for it.
  await expect(devices).toContainText('Full');
  await expect(shown(page).getByTestId('system-usage-verdict')).toContainText('Devices at the limit: to add more, upgrade the plan.');
  await atEverySize(page, 'BASE-G81', async () => {
    await expect(shown(page).getByTestId('system-usage-row-devices')).toContainText('1 of 1');
    await toTop(page);
  });
});

test('the employee enters on a till, creates their PIN there, and the first device’s session ends', async () => {
  till = await employee.context.newPage();
  problems = await collectProblems(till);
  till.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).origin !== SAAS) refused.push(`${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`);
  });
  await till.goto(`${origin}/`);
  // One device at a time: before entering, the till asks, naming the first device (BASE-F57), and the employee enters.
  await expect(till.getByTestId('entry-hold')).toContainText('Another device will be signed out', { timeout: SAAS_STEP });
  await till.getByTestId('entry-hold-submit').click();
  await expect(till).toHaveURL(`${origin}/pin/setup?next=%2F`, { timeout: SAAS_STEP });
  await expect(shown(till).getByTestId('pin-setup-step')).toHaveText('Choose a 4-digit PIN');
  await atEverySize(till, 'BASE-G54', async () => {
    await expect(shown(till).getByTestId('pinpad')).toBeVisible();
  });
  await choosePin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  await expect(shown(till).locator(MY_APPS_DOOR).first()).toBeAttached();

  // A's session ended (one device at a time): its next page says why, with «Upgrade plan».
  await owner.page.goto(`${origin}/`);
  await expect(owner.page).toHaveURL(/\/login\?next=%2F&notice=device_limit$/);
  const notice = shown(owner.page).getByTestId('access-notice');
  await expect(notice).toContainText('Session opened on another device');
  await expect(notice.getByTestId('access-upgrade')).toHaveAttribute('href', `${SAAS}/dashboard/store/plans`);
  // An account without a name shows by the start of its address, whole over the lines it asks for; and the link closes
  // the notice's text without a line taller than the rest.
  const faces = shown(owner.page).getByTestId('pin-face');
  const address = faces.filter({ hasText: 'e2e-access-employee' }).locator('.pin-door__face-name');
  expect(await address.evaluate((name) => name.scrollHeight <= name.clientHeight && name.scrollWidth <= name.clientWidth), 'the address read whole').toBe(true);
  const gaps = await notice.getByTestId('access-upgrade').evaluate((link) => {
    const range = document.createRange();
    range.selectNodeContents(link.parentElement ?? link);
    // One top per line: the boxes of a line start within a few pixels of each other.
    const tops = [...range.getClientRects()]
      .map((box) => box.top)
      .sort((a, b) => a - b)
      .filter((top, i, all) => i === 0 || top - all[i - 1] > 4);
    return tops.slice(1).map((top, i) => Math.round(top - tops[i]));
  });
  expect(Math.max(...gaps) - Math.min(...gaps), `the notice's lines are ${gaps.join(', ')} px apart`).toBeLessThanOrEqual(2);
  await atEverySize(owner.page, 'BASE-G57', async () => {
    await expect(shown(owner.page).getByTestId('access-notice')).toBeVisible();
  });
});

test('signing out on the till leaves its PIN pad; a wrong PIN says so, the right one enters', async () => {
  await till.goto(`${origin}/profile`);
  await fill(shown(till).getByTestId('profile-first-name'), 'Bea');
  await shown(till).getByTestId('profile-save').click();
  await expect(shown(till).getByTestId('profile-saved')).toBeVisible();
  await userMenu(till, 'logout');
  await expect(till).toHaveURL(/\/login(\?|$)/);
  const door = shown(till);
  await expect(door.getByTestId('access-tabs')).toBeVisible();
  await expect(door.getByTestId('pin-face')).toHaveText(['ALAna López', 'BBea']);
  await atEverySize(till, 'BASE-G55', async () => {
    await expect(shown(till).getByTestId('pin-face').first()).toBeVisible();
  });
  await door.getByTestId('pin-face').filter({ hasText: 'Bea' }).click();
  await pressPin(till, '0000');
  await expect(door.getByTestId('pinpad-error')).toHaveText('Wrong PIN.');
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  expect(await whoIsIn(till, origin)).toBe('Bea');
});

test('a badge that opens nothing says so; the owner’s badge enters as them, with no face chosen', async () => {
  await userMenu(till, 'logout');
  await expect(till).toHaveURL(/\/login(\?|$)/);
  await expect(shown(till).getByTestId('pin-face').first()).toBeVisible();
  await till.keyboard.type('9999999999', { delay: 5 });
  await till.keyboard.press('Enter');
  await expect(shown(till).getByTestId('pin-door-error')).toHaveText(
    'That badge opens nothing here. Enter with your PIN or ask an administrator.',
  );
  // The badge is given in Employees (another part of base): here, the owner's card is written as the Hub keeps it.
  const key = own('SELECT badge_key FROM base_accesssettings');
  const digest = createHmac('sha256', Buffer.from(key, 'hex')).update(BADGE).digest('hex');
  own(`UPDATE base_credential SET badge_digest = '${digest}', badge_set_at = now() WHERE username = '${usernameOf(owner.credentials.email)}'`);
  await till.keyboard.type(BADGE, { delay: 5 });
  await till.keyboard.press('Enter');
  await expect(till).toHaveURL(/\/$/);
  expect(await whoIsIn(till, origin)).toBe('Ana López');
  // BASE-F11: a badge on a till is the shift's, not the owner's erplora.com account: no «Manage on
  // erplora.com».
  await expect(shown(till).getByTestId('assistant-button')).toBeVisible();
  await expect(till.locator('ion-menu [data-testid="menu-manage"]')).toHaveCount(0);
});

test('«Switch user» over the sale in progress: whoever takes over enters with their PIN and the sale stays', async () => {
  // The sale in progress: a check of the Sales app with a line, the one this till has on screen (it keeps its id).
  const opened = await api<{ id: string }>(till.context(), origin, 'POST', '/sale/orders', {
    label: `e2e G60 ${Date.now().toString(36)}`,
    open_lines: [{ unit_price: 250, tax_category_key: 'restaurant.drink', name: 'Coffee' }],
  });
  expect(opened.status, JSON.stringify(opened.data)).toBe(201);
  await till.evaluate(([key, id]) => localStorage.setItem(key, id), [CURRENT_CHECK_KEY, opened.data.id]);
  await till.goto(`${origin}/sale/pos`);
  const coffee = shown(till).locator('.pos-line', { hasText: 'Coffee' });
  await expect(coffee).toHaveCount(1);
  await userMenu(till, 'switch-user');
  await expect(till).toHaveURL(`${origin}/switch-user`);
  await expect(shown(till)).toContainText('The sale stays open. From now on it is in the name of whoever enters here.');
  await atEverySize(till, 'BASE-G60', async () => {
    await expect(shown(till).getByTestId('pin-face').first()).toBeVisible();
  });
  await shown(till).getByTestId('pin-face').filter({ hasText: 'Bea' }).click();
  await pressPin(till, EMPLOYEE_PIN);
  await expect(till).toHaveURL(`${origin}/sale/pos`);
  await expect(till.getByTestId('toast').filter({ hasText: 'Now serving Bea' }).first()).toBeVisible();
  expect(await whoIsIn(till, origin)).toBe('Bea');
  // The same check, with its line, on the till of whoever took over; still open.
  await expect(shown(till).locator('.pos-line', { hasText: 'Coffee' })).toHaveCount(1);
  expect(own(`SELECT status FROM sale_order WHERE id = '${opened.data.id}'`)).toBe('open');
  // Back is not the screens whoever left had open: the reload replaced the page.
  await till.goto(`${origin}/settings`);
  await expect(shown(till).getByTestId('devices-admin-only')).toBeVisible();
});

test('a till of a business that always asks goes back to the PIN pad after its idle minutes', async () => {
  await userMenu(till, 'switch-user');
  await shown(till).getByTestId('pin-face').filter({ hasText: 'Ana López' }).click();
  await pressPin(till, OWNER_PIN);
  await expect(till).toHaveURL(`${origin}/settings`);
  await till.clock.install();
  const again = shown(till).getByTestId('pin-policy-again');
  await again.locator('ion-segment-button', { hasText: /^1 min$/ }).click();
  await expect(shown(till).getByTestId('pin-policy-card')).toContainText('A till nobody touches for 1 minute closes');
  expect(own('SELECT pin_policy || pin_inactivity_minutes FROM base_accesssettings')).toBe('always1');
  // Without reloading: the open till counts with the new minutes once its live stream brings them.
  const idle = async () => (await till.clock.fastForward('00:20').catch(() => undefined), till.url());
  await expect.poll(idle, { timeout: SAAS_STEP }).toMatch(/\/login(\?|$)/);
  await shown(till).getByTestId('pin-face').filter({ hasText: 'Ana López' }).click();
  await pressPin(till, OWNER_PIN);
  await expect(till).toHaveURL(`${origin}/`);
  await till.goto(`${origin}/settings`);
  await shown(till).getByTestId('pin-policy-again').locator('ion-segment-button', { hasText: 'Until signing out' }).click();
  await expect.poll(() => own('SELECT pin_policy FROM base_accesssettings')).toBe('per_shift');
});

test('the till’s session ends while working: its next page is its PIN pad, which says so', async () => {
  // Its shift is over (or an administrator ended it): the session is past its time. The business's only live session
  // is the till's (A's ended with the employee's entry).
  const ended = own(
    `WITH ended AS (UPDATE django_session SET expire_date = now() - interval '1 minute' WHERE expire_date > now() AND ` +
      `session_key IN (SELECT session_id FROM base_sessionowner WHERE host = '${business.slug}') RETURNING 1) ` +
      'SELECT count(*) FROM ended',
  );
  expect(ended, 'the till’s session, and only it').toBe('1');
  // A link to a tab, opened as a page load (from /settings itself it would be a jump inside the shell): the
  // PIN pad keeps its fragment, and the entry goes back to that tab.
  await till.goto('about:blank');
  await till.goto(`${origin}/settings#data`);
  await expect(till).toHaveURL(/\/login\?next=%2Fsettings&notice=ended#data$/, { timeout: SAAS_STEP });
  await expect(shown(till).getByTestId('access-notice')).toContainText('Your session has ended');
  await expect(shown(till).getByTestId('access-tabs')).toBeVisible();
  await atEverySize(till, 'BASE-G58', async () => {
    await expect(shown(till).getByTestId('access-notice')).toBeVisible();
  });
  await shown(till).getByTestId('pin-face').filter({ hasText: 'Ana López' }).click();
  await pressPin(till, OWNER_PIN);
  await expect(till).toHaveURL(`${origin}/settings#data`);
  await expect(shown(till).getByTestId('tab-data')).toHaveClass(/segment-button-checked/);
  expect(await whoIsIn(till, origin)).toBe('Ana López');
  // At most, the live stream heard the end first (a 401 the SDK reads as «the session ended», `host-closed.ts`).
  const during = refused.slice(2);
  expect(during.length <= 1 && during.every((answer) => answer === '401 GET /api/live'), refused.join('\n')).toBe(true);
});

test('the device nobody uses goes; removing the one in hand ends its session', async () => {
  own(`UPDATE base_trusteddevice SET last_entry_at = now() - interval '40 days' WHERE name = 'Office'`);
  // A page load of Settings › General (the previous test left the till on its Data tab).
  await till.goto(`${origin}/settings`);
  const devices = shown(till).getByTestId('devices-card');
  await expect(devices.getByTestId('devices-prune')).toHaveText(/Remove the (device|\d+ devices) unused for 30 days/);
  await devices.getByTestId('devices-prune').click();
  await devices.getByTestId('devices-prune-confirm').click();
  await expect(devices.getByTestId('device-row').filter({ hasText: 'Office' })).toHaveCount(0);

  const inHand = own(
    'SELECT o.device_id FROM base_sessionowner o JOIN django_session s ON s.session_key = o.session_id ' +
      `WHERE o.host = '${business.slug}' AND s.expire_date > now()`,
  );
  expect(inHand, 'the till’s session names its device').toMatch(/^[0-9a-f-]{36}$/);
  const mine = devices.getByTestId('device-row').filter({ hasText: 'The one you are using' });
  await mine.getByTestId('device-remove').click();
  await expect(mine.getByTestId('device-remove-ask')).toContainText('It is the device you are using');
  // Two sign-outs, an ended session, a badge and three switches of user so far, and the till's only
  // refusals (and console errors: the browser logs every one) are the wrong PIN's, the unknown badge's and, at most,
  // the live stream's when the session ended.
  expect(refused.slice(0, 2)).toEqual(['401 POST /auth/pin', '401 POST /auth/badge']);
  const before = refused.length;
  expect((await problems()).console).toHaveLength(before);
  await mine.getByTestId('device-remove-confirm').click();
  // Its session ended and the hub no longer knows the browser: erplora.com keeps no session on a till, and asks.
  await expect(till.getByTestId('login-form')).toBeVisible({ timeout: SAAS_STEP });
  const seen = await problems();
  // Then, at most, the live stream hears that the session ended before the page leaves (the SDK's way to know,
  // `host-closed.ts`: a race with the navigation), and nothing else.
  const after = refused.slice(before);
  expect(after.length <= 1 && after.every((answer) => answer === '401 GET /api/live'), refused.join('\n')).toBe(true);
  expect(seen.console, seen.console.join('\n')).toHaveLength(refused.length);
  expect(seen.page, seen.page.join('\n')).toEqual([]);
  expect(seen.csp).toEqual([]);
  // The person signs in and is back in, on a device the hub trusts anew.
  await signInOnView(till, origin, employee.credentials);
  await expect(till).toHaveURL(`${origin}/`, { timeout: SAAS_STEP });
  expect(await whoIsIn(till, origin)).toBe('Bea');
  expect(own(`SELECT count(*) FROM base_trusteddevice WHERE id = '${inHand}'`)).toBe('0');
});
