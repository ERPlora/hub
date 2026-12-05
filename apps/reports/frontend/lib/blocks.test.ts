import { describe, expect, it } from 'vitest';

import { block } from '../__tests__/fixtures';
import { addCopy, moveBlock, removeBlock, replaceBlock } from './blocks';

describe('notebook block order', () => {
  const first = block('b1');
  const second = { ...block('b2'), position: 2 };
  const third = { ...block('b3'), position: 3 };

  it('replaces a calculated block without losing its place', () => {
    expect(replaceBlock([first, second], { ...first, request: 'New' }).map((item) => [item.id, item.position, item.request])).toEqual([
      ['b1', 1, 'New'],
      ['b2', 2, 'Sales this month'],
    ]);
  });

  it('inserts a duplicate immediately below and renumbers the following blocks', () => {
    const copy = { ...block('copy'), position: 2 };
    expect(addCopy([first, second, third], copy).map((item) => [item.id, item.position])).toEqual([
      ['b1', 1],
      ['copy', 2],
      ['b2', 3],
      ['b3', 4],
    ]);
  });

  it('moves up and down without leaving gaps', () => {
    expect(moveBlock([first, second, third], 'b3', 1).map((item) => [item.id, item.position])).toEqual([
      ['b3', 1],
      ['b1', 2],
      ['b2', 3],
    ]);
  });

  it('removes a block and closes its position', () => {
    expect(removeBlock([first, second, third], 'b2').map((item) => [item.id, item.position])).toEqual([
      ['b1', 1],
      ['b3', 2],
    ]);
  });
});
