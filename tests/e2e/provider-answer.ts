export interface ProviderAnswer {
  status: number;
  frames: unknown[];
  delayMs: number;
}

export type Asked = readonly [name: string, args: Record<string, unknown>];

const chunk = (delta: Record<string, unknown>, finish: string | null = null) => ({
  object: 'chat.completion.chunk',
  choices: [{ index: 0, delta, finish_reason: finish }],
});
const usage = { object: 'chat.completion.chunk', choices: [], usage: { prompt_tokens: 900, completion_tokens: 60 } };
const pieces = (value: string) => (value.match(/[\s\S]{1,24}/g) ?? []).map((piece) => chunk({ content: piece }));

export function text(value: string, delayMs = 0): ProviderAnswer {
  return { status: 200, delayMs, frames: [...pieces(value), chunk({}, 'stop'), usage] };
}

export function calls(asked: readonly Asked[], said = ''): ProviderAnswer {
  const id = Date.now().toString(36);
  const fragments = asked.flatMap(([name, args], index) => [
    chunk({ tool_calls: [{ index, id: `call_${id}_${index}`, type: 'function', function: { name, arguments: '' } }] }),
    chunk({ tool_calls: [{ index, function: { arguments: JSON.stringify(args) } }] }),
  ]);
  return { status: 200, delayMs: 0, frames: [...pieces(said), ...fragments, chunk({}, 'tool_calls'), usage] };
}

export const call = (name: string, args: Record<string, unknown>, said = '') => calls([[name, args]], said);

interface CallPiece {
  index: number;
  function: { name?: string; arguments: string };
}
interface Said {
  choices: { delta: { content?: string; tool_calls?: CallPiece[] }; finish_reason: string | null }[];
}

const offers = (tools: unknown, name: string) =>
  Array.isArray(tools) && tools.some((tool: { function?: { name?: string } }) => tool.function?.name === name);
const choicesOf = (answer: ProviderAnswer) => (answer.frames as Said[]).flatMap((frame) => frame.choices);

/** `answer` as a turn of an automation's step gives it: its words with the `answer` tool, when `tools` offer it. */
export function handedOver(answer: ProviderAnswer, tools: unknown): ProviderAnswer {
  const choices = choicesOf(answer);
  if (!offers(tools, 'answer') || !choices.some((choice) => choice.finish_reason === 'stop')) return answer;
  const words = choices.map((choice) => choice.delta.content ?? '').join('');
  return { ...call('answer', { text: words }), delayMs: answer.delayMs };
}

type Message = { role?: string; content?: unknown };

/** `answer` with each operation its script asks for by its tool's name (`task__task__create`) asked instead with the tool
 *  `toolOf` names for it, the operation and its input as its arguments (and `summary`, the operation, for `hub_write`). */
function reasked(answer: ProviderAnswer, toolOf: (operation: string) => string): ProviderAnswer {
  const pieces = choicesOf(answer).flatMap((choice) => choice.delta.tool_calls ?? []);
  const names = pieces.filter((piece) => piece.function.name);
  if (!names.some((piece) => piece.function.name!.includes('__'))) return answer;
  const asked = names.map(({ index, function: { name } }): Asked => {
    const operation = name!.replaceAll('__', '.');
    const input = JSON.parse(pieces.filter((piece) => piece.index === index).map((piece) => piece.function.arguments).join('')) as Record<string, unknown>;
    const tool = toolOf(operation);
    return [tool, tool === 'hub_write' ? { operation, input, summary: operation } : { operation, input }];
  });
  const words = choicesOf(answer).map((choice) => choice.delta.content ?? '').join('');
  return { ...calls(asked, words), delayMs: answer.delayMs };
}

/** The operation a script asks for by its tool's name, asked with the tool of the agent that runs it: `read` or `write`,
 *  as the contract its instructions tell of it says. */
export function throughTheAgent(answer: ProviderAnswer, messages: Message[], tools: unknown): ProviderAnswer {
  if (!offers(tools, 'write')) return answer;
  const told = String(messages[0]?.content ?? '');
  return reasked(answer, (operation) => (told.includes(`${operation}: {"kind":"query"`) ? 'read' : 'write'));
}

/** Whether the index of the operations in `told` (`demo: item(create!, list)`, a write marked with `!`) marks `operation`
 *  as a write. */
function markedWrite(told: string, operation: string): boolean {
  const [app, entity, action] = operation.split('.');
  const line = told.split('\n').find((one) => one.startsWith(`${app}: `)) ?? '';
  return new RegExp(`\\b${entity}\\([^)]*\\b${action}!`).test(line);
}

/** The operation a script asks for by its tool's name, asked with the tools of the assistant of the browser: `hub_write`
 *  for a write its index marks, `hub_read` for the rest. */
export function throughThePage(answer: ProviderAnswer, messages: Message[], tools: unknown): ProviderAnswer {
  if (!offers(tools, 'hub_write')) return answer;
  const told = messages.filter((message) => message.role === 'system').map((message) => String(message.content ?? '')).join('\n');
  return reasked(answer, (operation) => (markedWrite(told, operation) ? 'hub_write' : 'hub_read'));
}

/** `answer` as the turn that offers `tools` gives it: the agent's or the browser's assistant's, with their own. */
export const withTheTools = (answer: ProviderAnswer, messages: Message[], tools: unknown): ProviderAnswer =>
  throughThePage(throughTheAgent(handedOver(answer, tools), messages, tools), messages, tools);
