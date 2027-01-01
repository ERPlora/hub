// flow: SERVICE-F37
// Services: the business's own fields on a service, filled in on its form, searched and filtered in the list.
import { test } from '@playwright/test';

import { dropOwnFields, ownFieldsJourney } from './custom-fields-journey';
import { appsOnForTheFile } from './local-owner-apps';
import { whileSignedInSpanish } from './login';
import { THREE_SIZES } from './screen';
import { cleanUp, named, post } from './service-helpers';

const ENTITY = 'service.service';
const clean = (): void => {
  cleanUp();
  dropOwnFields(ENTITY);
};
appsOnForTheFile(['staff', 'customer', 'service']);
test.beforeAll(clean);
test.afterAll(clean);

test('SERVICE-F37: a service keeps the custom fields and is found by them', async ({ browser }) => {
  test.setTimeout(240_000);
  await whileSignedInSpanish(browser, THREE_SIZES[2], '/service/services', async (page, context) => {
    const colour = await post<{ id: string; name: string }>(context, '/service/services', { name: named('Tinte'), price: 4500, tax_category_key: 'service.generic' });
    await ownFieldsJourney(page, context, { entity: ENTITY, table: 'service-services', form: 'service-form', prefix: 'service-form', record: colour });
  });
});
