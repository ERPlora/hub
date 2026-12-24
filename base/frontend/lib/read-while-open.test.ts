// The conversation on screen is left read each time it comes with something unread, also when it comes while the mark
// before is still on its way.
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, shallowRef } from 'vue';

import { useReadWhileOpen } from './read-while-open';

interface Row {
  id: string;
  unread: number;
}

function setup(first?: Row, onScreen?: () => boolean) {
  const row = shallowRef<Row | undefined>(first);
  const answers: { done: () => void; fail: () => void }[] = [];
  const read = vi.fn<(row: Row) => Promise<void>>(
    () => new Promise((resolve, reject) => answers.push({ done: resolve, fail: () => reject(new Error('down')) })),
  );
  const scope = effectScope();
  const mark = scope.run(() => useReadWhileOpen(row, { unread: (r) => r.unread > 0, read, onScreen }))!;
  const comes = async (next: Row) => {
    row.value = next;
    await nextTick();
  };
  const answered = async (how: 'done' | 'fail' = 'done') => {
    answers.shift()![how]();
    await flushPromises();
  };
  return { row, read, mark, comes, answered, scope, ids: () => read.mock.calls.map(([r]) => r.id) };
}

describe('useReadWhileOpen', () => {
  it('reads what opens with something unread, and nothing when it has none', () => {
    expect(setup({ id: 'c1', unread: 2 }).ids()).toEqual(['c1']);
    expect(setup({ id: 'c1', unread: 0 }).ids()).toEqual([]);
  });

  it('what arrives while the mark is on its way is marked once it ends', async () => {
    const s = setup({ id: 'c1', unread: 1 });
    await s.comes({ id: 'c1', unread: 2 });
    expect(s.read).toHaveBeenCalledTimes(1);
    await s.answered();
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it('a new message that leaves the same count is marked too', async () => {
    const s = setup({ id: 'c1', unread: 1 });
    await s.answered();
    await s.comes({ id: 'c1', unread: 1 });
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it('asks nothing again when it came back read while the mark was on its way', async () => {
    const s = setup({ id: 'c1', unread: 1 });
    await s.comes({ id: 'c1', unread: 0 });
    await s.answered();
    expect(s.read).toHaveBeenCalledTimes(1);
  });

  it('a mark that fails is not repeated by itself: the next message asks for it', async () => {
    const s = setup({ id: 'c1', unread: 1 });
    await s.answered('fail');
    expect(s.read).toHaveBeenCalledTimes(1);
    await s.comes({ id: 'c1', unread: 2 });
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it('another conversation opened while the mark is on its way is the one marked next', async () => {
    const s = setup({ id: 'c1', unread: 1 });
    await s.comes({ id: 'c2', unread: 3 });
    await s.answered();
    expect(s.ids()).toEqual(['c1', 'c2']);
  });

  it('once closed, what was waiting for the mark is not marked', async () => {
    const s = setup({ id: 'c1', unread: 1 });
    await s.comes({ id: 'c1', unread: 2 });
    s.scope.stop();
    await s.answered();
    expect(s.read).toHaveBeenCalledTimes(1);
  });

  it('nobody looking at it, it waits until it is asked again', async () => {
    let looking = false;
    const s = setup({ id: 'c1', unread: 1 }, () => looking);
    expect(s.ids()).toEqual([]);
    looking = true;
    s.mark();
    expect(s.ids()).toEqual(['c1']);
  });
});
