import { describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';

import { settle } from '../../__tests__/mount-sale';
import { useChargedVersion } from './useChargedVersion';

function setup(opened = 2, readCustomer = vi.fn(async () => true)) {
  const painted = shallowRef<number | undefined>();
  const changed = shallowRef<unknown>(false);
  const charged = useChargedVersion({ painted: () => painted.value, changed: () => changed.value, opened, readCustomer });
  return { painted, changed, readCustomer, ...charged };
}

describe('useChargedVersion', () => {
  it('charges the version the sheet opened with until it paints a total', () => {
    expect(setup(2).version.value).toBe(2);
  });

  it('keeps the version of the first total it painted when a newer one comes in silence', async () => {
    const s = setup();
    s.painted.value = 3;
    await settle();
    s.painted.value = 4;
    await settle();
    expect(s.version.value).toBe(3);
  });

  it('a total painted first that is older than the check it opened with (the till’s own round to the kitchen) charges the newer', async () => {
    const s = setup(5);
    s.painted.value = 4;
    await settle();
    s.painted.value = 5;
    await settle();
    expect(s.version.value).toBe(5);
  });

  it('once the server said the check changed, charges the version of the total it paints now; a newer one that comes in silence after it is refused in its turn', async () => {
    const s = setup();
    s.painted.value = 3;
    await settle();
    s.painted.value = 4;
    s.changed.value = true;
    await settle();
    expect(s.version.value).toBe(4);
    s.painted.value = 5;
    await settle();
    expect(s.version.value).toBe(4);
    s.changed.value = false;
    await settle();
    s.changed.value = true;
    await settle();
    expect(s.version.value).toBe(5);
  });

  it('a refusal that comes before the total it is about waits for that total, and for no other after it', async () => {
    const s = setup();
    s.painted.value = 3;
    await settle();
    s.changed.value = true;
    await settle();
    expect(s.version.value).toBe(3);
    s.painted.value = 4;
    await settle();
    expect(s.version.value).toBe(4);
    s.painted.value = 5;
    await settle();
    expect(s.version.value).toBe(4);
  });

  it('a refusal right after another, with nothing said in between, moves it too', async () => {
    const s = setup();
    s.painted.value = 3;
    await settle();
    s.painted.value = 4;
    s.changed.value = { code: 'sale.order_changed' };
    await settle();
    s.painted.value = 5;
    s.changed.value = { code: 'sale.order_changed' };
    await settle();
    expect(s.version.value).toBe(5);
  });

  it('a write of the sheet’s own moves it to the next version, never past one somebody else wrote', async () => {
    const s = setup();
    s.painted.value = 3;
    await settle();
    s.wrote(4);
    expect(s.version.value).toBe(4);
    s.wrote(6);
    expect(s.version.value).toBe(4);
  });

  it('reads the customer once the new total is painted, and charges it only with that customer read', async () => {
    let read!: (ok: boolean) => void;
    const s = setup(2, vi.fn(() => new Promise<boolean>((resolve) => (read = resolve))));
    s.painted.value = 3;
    await settle();
    s.changed.value = true;
    await settle();
    expect(s.readCustomer).not.toHaveBeenCalled();
    s.painted.value = 4;
    await settle();
    expect(s.readCustomer).toHaveBeenCalledTimes(1);
    expect(s.version.value).toBe(3);
    read(true);
    await settle();
    expect(s.version.value).toBe(4);
  });

  it('a customer that could not be read keeps the version refused; the next refusal reads her again', async () => {
    const s = setup(2, vi.fn(async () => true).mockResolvedValueOnce(false));
    s.painted.value = 3;
    await settle();
    s.painted.value = 4;
    s.changed.value = { code: 'sale.order_changed' };
    await settle();
    expect(s.version.value).toBe(3);
    s.changed.value = { code: 'sale.order_changed' };
    await settle();
    expect(s.version.value).toBe(4);
  });
});
