// What the assistant's own conversation says it read and what the person said in it, so the composer's tools never take
// the model's word: the earlier conversations whose emails a read of the turn really returned, and the person's words.
import type { ChatMessage } from '@erplora/ui/components';

/** The Hub's read of a conversation's emails, as the gateway names its tool. */
const READ_EMAILS = 'email_inbox__message__list';
const CONVERSATION_ID = /"conversation_id"\s*:\s*"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi;

const textOf = (content: ChatMessage['content']): string =>
  typeof content === 'string' ? content : content.flatMap((part) => ('text' in part && typeof part.text === 'string' ? [part.text] : [])).join(' ');

/** The messages after the person's last one: the turn still open. */
function thisTurn(thread: readonly ChatMessage[]): readonly ChatMessage[] {
  const last = thread.findLastIndex((message) => message.role === 'user');
  return thread.slice(last + 1);
}

/** The conversations, other than `open`, whose emails a read of this turn returned (each once, in the order read), and
 *  the calls that read them; the calls in `said` are left out. */
export function reviewedIn(thread: readonly ChatMessage[], open: string | null, said: ReadonlySet<string> = new Set()): { ids: string[]; calls: string[] } {
  const turn = thisTurn(thread);
  const reads = new Set(
    turn.flatMap((message) => (message.tool_calls ?? []).filter((call) => call.function.name === READ_EMAILS).map((call) => call.id)),
  );
  const ids: string[] = [];
  const calls: string[] = [];
  for (const message of turn) {
    const call = message.tool_call_id;
    if (message.role !== 'tool' || !call || !reads.has(call) || said.has(call)) continue;
    const found = [...textOf(message.content).matchAll(CONVERSATION_ID)].map((match) => match[1].toLowerCase()).filter((id) => id !== open);
    if (!found.length) continue;
    calls.push(call);
    ids.push(...found.filter((id, at) => !ids.includes(id) && found.indexOf(id) === at));
  }
  return { ids, calls };
}

/** Every word the person wrote to the assistant, one message a line. */
export function saidByThePerson(thread: readonly ChatMessage[]): string {
  return thread
    .filter((message) => message.role === 'user')
    .map((message) => textOf(message.content))
    .join('\n');
}
