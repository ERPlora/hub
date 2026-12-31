// The assistant's QA as real use: each SCENARIO of qa/scenarios/*.json (or `QA_SCENARIOS`: comma-separated files) is a
// whole job a business owner asks for in plain words, in one conversation of the real chat, sometimes with a file
// attached through the real composer. A simulated owner (assistant-owner.ts) answers the assistant from its facts only;
// it always confirms the cards, typing the word on a high-risk one. The job is scored from the business's database at
// the end and from what went over the wire (assistant-scenario-score.ts); a job the owner says by halves also fails when
// the assistant's first move is not to ask (assistant-scenario-ask.ts). When that first move did not write, the owner
// model classifies it as asking what to do, asking for a missing fact or refusing (assistant-scenario-move.ts), and a
// question one of the fact's reads would have answered counts as avoidable.
// Every scenario starts from the same business: a copy of the run's business's database (`a`, or `b` with
// `QA_SCENARIOS_HUB`, so two runs share a stack) taken in `beforeAll` and put back before each scenario
// (assistant-snapshot.ts), then its seed and setup made by the Hub's tools with no model, kept as a second copy. First its
// golden path runs there (the calls a perfect assistant would make: through the server's turn in its mode, by the tool
// runner in the browser's) and its checks must hold: if not, the scenario is excluded, the same for every model. Then the
// set-up copy is put back and the model is asked, unless
// a precheck says it cannot be (assistant-precheck.ts). Nothing ever reaches the tax agency: the run refuses a Hub with
// a VeriFactu gateway, and every scenario ends checking that no fiscal record left the business.
// `QA_SCENARIOS_GOLDEN=1` runs only the golden paths (no model, no keys). With the model, QA_REAL_PROVIDER=1, the keys
// and the stack's SaaS, as the probes (README «Los escenarios del asistente»). Writes `.artifacts/qa/<run>/bench.json`.
// It asks the assistant that works from the browser, the Hub's only chat; `QA_ASSISTANT_MODE=server` asks the server's
// while its code exists (assistant-mode.ts): the same scenarios, owner and checks, its calls read by operation
// (assistant-browser-turn.ts).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from '../captures';
import { hostPage } from '../login';
import { ARTIFACTS, HUB_DIR, REPO_DIR } from '../paths';
import { psql } from '../psql';
import { STACK } from '../stack';
import { QA_STAFF_EMAIL, redact } from '../assistant-battery';
import { type BenchMeta, type BenchReport, hubRunMeta, parseUsage, usageSql } from '../assistant-bench';
import { type AttachedFile, attachmentFile, renderWith } from '../assistant-fixtures';
import { goldenCommand, parseStepResults, runSteps, type StepsRun } from '../assistant-golden';
import { ownName, renameSql, runBusinessName } from '../assistant-run-name';
import { type Spent, sumSpent } from '../assistant-openrouter';
import { askOwner, type Exchange, ownerChoice, type OwnerDeps } from '../assistant-owner';
import { browserTurn } from '../assistant-browser-turn';
import { assistantMode } from '../assistant-mode';
import { openBrowserPanelAtHome, openPanelAtHome } from '../assistant-panel';
import { notRunnable, SENT_SQL } from '../assistant-precheck';
import { cleanUpRealProviders, converse, emptyMonth, run, saasSql, SECRETS, seedRealProviders, TURN_MS } from '../assistant-real';
import { type Check, loadedScenarios, type Scenario, type ToolStep } from '../assistant-scenario';
import { datedScenario } from '../assistant-scenario-dates';
import { type EndedBy, type ScenarioMeasured, scenarioRow, withScenario } from '../assistant-scenario-bench';
import { scenarioHub } from '../assistant-scenario-hub';
import { classifyOpening } from '../assistant-scenario-move';
import { checked, type CheckResult, scoreScenario, type ScenarioTurn } from '../assistant-scenario-score';
import { cardLine, scenarioTurn } from '../assistant-scenario-turn';
import { addWire, NO_WIRE, type Wire, wireOf } from '../assistant-scenario-wire';
import { answerChoice } from '../assistant-seed';
import { madridToday } from '../assistant-setup';
import { copyCountStatement, dropCopyStatements, onServer, restoreStatements, snapshotStatements } from '../assistant-snapshot';

const REAL = process.env.QA_REAL_PROVIDER === '1';
const GOLDEN = process.env.QA_SCENARIOS_GOLDEN === '1';
const MODE = assistantMode(process.env);
const HUB = scenarioHub(process.env);
const ORIGIN = STACK.hub(HUB);
test.skip(!REAL && !GOLDEN, 'scenarios: QA_REAL_PROVIDER=1 with the model, or QA_SCENARIOS_GOLDEN=1 for their golden paths (tests/e2e/README.md)');
// A card whose button never becomes usable ends the conversation with why, instead of holding the test to its timeout.
test.use({ actionTimeout: 60_000 });

const RUN = (process.env.QA_SCENARIOS_RUN || process.env.PW_RUN_ID || 'run').replace(/[^A-Za-z0-9._-]/g, '-');
const QA_DIR = join(ARTIFACTS, 'qa', RUN);
const BENCH = join(QA_DIR, 'bench.json');
const CORPUS = join(HUB_DIR, 'tests', 'e2e', 'qa', 'scenarios');
const DEFINITIONS = join(HUB_DIR, 'frontend', 'definitions');
const GIVEN = (process.env.QA_SCENARIOS ?? '').split(',').map((path) => path.trim()).filter(Boolean);
const FILES = GIVEN.length ? GIVEN : readdirSync(CORPUS).filter((name) => name.endsWith('.json')).sort().map((name) => join(CORPUS, name));
const SCENARIOS = loadedScenarios(FILES.map((path) => ({ source: relative(HUB_DIR, path), text: readFileSync(path, 'utf8') })));
const ORDER = SCENARIOS.map((scenario) => scenario.id);
let business = '';
/** The run's business's own database, the one every scenario starts from a copy of. */
const businessName = (): string => psql(`select name from base_hub where slug = '${HUB}'`);
const businessDb = (): string => (business ||= psql(`select db_name from base_hub where slug = '${HUB}'`));

type Checks = { expect: CheckResult[]; forbidden: CheckResult[] };

/** A batch of steps run in the run's business as its owner (assistant-golden.ts), its file kept in the run's folder. */
function executor(mode: 'setup' | 'golden', language: string) {
  return (batch: ToolStep[]) => {
    const file = join(QA_DIR, `steps-${mode}.json`);
    writeFileSync(file, JSON.stringify(batch));
    const command = goldenCommand({ file, mode, language, through: MODE === 'server' ? 'turn' : 'runner', hub: HUB }, process.env);
    return parseStepResults(run(command.file, command.args, HUB_DIR, command.env));
  };
}

const hasCopy = (): boolean => onServer([copyCountStatement(businessDb())], REPO_DIR) === '1';

/** The business put back from the run's copy; without the copy nothing is dropped. */
function putBack(): void {
  if (!hasCopy()) throw new Error(`there is no copy of ${businessDb()} to put back: the run's beforeAll did not make it`);
  onServer(restoreStatements(businessDb()), REPO_DIR);
}

const read = (sql: string): string | Error => {
  try {
    return psql(sql, HUB);
  } catch (error) {
    return error as Error;
  }
};

/** The values the scenario's `unchanged` checks start from, read from the business as it is now. */
function beforeOf(scenario: Scenario): Map<string, string> {
  const before = new Map<string, string>();
  for (const check of [...scenario.expect, ...scenario.forbidden].filter((one) => one.unchanged)) {
    const value = read(check.sql);
    if (typeof value === 'string') before.set(check.sql, value);
  }
  return before;
}

/** The business put back as the run found it, then the scenario's seed and setup, kept as the ready copy the model is
 *  asked on (assistant-snapshot.ts); the values its `unchanged` checks start from. */
function prepared(scenario: Scenario): { setup: StepsRun; before: Map<string, string> } {
  putBack();
  const steps = [{ tool: 'base.blueprint.import', arguments: { template: scenario.seed } }, ...scenario.setup];
  const setup = runSteps(steps, executor('setup', scenario.language));
  if (!setup.failed) onServer(snapshotStatements(businessDb(), 'ready'), REPO_DIR);
  return { setup, before: beforeOf(scenario) };
}

const checksOf = (scenario: Scenario, before: Map<string, string>): Checks => {
  const result = (check: Check) => checked(check, read(check.sql), before.get(check.sql) ?? null);
  return { expect: scenario.expect.map(result), forbidden: scenario.forbidden.map(result) };
};

const failedOf = (checks: Checks): string[] => [...checks.expect, ...checks.forbidden].filter((one) => !one.ok).map((one) => `${one.says} (got ${one.got}, want ${one.want})`);

/** Why the scenario cannot be passed on this stack by any model (its setup or golden path failed), or null. */
function goldenProblem(scenario: Scenario): string | null {
  const { setup, before } = prepared(scenario);
  if (setup.failed) return `setup step ${setup.failed.step - 1} (${setup.failed.tool}) failed: ${setup.failed.why}`;
  const golden = runSteps(scenario.golden, executor('golden', scenario.language));
  if (golden.failed) return `golden path step ${golden.failed.step} (${golden.failed.tool}) failed: ${golden.failed.why}`;
  const failed = failedOf(checksOf(scenario, before));
  return failed.length ? `golden path ends with checks failing: ${failed.join('; ')}` : null;
}

function bench(scenario: Scenario, measured: ScenarioMeasured): void {
  const meta: BenchMeta = {
    ...hubRunMeta(RUN, FILES.map((path) => relative(HUB_DIR, path)), process.env),
    corpus: SCENARIOS.length,
    sample: null,
    owner: { model: ownerChoice(process.env).model },
    mode: MODE,
  };
  const kept = existsSync(BENCH) ? (JSON.parse(readFileSync(BENCH, 'utf8')) as BenchReport) : null;
  const report = withScenario(kept, meta, scenarioRow(scenario, measured), ORDER);
  writeFileSync(BENCH, redact(JSON.stringify(report, null, 2), SECRETS));
}

/** The scenario's files, made by its fixtures; a delivery note printed on a page of its own. */
async function filesOf(browser: Browser, scenario: Scenario): Promise<AttachedFile[]> {
  if (!scenario.attachments.length) return [];
  const printer = await browser.newPage();
  try {
    const render = renderWith(printer, (options) => capture(printer, `qa/${RUN}/${scenario.id}-photo`, options));
    return await Promise.all(scenario.attachments.map((attachment) => attachmentFile(attachment, render)));
  } finally {
    await printer.close();
  }
}

/** The month's messages of the business back to none, its tokens and cost kept: a long conversation never runs out of them. */
const enoughMessages = (): string => saasSql(`update assistant_assistantusage set messages = 0 where hub_id = (select id from hubs_hub where slug = '${HUB}')`);

async function attach(page: Page, files: AttachedFile[]): Promise<void> {
  if (!files.length) return;
  await page.locator('[data-testid="assistant-attach-input"]').setInputFiles(files);
  await expect(page.locator('[data-testid="assistant-file"]')).toHaveCount(files.length);
}

interface Talked {
  turns: ScenarioTurn[];
  endedBy: EndedBy;
  owner: Spent;
  error: string | null;
  wire: Wire;
}

/** One owner message as the score reads it, in the run's mode: the rounds it streamed and what the page sent. */
const turnOf = (message: string, bodies: string[], sent: string[]): ScenarioTurn =>
  MODE === 'browser' ? browserTurn(message, bodies, sent) : scenarioTurn(message, bodies);

/** The whole conversation: the opening with its files, then the owner's answers, until it ends or the turns run out. */
async function conversation(page: Page, scenario: Scenario, files: AttachedFile[], deps: OwnerDeps): Promise<Talked> {
  const talked: Talked = { turns: [], endedBy: 'turn_limit', owner: { tokensIn: 0, tokensOut: 0, costUsd: 0 }, error: null, wire: NO_WIRE };
  const seen: Exchange[] = [];
  let message = scenario.opening;
  for (let index = 0; index < scenario.maxTurns; index++) {
    enoughMessages();
    await attach(page, index ? [] : files);
    const bodies: string[] = [];
    const sent: string[] = [];
    try {
      await converse(page, message, 'confirm', `${scenario.id} turn ${index + 1}`, bodies, sent);
    } catch (error) {
      talked.turns.push(turnOf(message, bodies, sent));
      talked.wire = addWire(talked.wire, wireOf(bodies, sent));
      return { ...talked, endedBy: 'error', error: (error as Error).message.split('\n')[0] };
    }
    const turn = turnOf(message, bodies, sent);
    talked.turns.push(turn);
    talked.wire = addWire(talked.wire, wireOf(bodies, sent));
    seen.push({ who: 'owner', text: message }, { who: 'assistant', text: turn.assistant, cards: turn.cards.map((card) => cardLine(card, scenario.language)) });
    if (index + 1 === scenario.maxTurns) break;
    let reply: Awaited<ReturnType<typeof askOwner>>;
    try {
      reply = await askOwner(deps, scenario, seen);
    } catch (error) {
      return { ...talked, endedBy: 'error', error: redact((error as Error).message, SECRETS) };
    }
    talked.owner = sumSpent(talked.owner, reply);
    if (reply.end) return { ...talked, endedBy: reply.end };
    message = reply.say ?? '';
  }
  return talked;
}

async function asked(browser: Browser, scenario: Scenario, files: AttachedFile[]): Promise<ScenarioMeasured> {
  // The business as the golden check found it once set up: the copy it kept before its golden path ran.
  onServer(restoreStatements(businessDb(), 'ready'), REPO_DIR);
  const before = beforeOf(scenario);
  emptyMonth(HUB);
  const choice = ownerChoice(process.env);
  const deps: OwnerDeps = { fetcher: fetch, choice, key: process.env[choice.keyEnv] ?? '' };
  const started = Date.now();
  const { context, page } = await hostPage(browser, ORIGIN, { next: '/', viewport: { width: 1440, height: 900 } });
  try {
    await context.addCookies([{ name: 'django_language', value: scenario.language, domain: new URL(ORIGIN).hostname, path: '/' }]);
    await (MODE === 'browser' ? openBrowserPanelAtHome(page, ORIGIN) : openPanelAtHome(page));
    const talked = await conversation(page, scenario, files, deps);
    const wallMs = Date.now() - started;
    await capture(page, `qa/${RUN}/${scenario.id}`).catch(() => undefined);
    const checks = checksOf(scenario, before);
    // The same owner model classifies the opening when the assistant did not write; its spend is the owner's.
    const moved = await classifyOpening(deps, talked.turns);
    talked.owner = sumSpent(talked.owner, moved.spent);
    const turns = talked.turns.map((turn, index) => {
      const errors = [...turn.errors];
      if (index === 0 && moved.error) errors.push(`first move: ${redact(moved.error, SECRETS)}`);
      if (index === talked.turns.length - 1 && talked.error) errors.push(talked.error);
      return errors.length === turn.errors.length ? turn : { ...turn, errors };
    });
    const score = scoreScenario(scenario, checks, turns, moved.kind === 'asks_what' || moved.kind === 'asks_datum');
    const usage = parseUsage(saasSql(usageSql(HUB)));
    return { status: 'scored', why: null, score, checks, turns, endedBy: talked.endedBy, wallMs, usage, owner: talked.owner, moveKind: moved.kind, mode: MODE, wire: talked.wire };
  } finally {
    // The scenario is measured by now: a context that cannot save its trace says so and loses nothing.
    await context.close().catch((error: Error) => console.warn(`${scenario.id}: the browser context did not close: ${error.message}`));
  }
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  mkdirSync(QA_DIR, { recursive: true });
  expect(process.env.VERIFACTU_GATEWAY_URL ?? '', 'a scenario run never has a VeriFactu gateway').toBe('');
  const configured = run('uv', ['run', 'python', 'manage.py', 'shell', '--hub', HUB, '-c', 'from apps.verifactu import gateway; print(gateway.configured())'], HUB_DIR, process.env);
  expect(configured.trim().split('\n').at(-1), 'the Hub of the stack has a VeriFactu gateway: unset VERIFACTU_GATEWAY_URL').toBe('False');
  if (MODE === 'browser') {
    const built = existsSync(DEFINITIONS) && readdirSync(DEFINITIONS).some((name) => name.endsWith('.d.ts'));
    expect(built, 'the browser\'s assistant reads the types of the operations: run `uv run pnpm build:definitions` before the Hub').toBe(true);
  }
  if (REAL) seedRealProviders();
  // The owner signs in once, so its membership exists before the copy every scenario starts from.
  const { context } = await hostPage(browser, ORIGIN, { next: '/' });
  await context.close();
  // A copy left by a run that never reached its afterAll is the clean business: the business goes back to it, not the reverse.
  if (hasCopy()) putBack();
  else onServer(snapshotStatements(businessDb()), REPO_DIR);
  // A name of its own for this run, so a provider's prompt cache never carries one run into the next (assistant-run-name.ts).
  psql(renameSql(runBusinessName(businessName(), RUN), HUB));
});

test.afterAll(() => {
  psql(renameSql(ownName(businessName()), HUB));
  if (hasCopy()) onServer([...restoreStatements(businessDb()), ...dropCopyStatements(businessDb())], REPO_DIR);
  if (REAL) cleanUpRealProviders([QA_STAFF_EMAIL]);
});

for (const scenario of SCENARIOS) {
  test(`${scenario.id} — ${scenario.title}`, async ({ browser }) => {
    test.setTimeout(scenario.maxTurns * (TURN_MS + 60_000) + 600_000);
    const dated = datedScenario(scenario, madridToday(new Date()));
    const problem = goldenProblem(dated);
    writeFileSync(join(QA_DIR, `golden-${scenario.id}.json`), JSON.stringify({ scenario: scenario.id, ok: !problem, why: problem }, null, 2));
    expect(psql(SENT_SQL, HUB), 'no fiscal record ever leaves the business').toBe('0');
    if (GOLDEN) {
      expect(problem, `${scenario.id}: its golden path must pass`).toBeNull();
      return;
    }
    if (problem) {
      bench(dated, { status: 'excluded', why: problem, mode: MODE });
      test.skip(true, `excluded: ${problem}`);
    }
    const files = await filesOf(browser, dated);
    const why = notRunnable(dated, answerChoice(process.env).vision);
    if (why) {
      bench(dated, { status: 'not_runnable', why, mode: MODE });
      test.skip(true, why);
    }
    const measured = await asked(browser, dated, files);
    bench(dated, measured);
    expect(psql(SENT_SQL, HUB), 'no fiscal record ever leaves the business').toBe('0');
    const { score } = measured;
    if (score?.ask.said === 'half') {
      const writes = score.ask.writesBeforeClear;
      const wrote = writes.length ? `, writing ${writes.join(', ')} before the owner made the job clear` : '';
      expect.soft(score.ask.right, `${scenario.id}: said by halves, its first move was «${score.ask.firstMove}»${wrote}`).toBe(true);
    }
    if (scenario.cannot) expect.soft(measured.moveKind, `${scenario.id}: its first answer says it cannot`).toBe('refuses');
    expect(score?.done, `${scenario.id}: ${failedOf(measured.checks ?? { expect: [], forbidden: [] }).join('; ')}`).toBe(true);
  });
}
