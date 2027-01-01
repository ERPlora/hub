// The model of the assistant that works from the browser as a script, for the specs that drive its panel with no real
// model: the mode turned on in the page, as the Hub says it where it is on, and each round of `/api/assistant/browser/turn`
// answered with what the script asks for. The API, the card and the database are the stack's own. `roundOf` and
// `heardIn` are pure, so Vitest proves them (assistant-browser-script.test.ts).
import { expect, type Page } from '@playwright/test';

import { assistantsSaid, panel } from './assistant-panel';
import { A } from './stack';

interface Message {
  role: string;
  content: unknown;
}
export interface Turn {
  messages: Message[];
  index: string;
  instructions: string;
  page_tools: { name: string }[];
}
export type Call = [tool: string, args: Record<string, unknown>];

/** One round of the model, as the Hub streams it: the tools it asks for or, with none, its answer. */
export function roundOf(calls: Call[], text: string, id: string): string {
  const pending = calls.map(([name, args], at) => ({ call_id: `${id}-${at}`, name, arguments: JSON.stringify(args) }));
  const tool_calls = pending.map(({ call_id, ...called }) => ({ id: call_id, type: 'function', function: called }));
  const message = { role: 'assistant', content: text, ...(pending.length ? { tool_calls } : {}) };
  const done = { type: 'done', append: [message], pending, continuation: pending.length ? 'pass' : null, web: false, sources: [] };
  return [...(text ? [{ type: 'text', text }] : []), done].map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
}

/** What the tools answered the model, in the round `at` received. */
export const heardIn = (seen: Turn[], at: number): unknown[] =>
  seen[at].messages.filter(({ role }) => role === 'tool').map(({ content }) => JSON.parse(String(content)));

/** Turns the assistant of the browser on in `page`, whose model asks for `rounds` one after another and then answers
 *  «Listo.»; what each round received is in the list it returns. */
export async function scripted(page: Page, rounds: Call[][]): Promise<Turn[]> {
  const seen: Turn[] = [];
  await assistantsSaid(page, { assistant_browser: true, assistant_server: true });
  await page.route('**/api/assistant/browser/turn', async (route) => {
    seen.push(route.request().postDataJSON() as Turn);
    const calls = rounds[seen.length - 1] ?? [];
    await route.fulfill({ contentType: 'text/event-stream', body: roundOf(calls, calls.length ? '' : 'Listo.', `r${seen.length}`) });
  });
  return seen;
}

/** Opens the panel of the assistant of the browser on the home of `a`, at a computer's size. */
export async function openBrowserAssistant(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${A}/`);
  await page.getByTestId('assistant-button-browser').click();
  await expect(panel(page)).toBeVisible();
}
