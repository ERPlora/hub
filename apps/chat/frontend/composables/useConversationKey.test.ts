// The key of a customer's conversation: kept in the browser by the business's slug, taken from a personal link's
// fragment (which the browser never sends to the server) and then wiped from the address bar. A link's key takes the
// place of the kept one only once it opens its conversation. The link to stop the emails is the same with a mark after
// the key, which only says the page has to ask.
import { describe, expect, it, vi } from 'vitest';

import { type KeyDeps, useConversationKey } from './useConversationKey';

const KEY = 'k'.repeat(43);
const NAME = 'chat.key.salon-aurora';

function deps(hash = '', stored: Record<string, string> = {}) {
  const items = new Map(Object.entries(stored));
  const storage = {
    getItem: (name: string) => items.get(name) ?? null,
    setItem: (name: string, value: string) => void items.set(name, value),
    removeItem: (name: string) => void items.delete(name),
  } as Storage;
  const history = { state: { back: '/x' }, replaceState: vi.fn() };
  const location = { hash, pathname: '/p/salon-aurora/chat', search: '' };
  return { storage, history, location, items } satisfies KeyDeps & { items: Map<string, string> };
}

describe('useConversationKey', () => {
  it('has no key on a first visit', () => {
    const d = deps();
    expect(useConversationKey('salon-aurora', d).key.value).toBe('');
    expect(d.history.replaceState).not.toHaveBeenCalled();
  });

  it('finds the key this browser kept for the business', () => {
    const d = deps('', { 'chat.key.salon-aurora': KEY, 'chat.key.bar-pepe': 'other' });
    expect(useConversationKey('salon-aurora', d).key.value).toBe(KEY);
  });

  it('takes a personal link’s key from the fragment and wipes it from the address bar', () => {
    const d = deps(`#${KEY}`, { [NAME]: 'older' });
    expect(useConversationKey('salon-aurora', d).key.value).toBe(KEY);
    expect(d.history.replaceState).toHaveBeenCalledWith({ back: '/x' }, '', '/p/salon-aurora/chat');
  });

  it('keeps a personal link’s key in place of the one it had only once it opens its conversation', () => {
    const d = deps(`#${KEY}`, { [NAME]: 'older' });
    const chat = useConversationKey('salon-aurora', d);
    expect(d.items.get(NAME)).toBe('older');
    chat.opened();
    expect([chat.key.value, d.items.get(NAME)]).toEqual([KEY, KEY]);
    chat.forget();
    expect(d.items.has(NAME)).toBe(false);
  });

  it('a personal link’s key that opens nothing leaves the key this browser kept', () => {
    const d = deps(`#${KEY}`, { [NAME]: 'older' });
    const chat = useConversationKey('salon-aurora', d);
    chat.forget();
    expect([chat.key.value, d.items.get(NAME)]).toEqual(['', 'older']);
    chat.opened();
    expect(d.items.get(NAME)).toBe('older');
  });

  it('a personal link with the key this browser kept forgets it when it opens nothing', () => {
    const d = deps(`#${KEY}`, { [NAME]: KEY });
    useConversationKey('salon-aurora', d).forget();
    expect(d.items.has(NAME)).toBe(false);
  });

  it('takes the key of the link to stop the emails without its mark, and says the link asks for it', () => {
    const d = deps(`#${KEY}&emails=off`);
    const chat = useConversationKey('salon-aurora', d);
    expect([chat.key.value, chat.stopEmails]).toEqual([KEY, true]);
    expect(d.history.replaceState).toHaveBeenCalledWith({ back: '/x' }, '', '/p/salon-aurora/chat');
    chat.opened();
    expect(d.items.get(NAME)).toBe(KEY);
  });

  it('a link with only the key, or none, asks nothing of the emails', () => {
    expect(useConversationKey('salon-aurora', deps(`#${KEY}`)).stopEmails).toBe(false);
    expect(useConversationKey('salon-aurora', deps('', { 'chat.key.salon-aurora': KEY })).stopEmails).toBe(false);
  });

  it('keeps the key the first message gets, and forgets one that opens nothing', () => {
    const d = deps();
    const chat = useConversationKey('salon-aurora', d);
    chat.keep(KEY);
    expect(chat.key.value).toBe(KEY);
    expect(d.items.get(NAME)).toBe(KEY);
    chat.forget();
    expect(chat.key.value).toBe('');
    expect(d.items.has(NAME)).toBe(false);
  });
});
