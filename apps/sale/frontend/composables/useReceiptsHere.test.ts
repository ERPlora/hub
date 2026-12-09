// Whether this device prints the bill and the receipt (PRINTING-F26): asked of Printing only while it is on and the
// person may print; Printing's answer follows its settings live, and until it answers, or without Printing, nothing
// stops the screen's paper. Printing's own refusal is told apart from any other failure.
import { ApiError } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { type ComputedRef, type Ref, ref } from 'vue';

import { MANAGER, mountComposable, settle } from '../__tests__/mount-sale';
import { leftToTheMainTill, useReceiptsHere } from './useReceiptsHere';

const QUERY = 'printing.device.can_print_receipts';
const PRINTING_ON: SessionMe['apps'] = [{ label: 'printing', state: 'on' }];

function sessionWith(apps: SessionMe['apps'], permissions: string[] = ['printing.print']): SessionMe {
  return { ...MANAGER, apps, permissions: [...MANAGER.permissions, ...permissions] };
}

/** `subscribes`: the stream opens for Printing's query (none opens when nothing is asked). */
async function setup(session: SessionMe | Ref<SessionMe>, subscribes = true) {
  let here!: ComputedRef<boolean>;
  const m = await mountComposable(
    () => {
      here = useReceiptsHere();
    },
    { session },
  );
  if (subscribes) await m.live();
  return { ...m, here: () => here.value };
}

describe('useReceiptsHere', () => {
  it('follows Printing’s answer for this device while Printing is on and the person may print', async () => {
    const s = await setup(sessionWith(PRINTING_ON));
    expect(s.params(QUERY)).toEqual([{}]);
    expect(s.here()).toBe(true);
    await s.result(QUERY, { allowed: false });
    expect(s.here()).toBe(false);
    await s.result(QUERY, { allowed: true });
    expect(s.here()).toBe(true);
  });

  it('asks nothing and stops nothing without Printing on or without the right to print', async () => {
    for (const session of [sessionWith([]), sessionWith([{ label: 'printing', state: 'off' }]), sessionWith(PRINTING_ON, [])]) {
      const s = await setup(session, false);
      await settle();
      expect(s.params(QUERY)).toEqual([]);
      expect(s.here()).toBe(true);
    }
  });

  it('lets the screen print again when Printing is switched off meanwhile', async () => {
    const session = ref(sessionWith(PRINTING_ON));
    const s = await setup(session);
    await s.result(QUERY, { allowed: false });
    expect(s.here()).toBe(false);
    session.value = sessionWith([]);
    await settle();
    expect(s.here()).toBe(true);
  });
});

describe('leftToTheMainTill', () => {
  it('is Printing’s refusal of the bill and the receipt on this device, and nothing else', () => {
    expect(leftToTheMainTill(new ApiError(409, 'printing.main_device_only', 'At the main till.'))).toBe(true);
    expect(leftToTheMainTill(new ApiError(409, 'sale.no_printer', 'No printer.'))).toBe(false);
    expect(leftToTheMainTill(new Error('printing.main_device_only'))).toBe(false);
  });
});
