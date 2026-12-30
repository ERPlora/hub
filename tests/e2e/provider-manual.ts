type Message = { role: string; tool_call_id?: string; tool_calls?: { id?: string }[] };

/** What the call id of a manual the Hub reads ahead of the model starts with (`opening` of base/assistant/app_manual.py). */
const MANUAL = 'manual_';

/** `messages` without the app's manual the Hub reads ahead of the model: a script counts only the tools it asked for. */
export function withoutManual<T extends Message>(messages: T[]): T[] {
  const isManual = (id?: string) => id?.startsWith(MANUAL) ?? false;
  return messages.filter((message) => !isManual(message.tool_call_id) && !message.tool_calls?.some((call) => isManual(call.id)));
}
