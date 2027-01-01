// A live list asked something new while the connection is down, as the tests of the hub's list engines check it: the
// till's lists (useLoadMoreList) and VeriFactu's (useLiveWindows).
import { expect, it } from 'vitest';

import { BYE, flush } from './mount-in-shell';
import type { StreamCall } from '../../../packages/ui/src/sdk/__tests__/live-harness';

interface OfflineList {
  status: { value: string };
  pending: { value: boolean };
  rows: { value: unknown[] };
}

interface OfflineHarness {
  net: { lastStream(): StreamCall };
  query: { value: Record<string, unknown> };
  list(): OfflineList;
}

/** Shown `show` first, then asked `next` while the connection is down, the list says it reconnects and that the
 *  query of now loads, with none of the rows of the query before. */
export function itLoadsANewQueryOffline<H extends OfflineHarness>(
  setup: () => Promise<H>,
  show: (harness: H) => Promise<void>,
  next: Record<string, unknown>,
): void {
  it('without the connection, a new query not read yet is pending, never an answer of none (hub#5461)', async () => {
    const harness = await setup();
    await show(harness);
    expect(harness.list().pending.value).toBe(false);
    harness.net.lastStream().push(BYE);
    await flush();
    harness.query.value = next;
    await flush();
    expect([harness.list().status.value, harness.list().pending.value, harness.list().rows.value]).toEqual(['reconnecting', true, []]);
  });
}
