// The members of `a` the SaaS's demo seed lacks: a manager and an admin a probe run seeds on the stack's SaaS, and
// every account its cleanup removes. Pure, so Vitest proves it (assistant-probes-accounts.test.ts).
import { guardSaasDatabase, QA_STAFF_EMAIL } from './assistant-battery.ts';

interface Credentials {
  email: string;
  password: string;
}

/** A manager and an admin of `a` (development only; `demo_seed` gives the owner and the employee). */
export const MEMBERS: Record<'manager' | 'admin', Credentials> = {
  manager: { email: 'qa-manager@example.com', password: 'manager' },
  admin: { email: 'qa-admin@example.com', password: 'admin' },
};

/**
 * The SaaS side (`manage.py shell -c` in the stack's SaaS, DEBUG only): the two accounts as `demo_seed` makes its
 * own, members of `a` with their roles through `seed_demo_business`, which only adds what is missing and mirrors
 * the access the jump to the Hub reads.
 */
export const MEMBERS_PY = `
import json
from django.conf import settings
from accounts.services import demo_accounts
from hubs.services import demo_businesses
from hubs.models import HubMember

if not settings.DEBUG:
    raise SystemExit("the QA members' seed only runs with DEBUG=True")
manager = demo_accounts.seed_demo_customer("${MEMBERS.manager.email}", "${MEMBERS.manager.password}")
admin = demo_accounts.seed_demo_customer("${MEMBERS.admin.email}", "${MEMBERS.admin.password}")
demo_businesses.seed_demo_business("a", {manager: HubMember.Role.MANAGER, admin: HubMember.Role.ADMIN})
print(json.dumps({"manager": manager.email, "admin": admin.email}))
`;

/** How the members' seed runs from the stack's SaaS checkout, on `saasDatabase`. */
export function membersCommand(
  env: Record<string, string | undefined>,
  saasDatabase: string,
): { file: string; args: string[]; env: Record<string, string> } {
  guardSaasDatabase(saasDatabase);
  const base = Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  return { file: 'uv', args: ['run', 'python', 'manage.py', 'shell', '-c', MEMBERS_PY], env: { ...base, DB_NAME: saasDatabase } };
}

/** Every account a probe run makes on the stack's SaaS (the staff the providers' seed acts as, and the members): what
 *  its cleanup removes. */
export const QA_EMAILS = [QA_STAFF_EMAIL, MEMBERS.manager.email, MEMBERS.admin.email];
