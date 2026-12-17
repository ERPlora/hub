// Test helper of the chat page's light bundle (apps/chat/frontend/public): a piece mounted with the page's own words and
// no shell nor Ionic, as the page runs, and a public door that answers by operation.
import type { ApiClient } from '@erplora/ui/sdk';
import { mount } from '@vue/test-utils';
import { vi } from 'vitest';
import { type Component, nextTick } from 'vue';

import type { KeyDeps } from '../composables/useConversationKey';
import type { SupportChatMessage } from '../lib/ui-parts';
import { chatPageI18n } from '../public/i18n';

/** What the public door answers to an operation: a result, a refusal (thrown) or a reply the test holds. */
export type DoorAnswer = unknown | Error | (() => Promise<unknown>);

/** What the page called the public door with. */
export type DoorCall = { op: string; input: Record<string, unknown> };

/** A client of the public door that answers by operation, each answer of a list in turn (the last one repeats), and
 *  keeps what the page called it with. */
export function fakeDoor(answers: Record<string, DoorAnswer | DoorAnswer[]>) {
  const calls: DoorCall[] = [];
  const lists = Object.fromEntries(Object.entries(answers).map(([op, answer]) => [op, Array.isArray(answer) ? [...answer] : [answer]]));
  const call = vi.fn(async (op: string, input: Record<string, unknown>) => {
    calls.push({ op, input });
    const list = lists[op] ?? [];
    const answer = list.length > 1 ? list.shift() : list[0];
    if (answer instanceof Error) throw answer;
    return typeof answer === 'function' ? (answer as () => Promise<unknown>)() : answer;
  });
  return { api: { call } as unknown as ApiClient, calls };
}

/** What a conversation's key reads of the browser on the chat page of Salón Aurora: `items` as its storage. */
export function keysIn(items: Map<string, string>): KeyDeps {
  return {
    storage: {
      getItem: (name) => items.get(name) ?? null,
      setItem: (name, value) => void items.set(name, value),
      removeItem: (name) => void items.delete(name),
    },
  };
}

/** A photo and a PDF of a message, as the server lists them. */
export const PHOTO = { id: 'a1', name: 'color.jpg', content_type: 'image/jpeg', size: 1200 };
export const PDF = { id: 'a3', name: 'cuidados.pdf', content_type: 'application/pdf', size: 184_000 };

/** A message of the conversation, the customer's unless `fields` say otherwise, written now. */
export function chatMessage(id: string, fields: Partial<SupportChatMessage> = {}): SupportChatMessage {
  return { id, author: 'customer', author_name: '', text: id, created_at: new Date().toISOString(), attachments: [], ...fields };
}

/** Lets the page's promises and Vue's updates run. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
  await nextTick();
}

/** `component` with `props`, in `locale`, attached to the document (its focus and its keyboard are real). */
export async function mountPage(component: Component, { props = {}, locale = 'en' }: { props?: object; locale?: string } = {}) {
  const wrapper = mount(component, { props, global: { plugins: [chatPageI18n(locale)] }, attachTo: document.body });
  await settle();
  const find = (testid: string) => wrapper.find(`[data-testid="${testid}"]`);
  const text = (testid: string) => find(testid).text().replace(/\s+/g, ' ').trim();
  async function type(testid: string, value: string): Promise<void> {
    const field = find(testid);
    await (field.element.matches('input, textarea') ? field : field.find('input, textarea')).setValue(value);
    await settle();
  }
  async function press(testid: string): Promise<void> {
    await find(testid).trigger('click');
    await settle();
  }
  return { wrapper, find, text, type, press };
}

export type MountedPage = Awaited<ReturnType<typeof mountPage>>;

/** Carmen's email written above the box of a conversation not started yet, to go with its first message. */
export async function startAsCarmen(page: MountedPage): Promise<void> {
  await page.type('chat-start-email', 'carmen@example.com');
}

/** `text` written in the conversation's box and sent. */
export async function writeMessage(page: MountedPage, text: string): Promise<void> {
  await page.type('support-chat-input', text);
  await page.press('support-chat-send');
}

/** The customer confirms stopping the emails of the conversation of `key`: the page tells the door, stops asking and
 *  says no more emails come. */
export async function confirmStopping(page: MountedPage, calls: DoorCall[], key: string): Promise<void> {
  await page.press('chat-emails-ask-submit');
  if (calls.at(-1)?.op !== 'chat.public.set_emails' || calls.at(-1)?.input.key !== key) throw new Error('not stopped');
  if (page.find('chat-emails-ask').exists()) throw new Error('still asking');
  if (!page.text('chat-emails').includes('You get no emails from this conversation.')) throw new Error('emails not off');
}
