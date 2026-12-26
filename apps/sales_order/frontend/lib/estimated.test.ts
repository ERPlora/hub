import { describe, expect, it } from 'vitest';

import { about } from './estimated';

describe('about', () => {
  it('writes «≈» before an estimated figure, never on a line of its own', () => {
    expect(about('81,00\u00A0€', true)).toBe('≈\u00A081,00\u00A0€');
  });

  it('leaves a known figure as it is', () => {
    expect(about('81,00\u00A0€', false)).toBe('81,00\u00A0€');
  });
});
