// `useWholeList(op, query, max)`: every row of a list the agenda shows whole (its range, the bookings to confirm),
// followed live in windows of 100, up to a cap.
import { describe, expect, it } from 'vitest';

import { errorFrame, mountComposable } from '../__tests__/mount-appointment';
import { type WholeList, useWholeList } from './useWholeList';

const OP = 'appointment.appointment.list';

const row = (id: string) => ({ id });

describe('useWholeList: every row, up to a cap (the agenda’s range, the bookings to confirm)', () => {
  async function whole(max?: number) {
    let list!: WholeList<{ id: string }>;
    const m = await mountComposable(() => {
      list = useWholeList<typeof OP, { id: string }>(OP, () => ({ date_from: '2026-10-19' }), max);
    });
    await m.live();
    return { ...m, list: () => list };
  }

  it('asks one window of 100 and then as many as the total needs, never past the cap', async () => {
    const s = await whole(250);
    expect(s.params(OP)).toEqual([{ date_from: '2026-10-19', limit: 100, offset: 0 }]);
    await s.result(OP, { rows: [row('a')], total: 400, limit: 100, offset: 0 });
    await s.reopen();
    expect(s.params(OP).map((params) => [params.offset, params.limit])).toEqual([
      [0, 100],
      [100, 100],
      [200, 50],
    ]);
  });

  it('follows a thousand rows at most unless told otherwise', async () => {
    const s = await whole();
    await s.result(OP, { rows: [row('a')], total: 5000, limit: 100, offset: 0 });
    await s.reopen();
    expect(s.params(OP).map((params) => params.offset)).toEqual([0, 100, 200, 300, 400, 500, 600, 700, 800, 900]);
  });

  it('gives the rows of every window in order, loading until the last one answers', async () => {
    const s = await whole(250);
    await s.result(OP, { rows: [row('a')], total: 101, limit: 100, offset: 0 }, { offset: 0 });
    await s.reopen();
    expect(s.list().status.value).toBe('loading');
    await s.result(OP, { rows: [row('a')], total: 101, limit: 100, offset: 0 }, { offset: 0 });
    await s.result(OP, { rows: [row('b')], total: 101, limit: 1, offset: 100 }, { offset: 100 });
    expect(s.list().rows.value).toEqual([row('a'), row('b')]);
    expect(s.list().status.value).toBe('live');
  });

  it('lets windows go as the total shrinks, and an empty range keeps its one window', async () => {
    const s = await whole(250);
    await s.result(OP, { rows: [row('a')], total: 400, limit: 100, offset: 0 });
    await s.reopen();
    await s.result(OP, { rows: [], total: 0, limit: 100, offset: 0 }, { offset: 0 });
    // The windows let go are released after the SDK's grace (a quick way back reuses them).
    await s.clock.advance(2000);
    await s.reopen();
    expect(s.params(OP)).toEqual([{ date_from: '2026-10-19', limit: 100, offset: 0 }]);
    expect(s.list().rows.value).toEqual([]);
  });

  it('says the error of a window and keeps the rows it has', async () => {
    const s = await whole();
    await s.result(OP, { rows: [row('a')], total: 1, limit: 100, offset: 0 });
    s.net.lastStream().push(errorFrame(s.subId(OP), 'app_inactive'));
    await s.reopen();
    expect(s.list().status.value).toBe('error');
    expect(s.list().error.value?.code).toBe('app_inactive');
    expect(s.list().rows.value).toEqual([row('a')]);
  });
});
