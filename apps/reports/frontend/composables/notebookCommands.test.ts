import { describe, expect, it } from 'vitest';

import { useNotebookCommands } from './notebookCommands';

describe('notebook commands', () => {
  it('is the command unit of a notebook', () => {
    expect(useNotebookCommands).toBeTypeOf('function');
  });
});
