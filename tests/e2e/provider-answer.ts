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

interface Said {
  choices: { delta: { content?: string }; finish_reason: string | null }[];
}

/** `answer` as a turn of an automation's step gives it: its words with the `answer` tool, when `tools` offer it. */
export function handedOver(answer: ProviderAnswer, tools: unknown): ProviderAnswer {
  const offered = Array.isArray(tools) && tools.some((tool: { function?: { name?: string } }) => tool.function?.name === 'answer');
  const choices = (answer.frames as Said[]).flatMap((frame) => frame.choices);
  if (!offered || !choices.some((choice) => choice.finish_reason === 'stop')) return answer;
  const words = choices.map((choice) => choice.delta.content ?? '').join('');
  return { ...call('answer', { text: words }), delayMs: answer.delayMs };
}
