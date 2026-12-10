import type { ProviderAnswer } from './provider-answer';

type Message = { role: string; tool_call_id?: string; tool_calls?: { id?: string }[] };

/** OpenAI's and Anthropic's 400 for a call of the model whose result is not in the conversation, or nothing. */
export function refusal({ messages }: { messages: Message[] }): ProviderAnswer | undefined {
  const results = new Set(messages.filter((message) => message.role === 'tool').map((message) => message.tool_call_id));
  const unanswered = messages.some((message) => (message.tool_calls ?? []).some((call) => !results.has(call.id)));
  return unanswered ? { status: 400, frames: [], delayMs: 0 } : undefined;
}
