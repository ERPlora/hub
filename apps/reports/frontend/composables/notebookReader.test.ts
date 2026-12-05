import { describe, expect, it } from 'vitest';

import { useNotebookReader } from './notebookReader';

describe('notebook reader', () => {
  it('is the reading and recalculation unit of a notebook', () => {
    expect(useNotebookReader).toBeTypeOf('function');
  });
});
