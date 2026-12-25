// flow: SERVICE-F12 FLOW-F28
// A whole number written with its thousands grouped, as in Spain, is that number and never another. In Services,
// «Nuevo paquete» with «1.000» days, «2.000» uses and a line of «1.000» sessions keeps those thousands. In
// Automations, «1.000» hours to wait for an answer is past its 720 and says so under its field, and the automation keeps
// its hours, where it used to be saved as one hour. In Spanish, at a computer's, a tablet's and a phone's size; what it
// creates is deleted however the test ends.
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { api } from './hub-api';
import { whileSignedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { cleanUp, named, pick, post } from './service-helpers';
import { A } from './stack';

const FLOWS = 'E2E FlowWholeThousands';
const AT_MOST = 'Debe ser menor o igual que 720.';

function cleanAll(): void {
  cleanUp();
  deleteFlowsNamed(FLOWS);
}

test.beforeAll(cleanAll);
test.afterAll(cleanAll);

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`SERVICE-F12: a new package keeps «1.000» days, «2.000» uses and «1.000» sessions as thousands, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/service/packages', async (page, context) => {
      const service = await post<{ id: string; name: string }>(context, '/service/services', {
        name: named('Corte'),
        price: 2000,
        duration_minutes: 30,
        tax_category_key: 'service.generic',
      });
      const voucher = named('Bono');
      const view = shown(page);
      await view.locator('[data-testid=service-packages-empty], [data-testid=service-packages-row]').first().waitFor({ state: 'visible' });
      await view.locator('[data-testid=service-packages-add]').click();
      await page.locator('[data-testid=service-package-form-name] input').fill(voucher);
      await page.locator('[data-testid=service-package-form-fixed_price] input').fill('90');
      await page.locator('[data-testid=service-package-form-validity_days] input').fill('1.000');
      await page.locator('[data-testid=service-package-form-max_uses] input').fill('2.000');
      await pick(page, 'service-package-form-line-service-0', service.name.split(' ').pop()!, service.name);
      await page.locator('[data-testid=service-package-form-line-sessions-0] input').fill('1.000');
      await capture(page, `service-package-thousands-${label}`);
      await page.locator('[data-testid=service-package-form-submit]').click();
      await expect(page.locator('ion-modal[data-testid=service-package-form]')).toBeHidden();
      const saved = `select id from service_package where name = '${voucher}'`;
      expect(psql(`select validity_days || ' ' || max_uses from service_package where id = (${saved})`)).toBe('1000 2000');
      expect(psql(`select sessions from service_packageitem where package_id = (${saved})`)).toBe('1000');
    });
  });

  test(`FLOW-F28: «1.000» hours to wait for an answer is past its 720 and says so, not saved as one hour, at ${label}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/flow/automations', async (page, context) => {
      const ask = { id: 's1', kind: 'ask', title: `${FLOWS} ¿devolvemos?`, details: '', role: '', hours: 5, on_no: 'stop', on_timeout: 'no' };
      const id = await manualFlow(context, `${FLOWS} ${label} ${Date.now().toString(36)}`, [ask], []);
      const keptHours = async (): Promise<number | undefined> =>
        (await api<{ steps: { hours?: number }[] }>(context, A, 'GET', `/flow/flows/detail?id=${id}`)).data.steps[0].hours;
      await openWhenFree(page, `${A}/flow/automations/${id}`);
      await shown(page).locator('[data-testid=flow-step-open-s1]').click();
      const hours = shown(page).locator('[data-testid=flow-ask-hours-s1]');
      await hours.locator('input').fill('1.000');
      await afterADoubleTap(page);
      await shown(page).locator('[data-testid=flow-editor-save]').click();
      await expect(hours.locator('.error-text')).toHaveText(AT_MOST);
      await expect(hours.locator('input')).toHaveValue('1000');
      await expect(shown(page).locator('[data-testid=flow-editor-notice]')).toHaveCount(0);
      expect(await keptHours()).toBe(5);
      await capture(page, `flow-ask-thousands-${label}`);
    });
  });
}
