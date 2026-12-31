// The assistant's two tools of the screen, with no model: built in the page from their module with the app's own router,
// as the assistant gets them, and called as it calls them. What the tools answered is printed, for the record of what the
// model hears.
import type { Page } from '@playwright/test';

import { STACK } from './stack';

/** The module as Vite serves it to the page (the stack runs the app from its sources). */
const MODULE = `http://localhost:${STACK.vitePort}/static/spa/base/frontend/lib/screen/tools.ts`;
const DRAFTS = `http://localhost:${STACK.vitePort}/static/spa/base/frontend/lib/screen/drafts.ts`;

export interface Numbered {
  n: number;
  label: string;
}
export interface Reading {
  title: string;
  window?: true;
  forms?: { fields: (Numbered & { kind: string })[]; buttons: Numbered[] }[];
  fields?: (Numbered & { kind: string })[];
  buttons: Numbered[];
  rows?: { n: number; text: string }[];
  text?: string;
}
export interface Filled {
  fields: { field: number; label?: string; status: string; value?: unknown }[];
}

type Driven = Window & {
  __screenModule?: { screenTools: (router: unknown, drafts: unknown) => { name: string; run: (args: object, signal: AbortSignal, call: object) => Promise<{ parts: { answer: unknown } }> }[] };
  __drafts?: { sent: (input: unknown) => void };
  __screen?: (name: string, args: object) => Promise<unknown>;
};

/** The two tools in the page: the modules imported as a string, so the spec's own build leaves the `import()` alone. */
export async function withScreenTools(page: Page): Promise<void> {
  await page.evaluate(
    `Promise.all([import(${JSON.stringify(MODULE)}), import(${JSON.stringify(DRAFTS)})]).then(([module, drafts]) => { window.__screenModule = module; window.__drafts = new drafts.Drafts(); })`,
  );
  await page.evaluate(() => {
    const driven = window as Driven;
    const app = (document.querySelector('#app') as Element & { __vue_app__: { config: { globalProperties: { $router: unknown } } } }).__vue_app__;
    const tools = driven.__screenModule!.screenTools(app.config.globalProperties.$router, driven.__drafts);
    const call = { call_id: 'e2e', continuation: null, confirm: async () => ({ approved: false }), read: [], attached: false };
    driven.__screen = async (name, args) => (await tools.find((tool) => tool.name === name)!.run(args, new AbortController().signal, call)).parts.answer;
  });
}

export async function use<T = Reading>(page: Page, name: string, args: object = {}): Promise<T> {
  const answer = await page.evaluate(([tool, given]) => (window as Driven).__screen!(tool, given), [name, args] as const);
  console.log(`${name} ${JSON.stringify(args)} → ${JSON.stringify(answer).length} characters: ${JSON.stringify(answer)}`);
  return answer as T;
}

/** What the assistant's write that sent `input` tells the screen, as the assistant does once it has run. */
export async function sentByTheAssistant(page: Page, input: object): Promise<void> {
  await page.evaluate((given) => (window as Driven).__drafts!.sent(given), input);
}

export interface Timed<T> {
  answer: T;
  ms: number;
  /** The test ids of the boxes that took the focus asking for a keyboard (not `inputmode="none"`). */
  keyboard: string[];
}

/** How long a moment after the tool ends is watched too: a list or a calendar closing gives the focus back late. */
const AFTER_MS = 500;

/** Calls a tool as `use` does, timed in the page, and says each box that took the focus meanwhile asking for a keyboard,
 *  which a tablet opens over the form. */
export async function timedUse<T = Reading>(page: Page, name: string, args: object = {}): Promise<Timed<T>> {
  const timed = await page.evaluate(
    async ([tool, given, after]) => {
      const keyboard: string[] = [];
      const heard = ({ target }: FocusEvent) => {
        if (!(target instanceof Element) || !target.matches('input, textarea') || target.getAttribute('inputmode') === 'none') return;
        keyboard.push(target.closest('[data-testid]')?.getAttribute('data-testid') ?? target.tagName);
      };
      document.addEventListener('focusin', heard, true);
      try {
        const started = performance.now();
        const answer = await (window as Driven).__screen!(tool, given);
        const ms = Math.round(performance.now() - started);
        await new Promise((resolve) => setTimeout(resolve, after));
        return { answer, ms, keyboard };
      } finally {
        document.removeEventListener('focusin', heard, true);
      }
    },
    [name, args, AFTER_MS] as const,
  );
  console.log(`${name} ${JSON.stringify(args)} took ${timed.ms} ms, keyboard asked by [${timed.keyboard.join(', ')}]: ${JSON.stringify(timed.answer)}`);
  return timed as Timed<T>;
}

export const everyField = (reading: Reading) => [...(reading.fields ?? []), ...(reading.forms ?? []).flatMap((form) => form.fields)];
export const everyButton = (reading: Reading) => [...reading.buttons, ...(reading.forms ?? []).flatMap((form) => form.buttons)];

export function named<T extends Numbered>(list: T[], label: RegExp): T {
  const found = list.find((one) => label.test(one.label));
  if (!found) throw new Error(`no ${label} in ${list.map((one) => one.label).join(' | ')}`);
  return found;
}
