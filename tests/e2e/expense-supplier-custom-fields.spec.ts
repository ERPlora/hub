// flow: EXPENSE-F30
// Expenses → Suppliers: the business's own fields on a supplier, filled in on its window, searched and filtered in the
// list.
import { test } from '@playwright/test';

import { dropOwnFields, ownFieldsJourney } from './custom-fields-journey';
import { appsOnForTheFile } from './local-owner-apps';
import { whileSignedInSpanish } from './login';
import { psql } from './psql';
import { THREE_SIZES } from './screen';

const ENTITY = 'expense.supplier';
const NAME = 'ZZE2E Distribuciones Capilares SL';
const clean = (): void => {
  psql(`delete from expense_supplier where name = '${NAME}'`);
  dropOwnFields(ENTITY);
};
appsOnForTheFile(['invoice', 'expense']);
test.beforeAll(clean);
test.afterAll(clean);

test('EXPENSE-F30: a supplier keeps the custom fields and is found by them', async ({ browser }) => {
  test.setTimeout(240_000);
  psql(`insert into expense_supplier (id, name, tax_id, created_at, updated_at) values (gen_random_uuid(), '${NAME}', '', now(), now())`);
  const id = psql(`select id from expense_supplier where name = '${NAME}'`).trim();
  await whileSignedInSpanish(browser, THREE_SIZES[2], '/expense/suppliers', (page, context) =>
    ownFieldsJourney(page, context, {
      entity: ENTITY, table: 'expense-suppliers-table', form: 'expense-supplier-form', prefix: 'expense-supplier', record: { id, name: NAME },
    }),
  );
});
