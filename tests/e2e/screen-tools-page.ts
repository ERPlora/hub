// The assistant's two tools of the screen, with no model: built in the page from their module with the app's own router,
// as the assistant gets them, and called as it calls them. What the tools answered is printed, for the record of what the
// model hears.
import type { Page } from '@playwright/test';

import { STACK } from './stack';

/** The module as Vite serves it to the page (the stack runs the app from its sources). */
const MODULE = `http://localhost:${STACK.vitePort}/static/spa/base/frontend/lib/screen/tools.ts`;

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
  __screenModule?: { screenTools: (router: unknown) => { name: string; run: (args: object, signal: AbortSignal, call: object) => Promise<unknown> }[] };
  __screen?: (name: string, args: object) => Promise<unknown>;
};

/** The two tools in the page: the module imported as a string, so the spec's own build leaves the `import()` alone. */
export async function withScreenTools(page: Page): Promise<void> {
  await page.evaluate(`import(${JSON.stringify(MODULE)}).then((module) => { window.__screenModule = module; })`);
  await page.evaluate(() => {
    const driven = window as Driven;
    const app = (document.querySelector('#app') as Element & { __vue_app__: { config: { globalProperties: { $router: unknown } } } }).__vue_app__;
    const tools = driven.__screenModule!.screenTools(app.config.globalProperties.$router);
    const call = { call_id: 'e2e', continuation: null, confirm: async () => ({ approved: false }), read: [], attached: false };
    driven.__screen = (name, args) => tools.find((tool) => tool.name === name)!.run(args, new AbortController().signal, call);
  });
}

export async function use<T = Reading>(page: Page, name: string, args: object = {}): Promise<T> {
  const answer = await page.evaluate(([tool, given]) => (window as Driven).__screen!(tool, given), [name, args] as const);
  console.log(`${name} ${JSON.stringify(args)} → ${JSON.stringify(answer).length} characters: ${JSON.stringify(answer)}`);
  return answer as T;
}

export const everyField = (reading: Reading) => [...(reading.fields ?? []), ...(reading.forms ?? []).flatMap((form) => form.fields)];
export const everyButton = (reading: Reading) => [...reading.buttons, ...(reading.forms ?? []).flatMap((form) => form.buttons)];

export function named<T extends Numbered>(list: T[], label: RegExp): T {
  const found = list.find((one) => label.test(one.label));
  if (!found) throw new Error(`no ${label} in ${list.map((one) => one.label).join(' | ')}`);
  return found;
}
