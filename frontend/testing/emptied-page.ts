// A server-side list whose page is emptied by changes elsewhere (its rows deleted on another device) steps back to the
// last page that has rows: opened on its third page of 50, its list answers that page empty with 60 rows in all, and
// the screen asks for the second page.
import { expect, it, onTestFinished, vi } from 'vitest';

interface Mounted {
  live: () => Promise<unknown>;
  reopen: () => Promise<unknown>;
  params: (operation: never) => Record<string, unknown>[];
  result: (operation: never, data: unknown, match: Record<string, unknown>) => Promise<unknown>;
}

export interface EmptiedPageScreen {
  /** Mounts the screen at an address of its own. */
  mount: (path: string) => Promise<Mounted>;
  path: string;
  /** The screen's live list. */
  list: string;
}

/** Already the next day in Madrid: a screen that opens on «Today» must keep its page at the hour a machine in UTC and
 *  the business disagree on the day, whenever the test runs. */
const LATE_EVENING_UTC = new Date('2026-12-25T23:30:00Z');

export function itStepsBackFromAnEmptiedPage(screen: EmptiedPageScreen): void {
  it('a page emptied by changes elsewhere steps back to the last page that has rows', async () => {
    // Vitest keeps a clock the caller already faked as it is: only setting its time moves it.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(LATE_EVENING_UTC);
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const list = screen.list as never;
    const m = await screen.mount(`${screen.path}?page=3`);
    // The table's windows are the subscriptions with an offset: a figure over the table may follow the same list.
    const offsets = () => m.params(list).flatMap((params) => (params.offset === undefined ? [] : [params.offset]));
    await m.live();
    expect(offsets()).toEqual([100]);
    await m.result(list, { rows: [], total: 60, limit: 50, offset: 100 }, { offset: 100 });
    await m.reopen();
    expect(offsets()).toEqual([50]);
  });
}
