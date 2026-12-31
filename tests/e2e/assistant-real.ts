// The browser and stack side of the assistant's QA with the REAL model, shared by qa/assistant-battery.spec.ts (the
// battery of the QA plan) and qa/assistant-probes.spec.ts (layer 2: the probes): the commands of the stack's Hub and
// SaaS (keys never in their output), the once-per-run seed of the real providers and the documentation index, and a
// whole conversation in the panel (assistant-panel.ts) as a real model leads it: ask, decide the card, read the answer.
// What can be proved without a browser lives in assistant-battery.ts and assistant-probes*.ts, with their Vitest tests.
import { execFileSync } from 'node:child_process';

import { expect, type Locator, type Page, type Response } from '@playwright/test';

import { HUB_DIR, REPO_DIR } from './paths';
import { cleanupCommand, type Meta, observe, redact, type Seeded } from './assistant-battery';
import { turnMode } from './assistant-mode';
import { answers, box, card, panel, send } from './assistant-panel';
import { seedCommand, seedSecrets } from './assistant-seed';
import { cardsSoFar, followTurn } from './assistant-turn-end';
import { STACK } from './stack';

/** The checkout of the stack's SaaS (`E2E_SAAS_DIR`). */
export const SAAS_DIR = process.env.E2E_SAAS_DIR ?? '';
/** Every API key of the run (the real providers', a model under test's and the simulated owner's): taken out of every
 *  output, report and state written. */
export const SECRETS = seedSecrets(process.env);
/** A real model may think for a while: one turn, card included. */
export const TURN_MS = 240_000;
/** More rounds than this after one message is a model calling tools in a loop: the turn is stopped and fails. */
export const MAX_ROUNDS = 20;

/** A command of the stack's Hub or SaaS; its output without any key. */
export function run(file: string, args: string[], cwd: string, env: NodeJS.ProcessEnv): string {
  try {
    return execFileSync(file, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    const failed = error as { stdout?: string; stderr?: string; message: string };
    throw new Error(redact(`${file} ${args[0] ?? ''} … failed in ${cwd}: ${failed.stderr || failed.stdout || failed.message}`.slice(0, 4000), SECRETS));
  }
}

/** One statement on the stack's SaaS database. */
export function saasSql(sql: string): string {
  return execFileSync('docker', ['compose', 'exec', '-T', 'postgres', 'psql', '-U', 'hub', '-d', STACK.saasDatabase, '-At', '-c', sql], {
    cwd: REPO_DIR,
    encoding: 'utf8',
  }).trim();
}

/** This month's messages of the business `hub` emptied: a run never stops on the plan's allowance. */
export function emptyMonth(hub = 'a'): void {
  saasSql(`delete from assistant_assistantusage where hub_id = (select id from hubs_hub where slug = '${hub}')`);
}

/**
 * Once per run: the Hub's apps registered in the SaaS (`register_apps`: their documentation), the real providers set
 * through the SaaS's own operations (`SEED_PY` of assistant-seed.ts), the documentation indexed (`index_docs`, idempotent) and the chunks
 * counted per source. Returns what the report says of them.
 */
export function seedRealProviders(): Omit<Meta, 'run'> {
  expect(SAAS_DIR, 'E2E_SAAS_DIR: the checkout of the stack\'s SaaS (tests/e2e/README.md)').not.toBe('');
  run('uv', ['run', 'python', 'manage.py', 'register_apps'], HUB_DIR, { ...process.env, SHARED_DB_NAME: STACK.saasDatabase });
  const seed = seedCommand(process.env, STACK.saasDatabase);
  const seeded = run(seed.file, seed.args, SAAS_DIR, seed.env).trim().split('\n').at(-1) ?? '{}';
  const models = JSON.parse(seeded) as Seeded;
  run('uv', ['run', 'python', 'manage.py', 'index_docs'], SAAS_DIR, { ...process.env, DB_NAME: STACK.saasDatabase });
  const chunks = Object.fromEntries(
    saasSql('select source, count(*) from assistant_docchunk group by source order by source')
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [source, count] = line.split('|');
        return [source, Number(count)];
      }),
  );
  return { ...models, chunks };
}

/**
 * Takes out of the stack's SaaS what a run left there: the accounts `emails` (no key is ever in its database). Each
 * spec calls it in its `afterAll`, so it runs whether the run passed or failed; without `E2E_SAAS_DIR` nothing could
 * have been seeded. It refuses the shared SaaS database, as the seed does.
 */
export function cleanUpRealProviders(emails: string[]): void {
  if (!SAAS_DIR) return;
  const command = cleanupCommand(process.env, STACK.saasDatabase, emails);
  run(command.file, command.args, SAAS_DIR, command.env);
}

/** The turn stopped from the panel, as a person stops it, and failed: it went past `MAX_ROUNDS` rounds. */
async function cutLoop(page: Page, label: string): Promise<never> {
  await panel(page).locator('[data-testid="assistant-stop"]').click({ timeout: 5_000 }).catch(() => undefined);
  throw new Error(`${label}: more than ${MAX_ROUNDS} rounds after one message, stopped as a loop`);
}

/** The word a card asks to type, as a person reads it on the card: the browser's assistant makes its cards in the
 *  page, so no answer it streams carries the word. */
async function wordOf(open: Locator, bodies: string[]): Promise<string> {
  const shown = await open.locator('.ep-confirm-dialog__prompt strong').textContent();
  return shown?.trim() || (observe(bodies).cards.at(-1)?.confirmWord ?? '');
}

/** Confirms the card on view (typing its word when it asks one) or cancels it, and waits until that card has gone. */
async function decideCard(page: Page, shown: Locator, decide: 'confirm' | 'cancel', bodies: string[]): Promise<'confirmed' | 'cancelled'> {
  const button = decide === 'confirm' ? 'submit' : 'cancel';
  const id = await shown.getAttribute('id');
  const open = id ? page.locator(`[id="${id}"]`) : shown;
  const typing = open.locator('[data-testid="assistant-confirm-input"] input');
  if (button === 'submit' && (await typing.isVisible())) await typing.fill(await wordOf(open, bodies));
  await open.locator(`[data-testid="assistant-confirm-${button}"]`).click();
  await expect(open).toBeHidden();
  return button === 'submit' ? 'confirmed' : 'cancelled';
}

/**
 * Asks `question` and follows the turn to its end: a card is confirmed (typing its word when it asks one) or cancelled
 * as `decide` says; returns every streamed answer of the turn, in either mode of the assistant (also kept in `bodies`,
 * so a turn that never ends still shows what it streamed), what was decided and when the last answer had come. In the
 * browser's mode the page sends what its tools answered with the next round: each round's request goes to `sent`.
 * `label` names the question in a timeout; a turn of more than `MAX_ROUNDS` rounds is stopped and fails.
 */
export async function converse(
  page: Page,
  question: string,
  decide: 'confirm' | 'cancel',
  label: string,
  bodies: string[] = [],
  sent: string[] = [],
): Promise<{ bodies: string[]; decided: 'confirmed' | 'cancelled' | 'none'; endedAt: number }> {
  const reading: Promise<void>[] = [];
  let endedAt = Date.now();
  let rounds = 0;
  let browser = false;
  let answered = 0;
  const heard = (response: Response) => {
    const mode = turnMode(response.url());
    if (!mode) return;
    rounds += 1;
    browser ||= mode === 'browser';
    if (mode === 'browser') sent.push(response.request().postData() ?? '');
    reading.push(
      response.text().then(
        (text) => {
          bodies.push(text);
          endedAt = Date.now();
        },
        () => undefined,
      ),
    );
  };
  page.on('response', heard);
  let decided: 'confirmed' | 'cancelled' | 'none' = 'none';
  const cardsHeard = async () => {
    await Promise.all(reading);
    return cardsSoFar({ browser, announced: observe(bodies).cards.length, decided: answered });
  };
  try {
    const before = await answers(page).count();
    await box(page).fill(question);
    await box(page).press('Enter');
    await expect(answers(page)).toHaveCount(before + 1, { timeout: TURN_MS });
    // A card already decided may stay in the page, hidden, while the next one opens: only the one on view is decided.
    const shown = card(page).filter({ visible: true }).first();
    const screen = {
      cardShown: async () => {
        if (rounds > MAX_ROUNDS) await cutLoop(page, label);
        return shown.isVisible();
      },
      cardsHeard,
      answer: async () => {
        decided = await decideCard(page, shown, decide, bodies);
        answered += 1;
      },
      idle: () => send(page).isVisible(),
      pause: () => page.waitForTimeout(250),
      now: Date.now,
    };
    const { ended } = await followTurn(screen, TURN_MS);
    expect(ended, `${label}: the turn did not end within ${TURN_MS} ms`).toBe(true);
    await Promise.all(reading);
  } finally {
    page.off('response', heard);
  }
  return { bodies, decided, endedAt };
}

/** Every answer of the assistant in the panel, as a person reads it. */
export async function answerOf(page: Page): Promise<string> {
  return (await panel(page).locator('[data-testid="assistant-bubble-assistant"]').allInnerTexts()).join('\n\n').trim();
}

/** The notices the panel shows under the answers (`claimed_change`…). */
export async function noticesOf(page: Page): Promise<string[]> {
  const ids = await panel(page)
    .locator('[data-testid^="assistant-notice-"]')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-testid') ?? ''));
  return ids.map((id) => id.replace('assistant-notice-', ''));
}
