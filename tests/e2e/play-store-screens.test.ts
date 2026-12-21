// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { screensOf } from './play-store-screens';

const slugs = (key: Parameters<typeof screensOf>[0]) => screensOf(key).map(({ screen, position }) => `${position}-${screen.slug}`);

describe('screensOf, what each device of the listing shows and in which order', () => {
  it('opens the phone and the 7-inch tablet on the Home, with between 6 and 8 screens', () => {
    for (const key of ['phone', 'tablet-7'] as const) {
      expect(slugs(key)[0], key).toBe('1-home');
      expect(slugs(key).length, key).toBeGreaterThanOrEqual(6);
      expect(slugs(key).length, key).toBeLessThanOrEqual(8);
    }
  });

  it('leaves the Home out of the 10-inch tablet, where its setup list shows below the apps, and numbers the rest from 1', () => {
    const tablet = slugs('tablet-10');
    expect(tablet.some((slug) => slug.endsWith('-home'))).toBe(false);
    expect(tablet[0]).toBe('1-pos');
    expect(tablet.map((slug) => Number(slug.split('-')[0]))).toEqual(tablet.map((_, index) => index + 1));
    expect(tablet.length).toBeGreaterThanOrEqual(6);
  });

  it('leaves the till out of the 7-inch tablet, whose check lying down cuts even its own empty text', () => {
    expect(slugs('tablet-7').some((slug) => slug.endsWith('-pos'))).toBe(false);
    expect(slugs('phone')).toContain('2-pos');
  });
});
