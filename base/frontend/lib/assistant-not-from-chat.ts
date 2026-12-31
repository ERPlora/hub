// What the Hub never lets be done from the chat (`NOT_FROM_CHAT` of base/assistant/tools.py), as the page says it: the
// person does it on its screen.
import { type HubHome, readJsonBlock } from './embedded';

const withheld = (): readonly string[] => readJsonBlock<HubHome>('hub-home')?.not_from_chat ?? [];

/** `operations` without the ones never done from the chat. */
export function fromChat<T extends { name: string }>(operations: readonly T[]): T[] {
  const never = withheld();
  return operations.filter(({ name }) => !never.includes(name));
}

/** `operation`, or an error for the model when it is never done from the chat. */
export function doneFromChat(operation: string): string {
  if (withheld().includes(operation)) throw new Error(`"${operation}" is not an operation of the index: nothing was done.`);
  return operation;
}
