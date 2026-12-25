import { describe, expect, it, vi } from 'vitest';
import { createMemoryHistory } from 'vue-router';

import { gated, gateOf } from './history-gate';

describe('a history with a gate', () => {
  function onSecondPage() {
    const history = gated(createMemoryHistory());
    history.push('/a');
    history.push('/b');
    return history;
  }

  it('tells every listener of a step while nothing guards it', () => {
    const history = onSecondPage();
    const [first, second] = [vi.fn(), vi.fn()];
    history.listen(first);
    history.listen(second);
    history.go(-1);
    for (const listener of [first, second]) expect(listener).toHaveBeenCalledExactlyOnceWith('/a', '/b', expect.objectContaining({ delta: -1 }));
  });

  it('asks once per step, before anyone hears of it, and a step turned down reaches nobody', () => {
    const history = onSecondPage();
    const [first, second] = [vi.fn(), vi.fn()];
    history.listen(first);
    history.listen(second);
    const lets = vi.fn(() => false);
    gateOf(history).lets = lets;
    history.go(-1);
    expect(lets).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ delta: -1 }));
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });

  it('forgets the listener that lets go', () => {
    const history = onSecondPage();
    const listener = vi.fn();
    history.listen(listener)();
    history.go(-1);
    expect(listener).not.toHaveBeenCalled();
  });

  it('a history with no gate says so', () => {
    expect(() => gateOf(createMemoryHistory())).toThrow(/gated/);
  });
});
