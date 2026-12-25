// flow: BASE-F64, BASE-F52 — a person whose erplora.com account has a first and a last name enters the business with
// it and finds each in its own field of «My profile», never both together in «First name».
import { expect, test } from '@playwright/test';

import { saasSql } from './assistant-real';
import { capture } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { psql, usernamesOf } from './psql';
import { OWNER } from './saas-sign-in';
import { THREE_SIZES } from './screen';
import { A } from './stack';
import { settled } from './still';

/** The owner's account names in the stack's SaaS and its «My profile» row in `a`, kept while the spec runs; and the
 *  Hub's copy of those names, which its sign-in takes from the SaaS and the specs after this one would read. */
const PARKED_NAMES = 'e2e_profile_account_names';
const PARKED_PROFILE = 'e2e_profile_account_profile';
const PARKED_HUB_NAMES = 'e2e_profile_account_hub_names';
const PARKED_PERSON = 'e2e_profile_account_person';

test.beforeAll(() => {
  saasSql(
    `drop table if exists ${PARKED_NAMES}; create table ${PARKED_NAMES} as select id, first_name, last_name ` +
      `from accounts_user where email = '${OWNER.email}'; update accounts_user set first_name = 'Olga', ` +
      `last_name = 'Propietaria' where email = '${OWNER.email}'`,
  );
  psql(
    [
      `drop table if exists ${PARKED_HUB_NAMES}`,
      `create table ${PARKED_HUB_NAMES} as select id, first_name, last_name from auth_user where email = '${OWNER.email}'`,
    ].join('; '),
  );
  // Without a row of its own, «My profile» says the account's names: the row another spec left would say its own.
  const owner = usernamesOf(OWNER.email);
  psql(
    [
      `drop table if exists ${PARKED_PROFILE}`,
      `create table ${PARKED_PROFILE} as select * from base_profile where username in (${owner})`,
      `delete from base_profile where username in (${owner})`,
      `drop table if exists ${PARKED_PERSON}`,
      `create table ${PARKED_PERSON} as select id, name from base_hubuser where username in (${owner})`,
    ].join('; '),
  );
});

test.afterAll(() => {
  saasSql(
    `update accounts_user u set first_name = p.first_name, last_name = p.last_name from ${PARKED_NAMES} p ` +
      `where u.id = p.id; drop table ${PARKED_NAMES}`,
  );
  psql(
    [
      `update auth_user u set first_name = p.first_name, last_name = p.last_name from ${PARKED_HUB_NAMES} p where u.id = p.id`,
      `drop table ${PARKED_HUB_NAMES}`,
    ].join('; '),
  );
  const owner = usernamesOf(OWNER.email);
  psql(
    [
      `delete from base_profile where username in (${owner})`,
      `insert into base_profile select * from ${PARKED_PROFILE}`,
      `drop table ${PARKED_PROFILE}`,
      `update base_hubuser u set name = p.name from ${PARKED_PERSON} p where u.id = p.id`,
      `drop table ${PARKED_PERSON}`,
    ].join('; '),
  );
});

test('BASE-F64: the first and the last name of the erplora.com account fill each its own field of «My profile»', async ({
  browser,
}) => {
  const context = await browser.newContext({ baseURL: A, viewport: THREE_SIZES[0], locale: 'en-US' });
  try {
    const page = await context.newPage();
    await login(page, A, '/profile', OWNER, { fresh: true });
    const view = shown(page);
    await expect(view.getByTestId('profile-first-name').locator('input')).toHaveValue('Olga', { timeout: 30_000 });
    await expect(view.getByTestId('profile-last-name').locator('input')).toHaveValue('Propietaria');
    await expect(view.getByTestId('profile-name')).toHaveText('Olga Propietaria');
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await capture(page, `APP-BASE-BASE-F64-account-names-${size.width}x${size.height}`);
    }
  } finally {
    await context.close();
  }
});
