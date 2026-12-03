// The files a person adds to an email before sending it (EMAIL_INBOX-F12, F13): picked one or several at a time, each
// removable, and sent in base64 as the server takes them; the server judges how much they may weigh.
import { describe, expect, it } from 'vitest';

import { useAttachments } from './useAttachments';

const file = (name: string, text: string, type = 'text/plain') => new File([text], name, { type });

describe('useAttachments', () => {
  it('keeps the files picked, in order, each time adding to the others', () => {
    const files = useAttachments();
    files.add([file('a.txt', 'a')]);
    files.add([file('b.pdf', 'b', 'application/pdf')]);
    expect(files.files.value.map((f) => f.name)).toEqual(['a.txt', 'b.pdf']);
  });

  it('removes one file', () => {
    const files = useAttachments();
    files.add([file('a.txt', 'a'), file('b.txt', 'b')]);
    files.remove(0);
    expect(files.files.value.map((f) => f.name)).toEqual(['b.txt']);
  });

  it('gives the files as the server takes them: name, type and content in base64', async () => {
    const files = useAttachments();
    files.add([file('hola.txt', 'hola'), new File(['x'], 'raw')]);
    expect(await files.payload()).toEqual([
      { name: 'hola.txt', content_type: 'text/plain', data: btoa('hola') },
      { name: 'raw', content_type: 'application/octet-stream', data: btoa('x') },
    ]);
  });

  it('forgets every file once sent', () => {
    const files = useAttachments();
    files.add([file('a.txt', 'a')]);
    files.clear();
    expect(files.files.value).toEqual([]);
  });
});
