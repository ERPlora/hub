// erplora.com's photo of hub `a` for a spec that changes what it says (its people, its plan…): sent the way the SaaS
// sends it (`PUT /internal/hubs/{id}/state`, signed by `internalPut`), with `a`'s photo and version kept in a scratch
// table before the run and put back after; and the employee's account of `a` signed in with the role a spec gives it.
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { internalPut } from './internal-door';
import { signedInSpanish } from './login';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { STACK } from './stack';

export interface PhotoOfA {
  hubId: string;
  /** A newer photo of `a` with `fields` (its own id, slug and version always win), which the Hub has to apply. */
  send(fields: Record<string, unknown>): Promise<void>;
  /** `a`'s photo and version as the run found them, and the scratch table dropped. */
  putBack(): void;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Keeps `a`'s photo in the scratch table `backup` and answers how to send newer ones. */
export function keepPhotoOfA(backup: string): PhotoOfA {
  const hubId = psql("select id from base_hub where slug = 'a'");
  if (!UUID.test(hubId)) {
    throw new Error(
      `The registry of DB_NAME=${STACK.database} has no hub a (got ${JSON.stringify(hubId)}): run node tests/e2e/database.ts.`,
    );
  }
  // Monotonic photo versions: an older one changes nothing.
  let version = Math.max(Math.floor(Date.now() / 1000), Number(psql(`select state_version from base_hub where id = '${hubId}'`)));
  psql(
    [
      `drop table if exists ${backup}`,
      `create table ${backup} as select id, state, state_version from base_hub where id = '${hubId}'`,
    ].join('; '),
  );
  return {
    hubId,
    async send(fields) {
      version += 1;
      const body = JSON.stringify({ ...fields, hub_id: hubId, slug: 'a', version });
      const response = await internalPut(`/internal/hubs/${hubId}/state`, body);
      const answer = await response.text();
      expect(response.status, answer).toBe(200);
      expect(JSON.parse(answer)).toMatchObject({ applied: true, version });
    },
    putBack() {
      psql(
        [
          `update base_hub h set state = b.state, state_version = b.state_version from ${backup} b where b.id = h.id`,
          `drop table ${backup}`,
        ].join('; '),
      );
    },
  };
}

/** A person of `a` in erplora.com's photo, with the role they have in the Hub. */
export type Member = { user_id: string; role: string };

/** erplora.com's people of `a`, with the role each has in the Hub now: the photo lists them all or drops the rest. */
export function peopleOfA(): Member[] {
  const rows = psql(
    "select substr(u.username, 6) || ' ' || m.role from base_membership m join auth_user u on u.id = m.user_id " +
      "where m.host = 'a' and u.username like 'saas:%' order by u.username",
  );
  return rows.split('\n').filter(Boolean).map((row) => {
    const [user_id, role] = row.split(' ');
    return { user_id, role };
  });
}

/** The places of its plan the people who entered `a` take: every active account with a role in it but the accountancy
 *  firm and ERPlora's support, also one erplora.com does not know (`reports-local-auth.ts` signs one in and leaves it). */
export function seatsEnteredInA(): number {
  return Number(
    psql(
      'select count(*) from base_membership m join auth_user u on u.id = m.user_id ' +
        "where m.host = 'a' and u.is_active and m.role not in ('hub_accountant', 'hub_support')",
    ),
  );
}

/** `photo` sent with every person of `members`, those of `roles` (by account) with the role it gives them. */
export async function sendRoles(photo: PhotoOfA, members: Member[], roles: Record<string, string>): Promise<void> {
  await photo.send({ members: members.map((member) => ({ ...member, role: roles[member.user_id] ?? member.role })) });
}

/** The employee's account of `a` with `role` in a newer photo, signed in on Home at a desk, in Spanish. */
export async function signedInWithRole(
  browser: Browser,
  photo: PhotoOfA,
  members: Member[],
  role: string,
): Promise<{ context: BrowserContext; page: Page }> {
  const account = psql(`select substr(username, 6) from auth_user where email = '${EMPLOYEE.email}'`);
  await sendRoles(photo, members, { [account]: role });
  return signedInSpanish(browser, { width: 1440, height: 900 }, '/', EMPLOYEE);
}
