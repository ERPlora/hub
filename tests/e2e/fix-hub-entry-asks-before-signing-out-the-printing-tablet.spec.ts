// flow: BASE-F57 PRINTING-F18
// On the Free plan (one device at a time), whoever enters on another device while the bar tablet prints is asked first,
// in Spanish: «Se cerrará la sesión de otro dispositivo», naming the tablet as Devices names it, who used it last and the
// printers it prints on, with «Entrar aquí» and «Cancelar». «Cancelar» leaves the tablet in and the browser on Access;
// entering again and «Entrar aquí» enters where it was going and signs the tablet out. Two browsers of `a`'s owner: the
// tablet sets itself up to print from itself (its `X-Device-Id`, as the app does); the browser goes to erplora.com with
// the owner's session there, so the trip comes straight back to the question. `a`'s photo gets the Free plan's one
// device for this spec and is put back after. Captures of the question at the three sizes. What it makes is «e2e Asks
// first …», deleted before and after.
import { expect, test } from '@playwright/test';

import { dropPlanFromPhoto, restorePhotoFrom } from './business';
import { A, api, psql, SAAS, shown } from './helpers';
import { fleetShots, forgetTagged, ownerOn, setUpFromItself, signedIn } from './printing-helpers';
import { stamp } from './sale-helpers';

test.describe.configure({ mode: 'serial' });

const KEY = 'FIX-HUB-ENTRY-ASKS-BEFORE-SIGNING-OUT-THE-PRINTING-TABLET';
const TAG = 'e2e Asks first';
const RUN = stamp();
/** Where `a`'s photo waits while this spec gives it the Free plan's one device. */
const KEPT = 'e2e_backup_photo_asks_first';
/** The tablet's own id, as its app names it (`X-Device-Id`). */
const TABLET = `${TAG} tablet ${RUN}`;
/** A trip through erplora.com and back, on a loaded machine. */
const TRIP = { timeout: 60_000 };

const cleanUp = (): void => forgetTagged(TAG);

test.beforeAll(() => {
  cleanUp();
  dropPlanFromPhoto(KEPT);
  psql(
    "update base_hub set state = state || jsonb_build_object('plan', jsonb_build_object('slug', 'free', 'max_devices', 1)) " +
      "where slug = 'a'",
  );
});

test.afterAll(() => {
  restorePhotoFrom(KEPT);
  cleanUp();
});

test('BASE-F57: entering on a browser while the tablet prints asks first, naming it and its printers', async ({ browser }) => {
  // Two real entries through erplora.com and two trips back to the question.
  test.setTimeout(300_000);
  const tablet = await ownerOn(browser, '/printing/devices');
  const laptop = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  try {
    const created = await api<{ id: string }>(tablet.context, A, 'POST', '/printing/printers', {
      name: `${TAG} Barra ${RUN}`,
      kind: 'network',
      address: '10.0.0.81',
      usage: 'receipt',
    });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    await setUpFromItself(tablet.context, TABLET, `${TAG} Caja ${RUN}`, created.data.id);
    const devices = await api<{ devices: { id: string; current: boolean }[] }>(tablet.context, A, 'GET', '/devices');
    const here = devices.data.devices.find((device) => device.current);
    expect(here, JSON.stringify(devices.data)).toBeTruthy();
    const renamed = await api(tablet.context, A, 'POST', '/devices/rename', { id: here!.id, name: `${TAG} Tableta ${RUN}` });
    expect(renamed.status, JSON.stringify(renamed.data)).toBe(200);

    // The owner opens the business on a browser of their own, still signed in on erplora.com: before entering, the
    // Access page asks, and the tablet keeps its session meanwhile.
    await laptop.addCookies(await tablet.context.cookies(SAAS));
    const page = await laptop.newPage();
    await page.goto(`${A}/printing/printers`);
    const question = page.getByTestId('entry-hold');
    await expect(question).toBeVisible(TRIP);
    // The entry speaks the account's language; in Spanish, the question asks the same again on a reload.
    await laptop.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await page.reload();
    await expect(question).toContainText('Se cerrará la sesión de otro dispositivo');
    await expect(question).toContainText('Tu plan cubre un dispositivo a la vez.');
    await expect(question).toContainText(`${TAG} Tableta ${RUN}, lo usó por última vez`);
    await expect(question).toContainText(`Imprime en ${TAG} Barra ${RUN}`);
    await expect(page.getByTestId('entry-hold-submit')).toHaveText('Entrar aquí');
    await expect(page.getByTestId('entry-hold-upgrade')).toHaveText('Mejorar plan');
    expect(await signedIn(tablet.context), 'asking signs nobody out').toBe(true);
    await fleetShots(page, `${KEY}-question`, async (p) => {
      await expect(p.getByTestId('entry-hold-submit')).toBeVisible();
    });

    // «Cancelar»: nobody is signed out and the browser stays on Access, from where it can enter again.
    await page.getByTestId('entry-hold-cancel').click();
    await expect(question).toBeHidden();
    await expect(page).toHaveURL(/\/login\?next=[^&]+$/);
    expect(await signedIn(tablet.context), 'cancelled, the tablet keeps its session').toBe(true);
    expect(await signedIn(laptop), 'cancelled, the browser did not enter').toBe(false);

    // Entering again asks again; «Entrar aquí» enters where it was going and signs the tablet out.
    await shown(page).getByTestId('access-account').click();
    await page.getByTestId('entry-hold-submit').click(TRIP);
    await expect(page).toHaveURL(`${A}/printing/printers`, TRIP);
    expect(await signedIn(laptop)).toBe(true);
    expect(await signedIn(tablet.context), 'entered anyway, the tablet is out').toBe(false);
  } finally {
    await laptop.close();
    await tablet.context.close();
  }
});
