// The faces of a shared till for screens-text-fits.spec.ts: «Switch user» with two people to choose from, one with a name
// and last names as long as a real one. They are the same faces an approval asks for (PinDoor.vue). A PIN makes the
// business's way in the PIN pad, so theirs, which no digits open, exist only while the walk of the records runs.
import { type Browser, type BrowserContext, expect } from '@playwright/test';

import { api } from './hub-api';
import { psql, usernamesOf } from './psql';
import { cashiersTill } from './sale-helpers';
import { EMPLOYEE, OWNER } from './saas-sign-in';
import { post } from './service-helpers';
import { A } from './stack';
import type { RecordScreen } from './text-fits-records';

const FACE = { first_name: 'Ana Isabel', last_name: 'López Fernández de Villaverde' };
/** What stands for the PIN: no digits give it. */
const NO_PIN = 'text-fits';

/** Takes away what `seedFaces` puts, also what a run that fell left behind. */
export function forgetFaces(): void {
  psql(`update base_credential set pin_hash = '', pin_set_at = null where pin_hash = '${NO_PIN}'`);
  psql(`delete from staff_member where first_name = '${FACE.first_name}' and last_name = '${FACE.last_name}'`);
}

/** The employee known to the business: their account comes to the Hub the first time they enter it. */
async function employeeHasEntered(browser: Browser): Promise<void> {
  if (usernamesOf(EMPLOYEE.email) === 'null') await (await cashiersTill(browser)).context.close();
}

/** The owner's Staff record under the long name, and a PIN for them and for the employee. */
export async function seedFaces(context: BrowserContext): Promise<RecordScreen> {
  const browser = context.browser();
  if (!browser) throw new Error('the walk’s context has no browser to sign the employee in with');
  await employeeHasEntered(browser);
  const accounts = await api<{ rows: { user_id: string }[] }>(context, A, 'GET', '/staff/accounts?search=owner%40&limit=5');
  expect(accounts.data.rows.length, 'the owner’s account, with no Staff record of its own').toBeGreaterThan(0);
  await post(context, '/staff/members', { ...FACE, user_id: accounts.data.rows[0].user_id });
  for (const { email } of [OWNER, EMPLOYEE]) {
    psql(
      `insert into base_credential (id, username, pin_hash, pin_set_at, badge_digest) select gen_random_uuid(), name, '${NO_PIN}', now(), '' ` +
        `from unnest(array[${usernamesOf(email)}]) as name on conflict (username) do update set pin_hash = excluded.pin_hash, pin_set_at = excluded.pin_set_at where base_credential.pin_hash = ''`,
    );
  }
  return { screen: 'the faces of «Switch user»', address: '/switch-user', whole: '.pin-door__faces', says: FACE.last_name };
}
