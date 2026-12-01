import { describe, expect, it } from 'vitest';

import { type Added, addedAcross, allAdded, NOTHING_ADDED, partsOf, stepBlock } from './steps';

const TIP = { amount: 120, label: 'Tip', issue: '' };

describe('allAdded', () => {
  it('adds up what the steps add, names only those that add something and keeps each one’s part by its key', () => {
    expect(allAdded([['tip.tip', TIP], ['x.none', NOTHING_ADDED], ['round.up', { amount: 30, label: 'Round up', issue: '' }]])).toEqual({
      amount: 150,
      label: 'Tip, Round up',
      issue: '',
      parts: { 'tip.tip': 120, 'round.up': 30 },
    });
  });

  it('is nothing with no step, and keeps the first issue a step has', () => {
    expect(allAdded([])).toEqual({ ...NOTHING_ADDED, parts: {} });
    expect(allAdded([['tip.tip', TIP], ['tip.other', { amount: 0, label: 'Tip', issue: 'Write a valid amount.' }]]).issue).toBe(
      'Write a valid amount.',
    );
  });
});

describe('partsOf', () => {
  const payments = [
    { position: 1, method_id: 'm-card' },
    { position: 2, method_id: 'm-cash' },
    { position: 3, method_id: 'm-card' },
  ];

  it('what one step added to each payment of the charge, by the payment’s position, leaving out those it added nothing to', () => {
    const charged: Added[] = [
      { ...TIP, parts: { 'tip.tip': 120 } },
      { ...NOTHING_ADDED, parts: {} },
      { amount: 80, label: 'Tip, Round up', issue: '', parts: { 'tip.tip': 50, 'round.up': 30 } },
    ];
    expect(partsOf('tip.tip', payments, charged)).toEqual([
      { position: 1, method_id: 'm-card', amount: 120 },
      { position: 3, method_id: 'm-card', amount: 50 },
    ]);
    expect(partsOf('round.up', payments, charged)).toEqual([{ position: 3, method_id: 'm-card', amount: 30 }]);
  });

  it('in the order of the positions, whatever the order the sale lists them in', () => {
    const charged = [{ ...TIP, parts: { 'tip.tip': 120 } }, { ...TIP, amount: 60, parts: { 'tip.tip': 60 } }];
    expect(partsOf('tip.tip', [payments[1], payments[0]], charged)).toEqual([
      { position: 1, method_id: 'm-card', amount: 120 },
      { position: 2, method_id: 'm-cash', amount: 60 },
    ]);
  });
});

describe('stepBlock', () => {
  it('stops the charge with the words of a step that cannot be charged as it stands', () => {
    expect(stepBlock({ ...TIP, issue: 'Write a valid amount.' })).toEqual({ kind: 'step', message: 'Write a valid amount.' });
    expect(stepBlock(TIP)).toBeNull();
  });
});

describe('addedAcross', () => {
  it('adds up what the steps add to several payments, named once by those that add something', () => {
    expect(addedAcross([TIP, undefined, { ...TIP, amount: 30 }, { ...NOTHING_ADDED, label: '' }])).toEqual({ amount: 150, label: 'Tip', issue: '' });
    expect(addedAcross([TIP, { amount: 30, label: 'Tip, Round up', issue: '' }]).label).toBe('Tip, Round up');
    expect(addedAcross([])).toEqual(NOTHING_ADDED);
  });
});
