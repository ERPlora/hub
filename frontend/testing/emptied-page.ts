// A server-side list whose page is emptied by changes elsewhere (its rows deleted on another device) steps back to the
// last page that has rows: opened on its third page of 50, its list answers that page empty with 60 rows in all, and
// the screen asks for the second page.
import { expect, it } from 'vitest';

interface Mounted {
  live: () => Promise<unknown>;
  reopen: () => Promise<unknown>;
  params: (operation: never) => Record<string, unknown>[];
  result: (operation: never, data: unknown) => Promise<unknown>;
}

export interface EmptiedPageScreen {
  /** Mounts the screen at an address of its own. */
  mount: (path: string) => Promise<Mounted>;
  path: string;
  /** The screen's live list. */
  list: string;
}

export function itStepsBackFromAnEmptiedPage(screen: EmptiedPageScreen): void {
  it('a page emptied by changes elsewhere steps back to the last page that has rows', async () => {
    const list = screen.list as never;
    const m = await screen.mount(`${screen.path}?page=3`);
    await m.live();
    expect(m.params(list).map((params) => params.offset)).toEqual([100]);
    await m.result(list, { rows: [], total: 60, limit: 50, offset: 100 });
    await m.reopen();
    expect(m.params(list).map((params) => params.offset)).toEqual([50]);
  });
}
