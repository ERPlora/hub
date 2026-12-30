// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { corpusFiles } from './qa-corpus';

describe('corpusFiles', () => {
  it('reads every JSON file of a corpus, by name', () => {
    const files = corpusFiles('scenarios');
    const names = files.map((file) => file.source);
    expect(names).toEqual([...names].sort());
    expect(names[0]).toBe('s01-menu-from-excel.json');
    expect(JSON.parse(files[0].text)).toMatchObject({ id: 's01-menu-from-excel' });
  });
});
