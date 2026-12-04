import { describe, expect, it } from 'vitest';

import type { DocumentBlockOut } from '../operations/fields';
import { splitBlocks } from './sheet';

const OBJECT: DocumentBlockOut = { kind: 'text', title: 'Object', body: 'Renovating the kitchen' };
const SCOPE: DocumentBlockOut = { kind: 'text', title: 'Not included', body: 'Materials' };
const ANNEX: DocumentBlockOut = { kind: 'annex', title: 'Plans', body: 'Floor 1\nFloor 2' };
const LINES: DocumentBlockOut = { kind: 'lines' };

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
