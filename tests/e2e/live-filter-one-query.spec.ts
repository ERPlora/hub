// flow: DEMO-F05
// A search on a screen that follows several live queries changes only the query it filters: the tab keeps the stream it
// has open, tells the Hub the one subscription it adds and the one it drops, and only the new one is answered on that
// stream. The screen's other queries (the figures above the list, the shell's) are not asked for again: a stream opened
// anew would have brought every one of them.
import { expect, test } from '@playwright/test';

import { listReady } from './demo-items';
import { countLiveOpens, liveStreamsSettled, watchLiveStreams } from './live-streams';
import { type LiveSub, trackLiveSubscriptions } from './live-subscriptions';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

const SEARCH = 'zz-no-such-item';

test('DEMO-F05 — a search on a live list changes only its query, over the stream already open', async ({ page }) => {
  await login(page, A);
  const streams = await watchLiveStreams(page);
  const followed = trackLiveSubscriptions(page);
  const { opened, cut } = countLiveOpens(page);
  await page.goto(`${A}/demo/items`);
  await listReady(page);
  await liveStreamsSettled(streams);
  const before = followed.current();
  const list = before.find((sub) => sub.op === 'demo.item.list') as LiveSub;
  expect(before.length, 'the screen follows several queries').toBeGreaterThan(2);
  const opens = opened.length;
  const answered = (streams.at(-1)?.answers ?? []).length;

  const changing = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/live');
  await shown(page).locator('[data-testid=demo-items-search] input').fill(SEARCH);
  const change = JSON.parse((await changing).postData() ?? '{}') as { add: LiveSub[]; remove: string[] };
  await expect(shown(page).locator('[data-testid=demo-items-empty]')).toBeVisible();
  await liveStreamsSettled(streams);

  expect(opened, 'no other stream opened').toHaveLength(opens);
  expect(cut, 'the open stream was never cut').toEqual([]);
  expect(change.remove, 'the change drops the list it filtered').toEqual([list.id]);
  expect(change.add.map((sub) => [sub.op, sub.params.search])).toEqual([['demo.item.list', SEARCH]]);
  expect(streams.at(-1)?.answers.slice(answered), 'only the new query is answered on the stream').toEqual([change.add[0].id]);
  const untouched = (subs: LiveSub[]) => subs.filter((sub) => sub.op !== 'demo.item.list');
  expect(untouched(followed.current()), 'the other queries are followed as they were').toEqual(untouched(before));
});
