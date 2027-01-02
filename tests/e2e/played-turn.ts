// The assistant's turn played by a spec: the answer stream the Hub sends, so a page's tool runs as in a real turn.
import type { Page } from '@playwright/test';

export type Call = { call_id: string; name: string; arguments: string };
export type Body = { messages: { role: string; content?: unknown; tool_call_id?: string }[]; page_tools?: { name: string; description?: string }[]; page_now?: Record<string, Record<string, unknown>> };
/** How a round is answered: a stream, one written from the round's request, or `null`, held until `release`. */
export type Answer = string | ((body: Body) => string) | null;

const sse = (...frames: unknown[]) => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');
const done = (append: unknown[], pending: Call[] = []) => sse({ type: 'done', append, pending, continuation: pending.length ? 'next' : null, web: false, sources: [] });

/** A round that answers `text`. */
export const says = (text: string) => sse({ type: 'text', text }) + done([{ role: 'assistant', content: text }]);

export const call = (id: string, name: string, args: unknown): Call => ({ call_id: id, name, arguments: JSON.stringify(args) });

const toolCalls = (calls: Call[]) => calls.map((c) => ({ id: c.call_id, type: 'function', function: { name: c.name, arguments: c.arguments } }));

/** A round that asks for `calls`. */
export const asks = (...calls: Call[]) => done([{ role: 'assistant', content: '', tool_calls: toolCalls(calls) }], calls);

/** A round in which the Hub ran its tool `read`, which answered `result`, and that then asks for `calls`. */
export const readThenAsks = (read: Call, result: unknown, ...calls: Call[]) =>
  done(
    [
      { role: 'assistant', content: '', tool_calls: toolCalls([read]) },
      { role: 'tool', tool_call_id: read.call_id, content: JSON.stringify(result) },
      { role: 'assistant', content: '', tool_calls: toolCalls(calls) },
    ],
    calls,
  );

/** What the page answered to the last call of the round's request, as the model hears it. */
export const lastHeard = (body: Body): unknown => JSON.parse(String(body.messages.at(-1)?.content ?? 'null'));

/** The turn of the assistant played by the spec: each round answered by the next of `script` (`Answer`). */
export function playedTurn(page: Page) {
  const bodies: Body[] = [];
  const script: Answer[] = [];
  let release = () => {};
  void page.route('**/api/assistant/browser/turn', async (request) => {
    const body = request.request().postDataJSON() as Body;
    bodies.push(body);
    const next = script.shift();
    const answer = typeof next === 'function' ? next(body) : next;
    if (answer) return request.fulfill({ status: 200, contentType: 'text/event-stream', body: answer });
    await new Promise<void>((resolve) => (release = resolve));
    await request.abort().catch(() => undefined);
  });
  /** The tools of the open pages a round offered, without the assistant's own (`hub_*`, `screen_*`). */
  const offered = (round: number) => bodies[round]?.page_tools?.map((tool) => tool.name).filter((name) => !/^(hub|screen)_/.test(name));
  return { bodies, script, offered, release: () => release() };
}
