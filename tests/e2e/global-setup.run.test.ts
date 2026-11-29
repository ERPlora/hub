import { describe, expect, it } from 'vitest';

import globalSetup, { type CommandResult, type StartWorker } from './global-setup';
import { HUBS_UP_TO_DATE, UP_TO_DATE } from './global-setup-fixtures';
import { STACK } from './stack';

// flow: none — the Hub's e2e harness (`tests/e2e/global-setup.ts`): a shared stack takes no `--workers` above 1.
// `--workers=N` on the command line overrides `workers: 1` of playwright.config.ts, and Playwright hands globalSetup the
// resolved count (`--workers=2` → 2, `50%` → half the cores). Once `--workers=2` ran two specs at once on the one
// stack: appointment-employee.spec.ts deleted `E2E Apt%`, the rows appointment-agenda.spec.ts was using, and the agenda
// spent its 180 s waiting for them. The run stops before any check touches a database.
describe('globalSetup', () => {
  const READY: CommandResult = { status: 0, stdout: 'a: ready\nb: ready\n', stderr: '' };

  /** A `manage.py` double where every check passes, recording each call. */
  function readyManagePy(): { calls: string[][]; run: (args: string[]) => CommandResult } {
    const calls: string[][] = [];
    return {
      calls,
      run: (args) => {
        calls.push(args);
        if (args[0] === 'migrate') return UP_TO_DATE;
        if (args[0] === 'migrate_hubs') return HUBS_UP_TO_DATE;
        if (args[0] === 'seed_local_hubs') return READY;
        throw new Error(`unexpected manage.py ${args.join(' ')}`);
      },
    };
  }

  /** A psql double on the SaaS's database where both demo accounts are seeded, recording each statement. */
  function seededSaasSql(): { statements: string[]; run: (statement: string) => CommandResult } {
    const statements: string[] = [];
    return {
      statements,
      run: (statement) => (statements.push(statement), { status: 0, stdout: 'employee@example.com\nowner@example.com\n', stderr: '' }),
    };
  }

  it.each([2, 7])('stops a run of %i workers before checking anything, saying why and how to run it', (workers) => {
    const manage = readyManagePy();
    const saas = seededSaasSql();

    expect(() => globalSetup({ workers }, manage.run, saas.run)).toThrow(
      `This e2e runs ${workers} workers on one shared stack`,
    );
    expect(() => globalSetup({ workers }, manage.run, saas.run)).toThrow('Run it with `--workers=1` or without `--workers`');
    expect(manage.calls).toEqual([]);
    expect(saas.statements).toEqual([]);
  });

  it("runs the database checks with a single worker, the SaaS's demo accounts last", () => {
    const manage = readyManagePy();
    const saas = seededSaasSql();

    const started: string[][] = [];
    const stop = async (): Promise<void> => undefined;
    const start: StartWorker = async (database, saasDatabase) => (started.push([database, saasDatabase]), stop);

    expect(() => globalSetup({ workers: 1 }, manage.run, saas.run, start)).not.toThrow();
    expect(manage.calls.map((args) => args[0])).toEqual(['migrate', 'migrate_hubs', 'seed_local_hubs']);
    expect(saas.statements).toHaveLength(1);
    // Then the worker, which makes the databases of the hubs registered during the run.
    expect(started).toEqual([[STACK.database, STACK.saasDatabase]]);
  });

  it('gives Playwright the stop of its worker as the teardown of the run', async () => {
    const manage = readyManagePy();
    const saas = seededSaasSql();
    let stopped = 0;
    const start: StartWorker = async () => async () => {
      stopped += 1;
    };

    const teardown = await globalSetup({ workers: 1 }, manage.run, saas.run, start);
    await teardown();

    expect(stopped).toBe(1);
  });

  it('starts no worker when a check stops the run', () => {
    const manage = readyManagePy();
    let started = 0;
    const start: StartWorker = async () => ((started += 1), async () => undefined);

    expect(() => globalSetup({ workers: 1 }, manage.run, () => ({ status: 0, stdout: '', stderr: '' }), start)).toThrow();
    expect(started).toBe(0);
  });

  it("stops the run before the first spec when the stack's SaaS has no demo accounts", () => {
    const manage = readyManagePy();

    expect(() => globalSetup({ workers: 1 }, manage.run, () => ({ status: 0, stdout: '', stderr: '' }))).toThrow(
      'lacks the demo accounts the specs sign in with: owner@example.com, employee@example.com',
    );
  });

  it("offers the seed with the ids and the port of this stack's Hub, never its SaaS's", () => {
    const manage = readyManagePy();
    const none = (): CommandResult => ({ status: 0, stdout: '', stderr: '' });

    expect(() => globalSetup({ workers: 1 }, manage.run, none)).toThrow(`HUB_INTERNAL_URL=http://127.0.0.1:${STACK.hubPort} `);
    expect(() => globalSetup({ workers: 1 }, manage.run, none)).toThrow(`psql -U hub -d ${STACK.database} -At -c `);
  });
});
