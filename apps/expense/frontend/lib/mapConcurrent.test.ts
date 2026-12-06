import { describe, expect, it } from 'vitest';

import { mapConcurrent } from './mapConcurrent';

describe('mapConcurrent', () => {
  it('keeps result order while running no more than the requested workers', async () => {
    let active = 0;
    let maximum = 0;
    const waiting: ((value: number) => void)[] = [];
    const running = mapConcurrent([0, 1, 2, 3], (value) => {
      active += 1;
      maximum = Math.max(maximum, active);
      return new Promise<number>((resolve) => waiting.push((result) => {
        active -= 1;
        resolve(result);
      }));
    }, 2);
    expect(waiting).toHaveLength(2);
    waiting[1](11);
    await Promise.resolve();
    expect(waiting).toHaveLength(3);
    waiting[0](10);
    waiting[2](12);
    await Promise.resolve();
    waiting[3](13);
    expect(await running).toEqual([10, 11, 12, 13]);
    expect(maximum).toBe(2);
  });
});
