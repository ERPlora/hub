// flow: BASE-F135
// ERPlora's support answers the owner of hub `a`, told as erplora.com tells it (`POST /internal/support/message`, signed),
// at 375, 820 and 1440 in Spanish: the bell says it without reloading, with the words of the server; the same answer told
// again adds nothing; an employee of the business never sees it. Reading the answer is the Support screen's.
import { expect, type Page, test } from '@playwright/test';

import { arrivalCard, bellSays, bellTotal, featureNotice, noticeButton, serverCounter } from './action-center';
import { capture, EMPLOYEE, horizontalOverflow, hubUserIdOf, OWNER, psql, saveSessionForTheSweep } from './helpers';
import { spanishPerson } from './home-helpers';
import { internalCall } from './internal-door';

const KEY = 'base.support_replies';
const TITLE = '1 respuesta nueva de soporte';
const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;

/** erplora.com tells the business that support answered the owner: whether it was news. */
async function answered(messageId: string): Promise<boolean> {
  const account = psql(`select username from base_hubuser where id = '${hubUserIdOf(OWNER.email)}'`).replace('saas:', '');
  const body = {
    hub: 'a',
    account,
    message_id: messageId,
    author_name: 'Sam',
    preview: '¿Qué impresora es la que se para?',
    created_at: new Date().toISOString(),
  };
  const response = await internalCall('POST', '/internal/support/message', JSON.stringify(body));
  const answer = await response.text();
  expect(response.status, answer).toBe(200);
  return (JSON.parse(answer) as { created: boolean }).created;
}

const forget = (): string => psql('delete from base_supportunread');

async function snap(page: Page, name: string, width: number, height: number): Promise<void> {
  expect(await horizontalOverflow(page), `${name} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `BASE-F135-${name}-${width}x${height}`);
}

test.describe.configure({ mode: 'serial' });
test.beforeEach(forget);
test.afterAll(forget);

for (const size of SIZES) {
  test(`at ${size.width}: the bell says that support answered, without reloading, and the same answer is told once`, async ({ browser }) => {
    const { context, page } = await spanishPerson(browser, size);
    try {
      const before = await bellTotal(context);
      await bellSays(page, before);
      const message = crypto.randomUUID();

      expect(await answered(message)).toBe(true);

      await expect(arrivalCard(page)).toContainText(TITLE);
      await snap(page, 'arrival', size.width, size.height);
      await bellSays(page, before + 1);
      expect(await answered(message), 'told again').toBe(false);
      const counter = await serverCounter(context, KEY);
      expect(counter).toMatchObject({ count: 1, title: TITLE, severity: 'info' });

      await expect(arrivalCard(page)).toHaveCount(0, { timeout: 15_000 });
      const featured = await featureNotice(page, TITLE);
      await expect(featured.locator('h3')).toHaveText(TITLE);
      await expect(featured.locator('.action-featured__body')).toHaveText(counter!.body!);
      // The shell paints no button to a screen the hub does not have: «Leer la respuesta» comes with Support.
      await expect(noticeButton(featured, counter!.action_label)).toHaveCount(0);
      await snap(page, 'bell', size.width, size.height);
      await saveSessionForTheSweep(context);
    } finally {
      await context.close();
    }
  });
}

test('an employee of the business is not told what support answers the owner', async ({ browser }) => {
  const owner = await spanishPerson(browser, SIZES[2]);
  await owner.context.close();
  expect(await answered(crypto.randomUUID())).toBe(true);

  const { context } = await spanishPerson(browser, SIZES[2], EMPLOYEE);
  try {
    expect(await serverCounter(context, KEY)).toBeUndefined();
  } finally {
    await context.close();
  }
});
