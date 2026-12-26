// An automation saved for the first time is opened again on its own address: the mark that says it was
// just saved is read there once (FLOW-F09: «Saved.» and the editor stays on it).
import { describe, expect, it } from 'vitest';

import { emptyDocument } from './document';
import { markSaved, takeSaved } from './justSaved';

describe('justSaved', () => {
  it('a mark is read once, and only for its automation', () => {
    markSaved('f1', () => null, 'Not turned on.');
    expect(takeSaved('f2')).toBeNull();
    expect(takeSaved('f1')).toEqual({ written: null, failed: 'Not turned on.' });
    expect(takeSaved('f1')).toBeNull();
  });

  it('brings what is on screen when it is read, not when it was left', () => {
    let name = 'Big';
    markSaved('f1', () => ({ ...emptyDocument(), name }), '');
    name = 'Big sale';
    expect(takeSaved('f1')?.written?.name).toBe('Big sale');
  });
});
