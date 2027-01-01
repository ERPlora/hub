import { describe, expect, it } from 'vitest';

import type { BlockOut } from '../../../../frontend/generated/operation-types/invoice';
import { splitBlocks } from './sheet';

const OBJECT: BlockOut = { kind: 'text', title: 'Object', body: 'Renovating the kitchen' };
const SCOPE: BlockOut = { kind: 'text', title: 'Not included', body: 'Materials' };
const ANNEX: BlockOut = { kind: 'annex', title: 'Plans', body: 'Floor 1\nFloor 2' };
const LINES: BlockOut = { kind: 'lines', title: '', body: '' };

describe('splitBlocks', () => {
  it('puts the blocks before the mark above the table and the ones after it under the totals', () => {
    expect(splitBlocks([OBJECT, LINES, SCOPE, ANNEX])).toEqual({ before: [OBJECT], after: [SCOPE, ANNEX] });
    expect(splitBlocks([LINES, SCOPE])).toEqual({ before: [], after: [SCOPE] });
    expect(splitBlocks([OBJECT, LINES])).toEqual({ before: [OBJECT], after: [] });
  });

  it('without blocks there is only the table; blocks without the mark go under the totals', () => {
    expect(splitBlocks([])).toEqual({ before: [], after: [] });
    expect(splitBlocks([SCOPE])).toEqual({ before: [], after: [SCOPE] });
  });
});
