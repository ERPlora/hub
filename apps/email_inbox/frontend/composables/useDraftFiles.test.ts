// The files of a draft: those the Hub keeps for it and those picked since, shown together; one is taken off by its key,
// and the picked ones go in base64 with the next save.
import { describe, expect, it } from 'vitest';

import { useDraftFiles } from './useDraftFiles';

const KEPT = { id: 'f1', name: 'menu.pdf', content_type: 'application/pdf', size: 2048, forwarded: false };

describe('useDraftFiles', () => {
  it('shows the kept files and the picked ones, and counts them', () => {
    const files = useDraftFiles();
    files.kept.value = [KEPT];
    files.add([new File(['hola'], 'nota.txt', { type: 'text/plain' })]);
    expect(files.files.value.map((one) => [one.name, one.size])).toEqual([
      ['menu.pdf', 2048],
      ['nota.txt', 4],
    ]);
    expect(files.count.value).toBe(2);
  });

  it('takes one off by its key, kept or picked', () => {
    const files = useDraftFiles();
    files.kept.value = [KEPT];
    files.add([new File(['a'], 'a.txt'), new File(['b'], 'b.txt')]);
    const [, first, second] = files.files.value;
    files.remove(KEPT.id);
    files.remove(first.key);
    expect(files.files.value.map((one) => one.name)).toEqual([second.name]);
  });

  it('weighs what a save keeps: the files of its own kept and the picked ones, not those of the forwarded email', () => {
    const files = useDraftFiles();
    files.kept.value = [KEPT, { ...KEPT, id: 'f2', size: 9_000_000, forwarded: true }];
    const picked = [new File(['hola'], 'nota.txt'), new File(['x'], 'x.bin')];
    files.add(picked);
    expect(files.weight(picked)).toBe(2048 + 4 + 1);
    expect(files.weight([])).toBe(2048);
  });

  it('gives the picked files as the save takes them', async () => {
    const files = useDraftFiles();
    const picked = [new File(['menu'], 'menu.txt', { type: 'text/plain' }), new File(['x'], 'x.bin')];
    expect(await files.payload(picked)).toEqual([
      { name: 'menu.txt', content_type: 'text/plain', data: 'bWVudQ==' },
      { name: 'x.bin', content_type: 'application/octet-stream', data: 'eA==' },
    ]);
  });
});
