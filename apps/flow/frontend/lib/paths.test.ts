// The path of a datum of an automation (WORKBOOK FLOW-F11): what a value holds when it is one datum alone.
import { describe, expect, it } from 'vitest';

import { isPath } from './paths';

describe('the path of a datum', () => {
  it('is a root and its fields', () => {
    expect(isPath('input.total')).toBe(true);
    expect(isPath('steps.s1.id')).toBe(true);
    expect(isPath('input')).toBe(false);
    expect(isPath('input.lines.0')).toBe(false);
    expect(isPath('Call them')).toBe(false);
  });
});
