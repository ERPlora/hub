// The e2e database of a stack beside the shared one (`stack.ts`): its own copy of the Hub's control
// database, with its own database for each of its hubs (`a`, `b`…), so that two runs at once never
// write into each other's: one run's cash sale could fall into the other's open shift.
//
//   DB_NAME=hub_e2e_8030 node tests/e2e/database.ts          creates it when missing, migrates it, seeds `a`/`b`
//   DB_NAME=hub_e2e_8030 node tests/e2e/database.ts --drop   drops it once its runserver is stopped
//
// Run it before starting the stack's runserver (which cannot start without its database) and again after
// adding a migration; it keeps the rows of a database that exists, and leaves the checkout's .env the keys that seal
// the test certificates, the automations' secrets and the Redsys keys (`FISCAL_CERTIFICATE_KEY`, `FLOW_SECRETS_KEY`,
// `REDSYS_CREDENTIALS_KEY`: fernet-keys.ts),
// made for it when it has none. Only e2e databases (`isE2eDatabase`): `hub`, `saas`, the templates and every other
// one are refused untouched. A drop is never forced: with a connection open (its runserver) it fails and says so.
// Postgres is compose.yaml's (`COMPOSE_FILE` points at it from a checkout elsewhere), reached as its superuser `hub`,
// like the specs' `psql()`.
import { pathToFileURL } from 'node:url';

import { ENV_FILE, ensureFernetKeys, type FernetKeyName, type KeySource } from './fernet-keys.ts';
import { type CommandResult, type ManagePy, managePy, psqlOn, type Spawn } from './global-setup.ts';
import { isE2eDatabase, STACK } from './stack.ts';

const USAGE = 'Usage: node tests/e2e/database.ts [--drop]';

/** Runs one SQL statement on Postgres's maintenance database `postgres`. */
export type AdminSql = (statement: string) => CommandResult;

/** `psql` in compose's Postgres, as `hub`, on `postgres`, stopping at the first error. */
export function adminSql(spawn?: Spawn, env?: NodeJS.ProcessEnv): AdminSql {
  return psqlOn('postgres', spawn, env);
}

function refuseUnlessE2e(name: string): void {
  if (!isE2eDatabase(name)) {
    throw new Error(
      `DB_NAME=${name} is no e2e database: database.ts only creates, migrates and drops a stack's own, ` +
        '`hub_…` with `e2e` as one of its words (`hub_e2e_8030`).',
    );
  }
}

/** What a failed command said, after the line that names it. */
function said(result: CommandResult): string {
  const exit = result.status === null ? 'no status' : String(result.status);
  const output = [result.stdout.trim(), result.stderr.trim()].filter(Boolean).join('\n');
  return `exited with ${exit}:\n${output}`;
}

/** What `prepareDatabase` runs after creating the database, and how a failure of each is told. */
const STEPS: { args: string[]; failure: string }[] = [
  { args: ['migrate', '--no-input'], failure: 'Could not migrate' },
  { args: ['migrate_hubs'], failure: 'Could not migrate' },
  // The host gate answers 404 to a slug without a row in the registry: `a` and `b` (idempotent).
  { args: ['seed_local_hubs'], failure: 'Could not seed the local hubs of' },
];

/** Creates the e2e database `name` when missing, applies every migration (control and hubs) and leaves the local
 * hubs `a` and `b` in its registry. */
export function prepareDatabase(name: string, { sql, manage }: { sql: AdminSql; manage: ManagePy }): { created: boolean } {
  refuseUnlessE2e(name);
  const found = sql(`select 1 from pg_database where datname = '${name}'`);
  if (found.status !== 0) throw new Error(`Could not read Postgres's databases: psql ${said(found)}`);
  const created = found.stdout.trim() !== '1';
  if (created) {
    const create = sql(`create database "${name}"`);
    if (create.status !== 0) throw new Error(`Could not create the e2e database ${name}: psql ${said(create)}`);
  }
  ensurePlatformTemplate(name, sql);
  for (const { args, failure } of STEPS) {
    const run = manage(args);
    if (run.status !== 0) throw new Error(`${failure} the e2e database ${name}: \`manage.py ${args.join(' ')}\` ${said(run)}`);
  }
  return { created };
}

/** Makes `<name>_template`, the platform's template every vertical's one is cloned from, when missing: in production
 * db-bootstrap makes it (with its roles and grants), and `migrate_hubs` refuses to run without it
 * (base/tenancy/migrator/hub_templates.py, `TemplateMissing`). Here one role does everything: it only closes it to PUBLIC. */
function ensurePlatformTemplate(name: string, sql: AdminSql): void {
  const template = `${name}_template`;
  const found = sql(`select 1 from pg_database where datname = '${template}'`);
  if (found.status !== 0) throw new Error(`Could not read Postgres's databases: psql ${said(found)}`);
  if (found.stdout.trim() === '1') return;
  for (const statement of [`create database "${template}"`, `revoke all on database "${template}" from public`]) {
    const run = sql(statement);
    if (run.status !== 0) {
      throw new Error(`Could not create the template ${template} of the e2e database ${name}: psql ${said(run)}`);
    }
  }
}

/** Drops the e2e database `name` (a missing one is no error), then its hubs' own databases (`<name>_<hex>`, a demo's
 * `<name>_demo_<hex>`: what the worker made for them) and its templates (`<name>_template[_<vertical>]`, which
 * `migrate_hubs` keeps); never while a connection is open. */
export function dropDatabase(name: string, { sql }: { sql: AdminSql }): void {
  refuseUnlessE2e(name);
  const drop = sql(`drop database if exists "${name}"`);
  if (drop.status === 0) {
    dropOwn(name, `${name}_`, new RegExp(`^${name}_(?:demo_)?[0-9a-f]{32}$`), "hub's database", sql);
    dropTemplates(name, sql);
    return;
  }
  if (drop.stderr.includes('is being accessed by other users')) {
    throw new Error(`The e2e database ${name} is still in use (its runserver?): stop it and retry.\n${drop.stderr.trim()}`);
  }
  throw new Error(`Could not drop the e2e database ${name}: psql ${said(drop)}`);
}

function dropTemplates(name: string, sql: AdminSql): void {
  dropOwn(name, `${name}_template`, new RegExp(`^${name}_template(?:_[a-z0-9_]+)?$`), 'template', sql);
}

/** Drops every database whose name starts with `prefix` and is `own`'s (`what` of `name`, in an error). */
function dropOwn(name: string, prefix: string, own: RegExp, what: string, sql: AdminSql): void {
  const pattern = prefix.replaceAll('_', '\\_');
  const listed = sql(`select datname from pg_database where datname like '${pattern}%' order by datname`);
  if (listed.status !== 0) throw new Error(`Could not read Postgres's databases: psql ${said(listed)}`);
  for (const database of listed.stdout.split('\n').map((line) => line.trim()).filter((line) => own.test(line))) {
    const drop = sql(`drop database if exists "${database}"`);
    if (drop.status !== 0) throw new Error(`Could not drop the ${what} ${database} of ${name}: psql ${said(drop)}`);
  }
}

/** The keys runserver seals with: the test certificates' (verifactu), the automations' secrets' (flow) and the
 *  terminal's secret key (redsys). */
const STACK_KEYS: readonly FernetKeyName[] = ['FISCAL_CERTIFICATE_KEY', 'FLOW_SECRETS_KEY', 'REDSYS_CREDENTIALS_KEY'];

/** What `runCli` says of one of the run's keys: where it came from, never the key itself. */
function keySaid(name: FernetKeyName, source: KeySource, envFile: string): string {
  if (source === 'environment') return `${name} taken from the environment (export it to runserver too).`;
  if (source === 'env-file') return `${name} kept from ${envFile}.`;
  return `${name} generated in ${envFile} (restart a runserver already running: it reads the .env at start).`;
}

/** The command line: prepares `database` and leaves the stack's keys in `envFile`, or drops it with `--drop`.
 * Returns the exit status. */
export function runCli(
  args: string[],
  deps: {
    database: string;
    sql: AdminSql;
    manage: ManagePy;
    /** The checkout's .env and the environment runserver starts with: where its keys come from. */
    envFile: string;
    env: NodeJS.ProcessEnv;
    print: (line: string) => void;
    fail: (line: string) => void;
  },
): number {
  const [flag, ...rest] = args;
  if ((flag !== undefined && flag !== '--drop') || rest.length > 0) {
    deps.fail(`database.ts: unknown argument ${flag !== '--drop' ? flag : rest[0]}. ${USAGE}`);
    return 2;
  }
  try {
    if (flag === '--drop') {
      dropDatabase(deps.database, deps);
      deps.print(`database.ts: ${deps.database} dropped.`);
    } else {
      const { created } = prepareDatabase(deps.database, deps);
      deps.print(`database.ts: ${deps.database} ${created ? 'created, migrated' : 'migrated'} and seeded (a, b).`);
      for (const { name, source } of ensureFernetKeys(STACK_KEYS, deps.envFile, deps.env)) {
        deps.print(`database.ts: ${keySaid(name, source, deps.envFile)}`);
      }
    }
    return 0;
  } catch (error) {
    deps.fail(`database.ts: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

// Run as a script (not imported by a test): the database is the run's (`STACK`, which already refused a
// stack beside the shared one without its own when this module was loaded).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runCli(process.argv.slice(2), {
    database: STACK.database,
    sql: adminSql(),
    manage: managePy(STACK.database),
    envFile: ENV_FILE,
    env: process.env,
    print: (line) => console.log(line),
    fail: (line) => console.error(line),
  });
}
