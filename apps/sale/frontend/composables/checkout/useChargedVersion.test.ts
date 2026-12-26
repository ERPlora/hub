import { describe, expect, it } from 'vitest';
import { nextTick, shallowRef } from 'vue';

import { useChargedVersion } from './useChargedVersion';

function setup(opened = 2) {
  const painted = shallowRef<number | undefined>();
  const changed = shallowRef<unknown>(false);
  const charged = useChargedVersion(() => painted.value, () => changed.value, opened);
  return { painted, changed, ...charged };
}

describe('useChargedVersion', () => {
  it('charges the version the sheet opened with until it paints a total', () => {
    expect(setup(2).version.value).toBe(2);
  });

  it('keeps the version of the first total it painted when a newer one comes in silence', async () => {
    const s = setup();
    s.painted.value = 3;
    await nextTick();
    s.painted.value = 4;
    await nextTick();
    expect(s.version.value).toBe(3);
  });

  it('a total painted first that is older than the check it opened with (the till’s own round to the kitchen) charges the newer', async () => {
    const s = setup(5);
    s.painted.value = 4;
    await nextTick();
    s.painted.value = 5;
    await nextTick();
    expect(s.version.value).toBe(5);
  });

  it('once the server said the check changed, charges the version of the total it paints now; a newer one that comes in silence after it is refused in its turn', async () => {
    const s = setup();
    s.painted.value = 3;
    await nextTick();
    s.painted.value = 4;
    s.changed.value = true;
    await nextTick();
    expect(s.version.value).toBe(4);
    s.painted.value = 5;
    await nextTick();
    expect(s.version.value).toBe(4);
    s.changed.value = false;
    await nextTick();
    s.changed.value = true;
    await nextTick();
    expect(s.version.value).toBe(5);
  });

  it('a refusal that comes before the total it is about waits for that total, and for no other after it', async () => {
    const s = setup();
    s.painted.value = 3;
    await nextTick();
    s.changed.value = true;
    await nextTick();
    expect(s.version.value).toBe(3);
    s.painted.value = 4;
    await nextTick();
    expect(s.version.value).toBe(4);
    s.painted.value = 5;
    await nextTick();
    expect(s.version.value).toBe(4);
  });

  it('a refusal right after another, with nothing said in between, moves it too', async () => {
    const s = setup();
    s.painted.value = 3;
    await nextTick();
    s.painted.value = 4;
    s.changed.value = { code: 'sale.order_changed' };
    await nextTick();
    s.painted.value = 5;
    s.changed.value = { code: 'sale.order_changed' };
    await nextTick();
    expect(s.version.value).toBe(5);
  });

  it('a write of the sheet’s own moves it to the next version, never past one somebody else wrote', async () => {
    const s = setup();
    s.painted.value = 3;
    await nextTick();
    s.wrote(4);
    expect(s.version.value).toBe(4);
    s.wrote(6);
    expect(s.version.value).toBe(4);
  });
});
