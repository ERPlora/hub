import { describe, expect, it } from 'vitest';
import { shallowRef } from 'vue';

import { useWritten } from './useWritten';

describe('useWritten', () => {
  it('writes back only the parts changed since a moment, each part whole', () => {
    const [name, note, shown] = [shallowRef('Ann'), shallowRef(''), shallowRef(false)];
    const { written, writtenSince, write } = useWritten([[name], [note, shown]]);
    const sent = written();
    note.value = 'Thank you';
    const since = writtenSince(sent);
    [name.value, note.value, shown.value] = ['Ann B.', '', true];
    write(since);
    expect([name.value, note.value, shown.value]).toEqual(['Ann B.', 'Thank you', false]);
  });

  it('a part holding the same as before has not changed', () => {
    const rows = shallowRef([{ uid: 1, text: 'a' }]);
    const { written, writtenSince } = useWritten([[rows]]);
    const sent = written();
    rows.value = [{ uid: 1, text: 'a' }];
    expect(writtenSince(sent)).toEqual([null]);
  });
});
