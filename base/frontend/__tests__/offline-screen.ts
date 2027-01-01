// A platform screen whose connection drops before its live read answers, as the tests of base's screens check it: the
// screen keeps saying it loads and says «Reconnecting…» on top, and once the stream is back the notice goes.
import { DataTable } from '@erplora/ui/components';
import type { DOMWrapper, VueWrapper } from '@vue/test-utils';
import { expect } from 'vitest';

import { BYE, flush, HELLO } from './mount-in-shell';
import type { StreamCall } from '../../../packages/ui/src/sdk/__tests__/live-harness';

interface Offline {
  net: { lastStream(): StreamCall };
  clock: { advance(ms: number): Promise<void> };
  wrapper: { find(selector: string): DOMWrapper<Element> };
}

/** The stream says goodbye: every live read of the screen is reconnecting. */
export async function dropTheConnection(m: Offline): Promise<void> {
  m.net.lastStream().push(BYE);
  await flush();
}

/** The stream opens again after its pause and the server greets it; the screen's reads are asked again on it. */
export async function bringTheConnectionBack(m: Offline): Promise<StreamCall> {
  await m.clock.advance(3000);
  const call = m.net.lastStream();
  call.push(HELLO);
  await flush();
  return call;
}

/** The «Reconnecting…» of the platform's screens (`ReconnectingNotice`), if it is on screen. */
export const reconnectingNotice = (m: Offline): DOMWrapper<Element> => m.wrapper.find('[data-testid="base-reconnecting"]');

/** Whether the screen's table says it loads (its `loading`). */
export const tableLoads = (wrapper: Pick<VueWrapper, 'getComponent'>): unknown =>
  (wrapper.getComponent(DataTable).props() as Record<string, unknown>).loading;

interface OfflineTable extends Offline {
  wrapper: Offline['wrapper'] & Pick<VueWrapper, 'getComponent'>;
  result(call: StreamCall, op: string, data: unknown): Promise<void>;
}

/** Opened, the connection drops before the read `op` answers: the screen says «Reconnecting…» (`says`) and its table
 *  keeps loading; once the stream is back and `op` answers `data`, the notice goes and the table stops loading. */
export async function expectReconnectingWhileTheTableLoads(
  m: OfflineTable,
  { op, data }: { op: string; data: unknown },
  says = 'Reconnecting…',
): Promise<void> {
  await dropTheConnection(m);
  expect(reconnectingNotice(m).text()).toBe(says);
  expect(tableLoads(m.wrapper)).toBe(true);

  await m.result(await bringTheConnectionBack(m), op, data);
  expect(reconnectingNotice(m).exists()).toBe(false);
  expect(tableLoads(m.wrapper)).toBe(false);
}
