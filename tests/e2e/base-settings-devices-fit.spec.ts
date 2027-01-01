// flow: BASE-F68, BASE-F69 — Settings › General lists the devices someone entered the business on, two of them with no name. On
// a phone each row gives its name and what it tells across the whole row, with «Name it» and the bin under them, so
// no word is split over two lines; on a tablet and a computer the actions stay beside the name, at the top of the row.
// A name that is too long says only that, never to check the connection.
import { randomUUID } from 'node:crypto';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';
import { THREE_SIZES } from './screen';
import { measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';

/** The devices the spec writes, known by their token's digest: two with no name and one named by its place. */
const DEVICES = [
  { digest: 'e2e-devices-fit-1', name: '', agent: 'Chrome · Android' },
  { digest: 'e2e-devices-fit-2', name: '', agent: 'Safari · iPhone' },
  { digest: 'e2e-devices-fit-3', name: 'Mostrador de la entrada', agent: 'Chrome · Windows' },
] as const;

/** A UUIDv7, time first like the Hub's own keys, for a row the spec writes itself. */
function uuid7(): string {
  const hex = Date.now().toString(16).padStart(12, '0') + randomUUID().replace(/-/g, '').slice(12);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-7${hex.slice(13, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const digests = DEVICES.map((device) => `'${device.digest}'`).join(', ');
const forget = (): void => void psql(`DELETE FROM base_trusteddevice WHERE token_digest IN (${digests})`);

function remember(): void {
  const rows = DEVICES.map(
    (device, at) =>
      `('${uuid7()}', '${device.digest}', 'shared', '', '${device.name}', '${device.agent}', '', '', ` +
      `now() - interval '${at + 1} hours', now(), '')`,
  );
  psql(
    'INSERT INTO base_trusteddevice (id, token_digest, mode, mode_set_by, name, agent, last_username, last_user_label, ' +
      `last_entry_at, created_at, ended_reason) VALUES ${rows.join(', ')}`,
  );
}

let context: BrowserContext;
let page: Page;

test.beforeAll(async ({ browser }) => {
  forget();
  remember();
  ({ context, page } = await signedInSpanish(browser, THREE_SIZES[2], '/settings#general'));
  await measureInOneFont(context);
  await page.reload();
  await saveSessionForTheSweep(context);
});

test.afterAll(async () => {
  forget();
  await context?.close();
});

const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  expect(found, 'on the page').not.toBeNull();
  return found!;
};

test('each device of Settings › General reads its name and its details whole at the three sizes', async () => {
  const card = shown(page).getByTestId('devices-card');
  const rows = card.getByTestId('device-row');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(rows.filter({ hasText: DEVICES[2].name })).toHaveCount(1);
    expect(await rows.count(), 'the devices the spec wrote and the one in hand').toBeGreaterThan(DEVICES.length);
    await card.scrollIntoViewIfNeeded();
    await settled(page);
    const cuts = (await cutTexts(page)).filter((cut) => cut.box.includes('devices'));
    expect(cuts, `texts cut in the devices at ${size.width}`).toEqual([]);

    for (const row of await rows.all()) {
      const parts = ['device-meta', 'device-rename', 'device-remove'].map((id) => box(row.getByTestId(id)));
      const [whole, meta, rename, bin] = await Promise.all([box(row), ...parts]);
      expect(Math.abs(bin.x + bin.width - (whole.x + whole.width)), `the bin at the end of the row at ${size.width}`).toBeLessThan(2);
      if (size.width < 480) {
        expect(meta.width, `the details across the row at ${size.width}`).toBeGreaterThan(whole.width * 0.85);
        expect(rename.y, `«Name it» under the details at ${size.width}`).toBeGreaterThanOrEqual(meta.y + meta.height);
      } else {
        expect(rename.y, `«Name it» beside the name at ${size.width}`).toBeLessThan(meta.y);
      }
    }
    await capture(page, `settings-devices-${size.width}x${size.height}`);
  }
});

test('a name that is too long says only that, and the notice goes once it is corrected', async () => {
  const row = shown(page).getByTestId('device-row').filter({ hasText: DEVICES[2].name });
  await row.getByTestId('device-rename').click();
  const field = shown(page).getByTestId('device-name').locator('input');
  await field.fill('a'.repeat(61));
  await shown(page).getByTestId('device-name-save').click();
  const notice = shown(page).getByTestId('device-name-error');
  await expect(notice).toHaveText('Ese nombre es demasiado largo. Ponle uno más corto y vuelve a guardar.');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await notice.scrollIntoViewIfNeeded();
    await settled(page);
    await capture(page, `settings-device-name-too-long-${size.width}x${size.height}`);
  }
  await field.fill('Barra');
  await expect(notice).toHaveCount(0);
  await shown(page).getByTestId('device-name-save').click();
  await expect(shown(page).getByTestId('device-row').filter({ hasText: 'Barra' })).toHaveCount(1);
});
