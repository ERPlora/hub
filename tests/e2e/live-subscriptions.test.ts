// @vitest-environment node
// The live subscriptions a page holds, read from its requests to `/api/live`: a GET opens the stream with all of them,
// and a POST changes the open one, so a spec that asks «what does the page follow now» reads both.
import { describe, expect, it } from 'vitest';

import type { Request } from '@playwright/test';

import { afterAsk, asksFor, decodeSubs, type LiveSub, liveAskOf } from './live-subscriptions';

const ORIGIN = 'http://a.localhost:8000';
const sub = (id: string, op: string, params: Record<string, unknown> = {}): LiveSub => ({ id, op, params });
const opening = (subs: LiveSub[]) => `${ORIGIN}/api/live?s=${Buffer.from(JSON.stringify(subs)).toString('base64url')}`;
const change = (add: LiveSub[], remove: string[]) => JSON.stringify({ token: 'f'.repeat(32), add, remove });

describe('liveAskOf', () => {
  it('reads the subscriptions a GET opens the stream with', () => {
    const list = [sub('a1', 'demo.item.list', { limit: 20 }), sub('b2', 'demo.item.stats')];

    expect(liveAskOf(opening(list))).toEqual({ opens: true, add: list, remove: [] });
    expect(decodeSubs(opening(list))).toEqual(list);
  });

  it('reads what a POST adds to and removes from the open stream', () => {
    const added = [sub('c3', 'demo.item.list', { search: 'x' })];

    expect(liveAskOf(`${ORIGIN}/api/live`, 'POST', change(added, ['a1']))).toEqual({ opens: false, add: added, remove: ['a1'] });
  });

  it('is nothing for any other address', () => {
    expect(liveAskOf(`${ORIGIN}/api/demo/items`)).toBeUndefined();
  });
});

describe('afterAsk', () => {
  const list = sub('a1', 'demo.item.list', { category: 'drinks' });
  const stats = sub('b2', 'demo.item.stats');

  it('is what the stream opened with, whatever came before', () => {
    expect(afterAsk([sub('z9', 'demo.old.list')], { opens: true, add: [list, stats], remove: [] })).toEqual([list, stats]);
  });

  it('keeps what a change leaves and adds what it brings', () => {
    const food = sub('c3', 'demo.item.list', { category: 'food' });

    expect(afterAsk([list, stats], { opens: false, add: [food], remove: ['a1'] })).toEqual([stats, food]);
  });
});

describe('asksFor', () => {
  const request = (url: string, method = 'GET', body: string | null = null) =>
    ({ url: () => url, method: () => method, postData: () => body }) as unknown as Request;
  const searched = (wanted: string) => (candidate: LiveSub) => candidate.params.search === wanted;

  it('is a stream opened with the subscription, or a change that adds it', () => {
    const list = sub('a1', 'demo.item.list', { search: 'zz' });

    expect(asksFor(request(opening([list])), searched('zz'))).toBe(true);
    expect(asksFor(request(`${ORIGIN}/api/live`, 'POST', change([list], [])), searched('zz'))).toBe(true);
  });

  it('is not a change that only removes it, nor any other request', () => {
    expect(asksFor(request(`${ORIGIN}/api/live`, 'POST', change([], ['a1'])), searched('zz'))).toBe(false);
    expect(asksFor(request(`${ORIGIN}/api/demo/items?search=zz`), searched('zz'))).toBe(false);
  });

  it('takes a stream with a malformed list as one of nothing', () => {
    expect(liveAskOf(`${ORIGIN}/api/live?s=not-json`)).toEqual({ opens: true, add: [], remove: [] });
  });
});
