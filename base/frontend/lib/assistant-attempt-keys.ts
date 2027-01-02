// The key of a write's attempt (`client_message_id`, `client_key`, `attempt_key`…), put by this page as a screen puts
// it and never by the model, which can neither make one up nor keep it for a retry: a new one per write, the same one
// while that very write has not ended well, so the server, which answers a key it already has with what it made, never
// sends or makes it twice.
import type { AssistantField, pageReply } from '@erplora/ui/components';

import { type HubHome, readJsonBlock } from './embedded';

type PageReply = ReturnType<typeof pageReply>;

export interface AttemptCall {
  operation: string;
  input: Record<string, unknown>;
}

/** The fields of `operation`'s input that its schema marks as the key of the attempt. */
function keyFields(operation: string): string[] {
  return readJsonBlock<HubHome>('hub-home')?.attempt_keys?.[operation] ?? [];
}

/** `input` without the key of its attempt: what the card shows. */
export function withoutKeys(operation: string, input: AttemptCall['input']): AttemptCall['input'] {
  const keys = keyFields(operation);
  return Object.fromEntries(Object.entries(input).filter(([field]) => !keys.includes(field)));
}

/** The same JSON for the same data, whatever the order the model wrote its fields in. */
function sameCall({ operation, input }: AttemptCall): string {
  const sorted = (_field: string, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort()) : value;
  return JSON.stringify([operation, withoutKeys(operation, input)], sorted);
}

/** Made, or refused because its key already made something else: the next call is another attempt. */
function attemptOver(reply: PageReply): boolean {
  const { answer, ran } = reply.parts;
  const code = (answer as { error?: { code?: unknown } } | undefined)?.error?.code;
  return ran?.outcome === 'ok' || (typeof code === 'string' && code.endsWith('attempt_key_reused'));
}

/** The attempts of one assistant, from one write of the model to the next. */
export function attemptKeys(newKey: () => string = () => globalThis.crypto.randomUUID()) {
  const open = new Map<string, string>();
  const shown = new Map<string, AssistantField[] | null>();
  const close = (call: AttemptCall) => void (open.delete(sameCall(call)), shown.delete(sameCall(call)));
  return {
    /** Whether `call` was already sent and has not ended well: its first answer may be lost, with the write made. */
    sent: (call: AttemptCall): boolean => open.has(sameCall(call)),
    /** `call`'s input with the key of its attempt in each of its fields. */
    keyed(call: AttemptCall): AttemptCall['input'] {
      const fields = keyFields(call.operation);
      if (fields.length === 0) return call.input;
      const id = sameCall(call);
      const key = open.get(id) ?? newKey();
      open.set(id, key);
      return { ...call.input, ...Object.fromEntries(fields.map((field) => [field, key])) };
    },
    /** What the card of `call` says, kept for the card of the same attempt sent again. */
    saying(call: AttemptCall, said: AssistantField[] | null): void {
      if (open.has(sameCall(call))) shown.set(sameCall(call), said);
    },
    said: (call: AttemptCall): AssistantField[] | null => shown.get(sameCall(call)) ?? null,
    /** `call` was never sent: the next one is another attempt. */
    unsent: close,
    /** How `call` ended, which says whether its key is spent. */
    ended(call: AttemptCall, reply: PageReply): void {
      if (attemptOver(reply)) close(call);
    },
  };
}
