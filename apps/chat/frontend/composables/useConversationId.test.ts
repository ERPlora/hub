// Which conversation the chat page shows: the one an email's link opens (its key, in the fragment, which the browser
// never sends to the server, is wiped from the address bar), else the newest of this device; none on a first visit.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';

import { fakeDoor as door } from '../__tests__/mount-chat';
import { type LinkDeps, useConversationId } from './useConversationId';

const KEY = 'k'.repeat(43);
const LINK_GONE = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');

function at(hash = ''): LinkDeps & { history: { replaceState: ReturnType<typeof vi.fn> } } {
  return {
    location: { hash, pathname: '/p/salon-aurora/chat', search: '' },
    history: { state: { back: '/x' }, replaceState: vi.fn() },
  };
}

describe('useConversationId', () => {
  it('has none on a device that never wrote', async () => {
    const { api, calls } = door({ 'chat.public.conversations': { conversations: [] } });
    const chosen = useConversationId(api, at());
    expect(chosen.finding.value).toBe(true);
    await chosen.found;
    expect(calls).toEqual([{ op: 'chat.public.conversations', input: {} }]);
    expect([chosen.id.value, chosen.finding.value, chosen.lost.value]).toEqual(['', false, '']);
  });

  it('opens the newest conversation of this device', async () => {
    const { api } = door({ 'chat.public.conversations': { conversations: [{ id: 'c2' }, { id: 'c1' }] } });
    const chosen = useConversationId(api, at());
    await chosen.found;
    expect(chosen.id.value).toBe('c2');
  });

  it('opens the conversation of an email’s link and wipes its key from the address bar', async () => {
    const deps = at(`#${KEY}`);
    const { api, calls } = door({ 'chat.public.open': { conversation_id: 'c9' } });
    const chosen = useConversationId(api, deps);
    expect(deps.history.replaceState).toHaveBeenCalledWith({ back: '/x' }, '', '/p/salon-aurora/chat');
    await chosen.found;
    expect(calls).toEqual([{ op: 'chat.public.open', input: { key: KEY } }]);
    expect(chosen.id.value).toBe('c9');
  });

  it('says why a link opens nothing, and lets the customer start another', async () => {
    const { api } = door({ 'chat.public.open': LINK_GONE });
    const chosen = useConversationId(api, at(`#${KEY}`));
    await chosen.found;
    expect([chosen.id.value, chosen.lost.value]).toEqual(['', LINK_GONE.message]);
  });

  it('says the conversations did not load, and the customer can still write', async () => {
    const { api } = door({ 'chat.public.conversations': new ApiError(503, 'base.hub_busy', 'Busy for a moment.') });
    const chosen = useConversationId(api, at());
    await chosen.found;
    expect([chosen.id.value, chosen.lost.value, chosen.finding.value]).toEqual(['', 'Busy for a moment.', false]);
  });

  it('keeps the conversation the first message starts, and forgets one that no longer exists', async () => {
    const { api } = door({ 'chat.public.conversations': { conversations: [] } });
    const chosen = useConversationId(api, at());
    await chosen.found;
    chosen.keep('c1');
    expect(chosen.id.value).toBe('c1');
    chosen.forget('This conversation no longer exists.');
    expect([chosen.id.value, chosen.lost.value]).toEqual(['', 'This conversation no longer exists.']);
    chosen.keep('c2');
    expect(chosen.lost.value).toBe('');
  });
});
