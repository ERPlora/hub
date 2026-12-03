import { describe, expect, it } from 'vitest';

import type { DocumentBlockOut } from '../operations/fields';
import { blockLabel, contactFacts, freeBlocks, splitBlocks } from './sheet';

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

describe('freeBlocks', () => {
  it('lists the text blocks and annexes with their index in the document’s list, the mark left out', () => {
    expect(freeBlocks([OBJECT, LINES, SCOPE, ANNEX])).toEqual([
      { index: 0, block: OBJECT },
      { index: 2, block: SCOPE },
      { index: 3, block: ANNEX },
    ]);
    expect(freeBlocks([LINES])).toEqual([]);
  });
});

describe('blockLabel', () => {
  it('names a block by its title', () => {
    expect(blockLabel(OBJECT)).toBe('Object');
  });

  it('without a title, by the start of its first line', () => {
    expect(blockLabel({ kind: 'text', title: ' ', body: 'Payment on delivery\nBank transfer' })).toBe('Payment on delivery');
    const long = 'A'.repeat(80);
    expect(blockLabel({ kind: 'annex', title: '', body: long })).toBe(`${'A'.repeat(60)}…`);
  });
});

describe('contactFacts', () => {
  const t = (key: string) => (key === 'invoice.document.attention' ? 'Attention of' : key);

  it('says whom the document is addressed to, under that label', () => {
    expect(contactFacts('Marta Ruiz', t)).toEqual([{ key: 'customer-contact', label: 'Attention of', value: 'Marta Ruiz' }]);
  });

  it('says nothing when it is addressed to no one', () => {
    expect(contactFacts('', t)).toEqual([]);
    expect(contactFacts('  ', t)).toEqual([]);
  });
});
