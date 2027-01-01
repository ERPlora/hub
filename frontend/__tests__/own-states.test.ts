// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { againstOwnStates } from './own-states';

describe('againstOwnStates', () => {
  it('keeps apart what was found and no entry explains, and each entry no longer found', () => {
    const own = { 'a.vue#state': 'a call', 'gone.vue#state': 'a call' };
    expect(againstOwnStates(['a.vue#state', 'b.vue#status'], own)).toEqual({ unexplained: ['b.vue#status'], stale: ['gone.vue#state'] });
    expect(againstOwnStates([], {})).toEqual({ unexplained: [], stale: [] });
  });
});
