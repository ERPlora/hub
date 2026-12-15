// What the tests of Availability's three views check alike: with the app off here, its notice takes the table's place.
import { DataTable } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import { expect, it } from 'vitest';
import type { Component } from 'vue';

import { errorFrame, flush, type mountReservation } from './mount-reservation';

type Mounted = Awaited<ReturnType<typeof mountReservation>>;

export function itGivesWayToTheAppOff(setup: () => Promise<Mounted>, op: OpName, testid: string): void {
  it('with the app off here, its notice takes the table’s place', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(op), 'app_inactive'));
    await flush();
    expect(s.wrapper.findComponent(DataTable as unknown as Component).exists()).toBe(false);
    expect(s.find(`${testid}-inactive`).exists()).toBe(true);
  });
}
