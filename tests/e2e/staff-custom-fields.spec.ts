// flow: STAFF-F25
// Staff: the business's own fields on a person's record, filled in on its form, searched and filtered in the directory.
// Whoever does not manage the records neither reads them nor finds anybody by them.
import { expect, test } from '@playwright/test';

import { dropOwnFields, ownFieldsJourney } from './custom-fields-journey';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { hostPage, whileSignedInSpanish } from './login';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { member, TAG } from './staff-flows-helpers';
import { staffCleanUp } from './staff-helpers';

const ENTITY = 'staff.member';
const clean = (): void => {
  staffCleanUp(TAG);
  dropOwnFields(ENTITY);
};
appsOnForTheFile(['staff']);
test.beforeAll(clean);
test.afterAll(clean);

test('STAFF-F25: a record keeps the custom fields and is found by them, only by whoever manages the records', async ({ browser }) => {
  test.setTimeout(300_000);
  await whileSignedInSpanish(browser, THREE_SIZES[2], '/staff/members', async (page, context) => {
    const ana = await member(context, {});
    await ownFieldsJourney(page, context, {
      entity: ENTITY, table: 'staff-members', form: 'staff-member-form', prefix: 'staff-member', record: { id: ana.id, name: ana.full_name },
    });

    const word = psql(`select value from staff_member, jsonb_each_text(custom_data) where id = '${ana.id}' and value like 'Clave%'`).trim();
    const employee = await hostPage(browser, A, { next: '/staff/members', credentials: EMPLOYEE });
    try {
      const found = (path: string) => api<{ total: number; rows: { field_values?: object }[]; custom_fields?: unknown[] }>(employee.context, A, 'GET', path);
      expect((await found(`/staff/members?search=${word}`)).data.total).toBe(0);
      expect((await found(`/staff/members?search=${encodeURIComponent(ana.full_name)}`)).data.rows[0].field_values).toEqual({});
      expect((await found(`/staff/members/detail?id=${ana.id}`)).data.custom_fields).toEqual([]);
    } finally {
      await employee.context.close();
    }
  });
});
