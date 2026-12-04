// The assistant's turn played by a spec: the answer stream the Hub sends, so a page's tool runs as in a real turn.
import type { Page } from '@playwright/test';

export type Call = { call_id: string; name: string; arguments: string };
export type Body = { messages: { role: string; content?: unknown; tool_call_id?: string }[]; page_tools?: { name: string }[]; pending?: Call[] };

const sse = (...frames: unknown[]) => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
const done = (append: unknown[], pending: Call[] = []) => sse({ type: 'done', append, pending, continuation: pending.length ? 'next' : null, web: false, sources: [] });

/** A round that answers `text`. */
export const says = (text: string) => sse({ type: 'text', text }) + done([{ role: 'assistant', content: text }]);

export const call = (id: string, name: string, args: unknown): Call => ({ call_id: id, name, arguments: JSON.stringify(args) });

/** A round that asks for `calls`. */
export const asks = (...calls: Call[]) =>
  done([{ role: 'assistant', content: '', tool_calls: calls.map((c) => ({ id: c.call_id, type: 'function', function: { name: c.name, arguments: c.arguments } })) }], calls);

/** The turn played by the spec: each round answered by the next of `script`; `null` holds the round until `release`. */
export function playedTurn(page: Page) {
  const bodies: Body[] = [];
  const script: (string | null)[] = [];
  let release = () => {};
  void page.route('**/api/assistant/turn', async (route) => {
    bodies.push(route.request().postDataJSON() as Body);
    const answer = script.shift();
    if (answer) return route.fulfill({ status: 200, contentType: 'text/event-stream', body: answer });
    await new Promise<void>((resolve) => (release = resolve));
    await route.abort().catch(() => undefined);
  });
  const offered = (round: number) => bodies[round]?.page_tools?.map((tool) => tool.name);
  return { bodies, script, offered, release: () => release() };
}
