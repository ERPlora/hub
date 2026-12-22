// The key of a customer's conversation: kept in the browser by the business's slug, and brought by an email's link in
// the page's address (`/chat/<key>`), where it stays. A link's key takes the place of the kept one only once it opens its
// conversation. Opening the page with a link confirms its email once, also when the browser kept that key already. The
// link to stop the emails is the same with `?emails=off`, which only says the page has to ask.
import type { ApiClient } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';

import { type ConversationLink, type KeyDeps, linkOf, NO_LINK, useConversationKey } from './useConversationKey';

const KEY = 'k'.repeat(43);
const NAME = 'chat.key.salon-aurora';
const LINK: ConversationLink = { key: KEY, stopEmails: false };

function deps(stored: Record<string, string> = {}) {
  const items = new Map(Object.entries(stored));
  const storage = {
    getItem: (name: string) => items.get(name) ?? null,
    setItem: (name: string, value: string) => void items.set(name, value),
    removeItem: (name: string) => void items.delete(name),
  } as Storage;
  return { storage, items } satisfies KeyDeps & { items: Map<string, string> };
}

describe('the link in the page’s address', () => {
  const at = (pathname: string, search = '') => linkOf({ pathname, search });

  it('is the key of `/chat/<key>`, and the link to stop the emails with `?emails=off`', () => {
    expect(at(`/chat/${KEY}`)).toEqual({ key: KEY, stopEmails: false });
    expect(at(`/chat/${KEY}/`, '?emails=off')).toEqual({ key: KEY, stopEmails: true });
    expect(at(`/chat/${KEY}`, '?embed=1&emails=off')).toEqual({ key: KEY, stopEmails: true });
  });

  it('is none at `/chat`, which asks nothing of the emails without a key', () => {
    expect(at('/chat')).toEqual(NO_LINK);
    expect(at('/chat/', '?emails=off')).toEqual(NO_LINK);
    expect(at('/chat', '?embed=1')).toEqual(NO_LINK);
  });
});

describe('useConversationKey', () => {
  it('has no key on a first visit', () => {
    expect(useConversationKey('salon-aurora', NO_LINK, deps()).key.value).toBe('');
  });

  it('finds the key this browser kept for the business', () => {
    const d = deps({ [NAME]: KEY, 'chat.key.bar-pepe': 'other' });
    expect(useConversationKey('salon-aurora', NO_LINK, d).key.value).toBe(KEY);
  });

  it('takes a personal link’s key from the address', () => {
    expect(useConversationKey('salon-aurora', LINK, deps({ [NAME]: 'older' })).key.value).toBe(KEY);
  });

  it('keeps a personal link’s key in place of the one it had only once it opens its conversation', () => {
    const d = deps({ [NAME]: 'older' });
    const chat = useConversationKey('salon-aurora', LINK, d);
    expect(d.items.get(NAME)).toBe('older');
    chat.opened();
    expect([chat.key.value, d.items.get(NAME)]).toEqual([KEY, KEY]);
    chat.forget();
    expect(d.items.has(NAME)).toBe(false);
  });

  it('says the key in use is a personal link’s, also once it opened its conversation or when the browser kept it already', () => {
    const kept = useConversationKey('salon-aurora', LINK, deps({ [NAME]: KEY }));
    const other = useConversationKey('salon-aurora', LINK, deps({ [NAME]: 'older' }));
    expect([kept.fromLink(), other.fromLink()]).toEqual([true, true]);
    other.opened();
    expect(other.fromLink()).toBe(true);
    expect(useConversationKey('salon-aurora', NO_LINK, deps({ [NAME]: KEY })).fromLink()).toBe(false);
  });

  it('the key a first message gets after a link opened nothing is not the link’s', () => {
    const chat = useConversationKey('salon-aurora', LINK, deps());
    chat.forget();
    expect(chat.fromLink()).toBe(false);
    chat.keep('new');
    expect(chat.fromLink()).toBe(false);
  });

  it('the key this browser kept, without a link, has nothing to confirm', async () => {
    const api = { call: vi.fn(async () => ({})) } as unknown as ApiClient;
    const chat = useConversationKey('salon-aurora', NO_LINK, deps({ [NAME]: KEY }));
    await chat.confirm(api);
    expect(api.call).not.toHaveBeenCalled();
  });

  it('a link that brings again the key this browser kept confirms its email once, as opened from the email', async () => {
    const api = { call: vi.fn(async () => ({})) } as unknown as ApiClient;
    const chat = useConversationKey('salon-aurora', LINK, deps({ [NAME]: KEY }));
    await chat.confirm(api);
    await chat.confirm(api);
    expect(api.call).toHaveBeenCalledExactlyOnceWith('chat.public.confirm', { key: KEY });
  });

  it('a link whose confirmation did not reach the Hub confirms it again', async () => {
    const api = { call: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({}) } as unknown as ApiClient;
    const chat = useConversationKey('salon-aurora', LINK, deps({ [NAME]: KEY }));
    await expect(chat.confirm(api)).rejects.toThrow('offline');
    await chat.confirm(api);
    expect(api.call).toHaveBeenCalledTimes(2);
  });

  it('a link’s key that opens nothing has nothing more to confirm', async () => {
    const api = { call: vi.fn(async () => ({})) } as unknown as ApiClient;
    const chat = useConversationKey('salon-aurora', LINK, deps({ [NAME]: KEY }));
    chat.forget();
    await chat.confirm(api);
    expect(api.call).not.toHaveBeenCalled();
  });

  it('confirms the email of a personal link’s key with the Hub until the key opens its conversation', async () => {
    const api = { call: vi.fn(async () => ({})) } as unknown as ApiClient;
    const chat = useConversationKey('salon-aurora', LINK, deps({ [NAME]: 'older' }));
    await chat.confirm(api);
    expect(api.call).toHaveBeenCalledWith('chat.public.confirm', { key: KEY });
    chat.opened();
    await chat.confirm(api);
    expect(api.call).toHaveBeenCalledTimes(1);
  });

  it('a personal link’s key that opens nothing leaves the key this browser kept', () => {
    const d = deps({ [NAME]: 'older' });
    const chat = useConversationKey('salon-aurora', LINK, d);
    chat.forget();
    expect([chat.key.value, d.items.get(NAME)]).toEqual(['', 'older']);
    chat.opened();
    expect(d.items.get(NAME)).toBe('older');
  });

  it('a personal link with the key this browser kept forgets it when it opens nothing', () => {
    const d = deps({ [NAME]: KEY });
    useConversationKey('salon-aurora', LINK, d).forget();
    expect(d.items.has(NAME)).toBe(false);
  });

  it('takes the key of the link to stop the emails, and says the link asks for it', () => {
    const d = deps();
    const chat = useConversationKey('salon-aurora', { key: KEY, stopEmails: true }, d);
    expect([chat.key.value, chat.stopEmails]).toEqual([KEY, true]);
    chat.opened();
    expect(d.items.get(NAME)).toBe(KEY);
  });

  it('a link with only the key, or none, asks nothing of the emails', () => {
    expect(useConversationKey('salon-aurora', LINK, deps()).stopEmails).toBe(false);
    expect(useConversationKey('salon-aurora', NO_LINK, deps({ [NAME]: KEY })).stopEmails).toBe(false);
  });

  it('keeps the key the first message gets, and forgets one that opens nothing', () => {
    const d = deps();
    const chat = useConversationKey('salon-aurora', NO_LINK, d);
    chat.keep(KEY);
    expect(chat.key.value).toBe(KEY);
    expect(d.items.get(NAME)).toBe(KEY);
    chat.forget();
    expect(chat.key.value).toBe('');
    expect(d.items.has(NAME)).toBe(false);
  });
});
