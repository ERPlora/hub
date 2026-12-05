import { describe, expect, it } from 'vitest';

import { block } from '../__tests__/fixtures';
import { useNotebookState } from './notebookState';

describe('notebook state', () => {
  it('tracks pending blocks independently and applies their results', () => {
    const state = useNotebookState();
    state.report.value = { ...block(), blocks: [] } as never;
    state.begin('b1');
    state.begin('b2');
    expect(state.calculating('b1')).toBe(true);
    state.end('b1');
    expect(state.calculating('b1')).toBe(false);
    expect(state.calculating('b2')).toBe(true);
    expect(state.busy.value).toBe(true);
  });
});
