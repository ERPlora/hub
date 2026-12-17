// The files of an email before it is sent (EMAIL_INBOX-F12, F13, F24): each with its name and its size, and the cross
// that removes it, named for the screen reader by the file it removes.
import { describe, expect, it } from 'vitest';

import { click, mountInbox, words } from '../__tests__/mount-inbox';
import PickedFiles from './PickedFiles.vue';

const FILES = [
  { key: 'f1', name: 'pedido.pdf', size: 2048 },
  { key: 'new-0-nota.txt', name: 'nota.txt', size: 1 },
];

describe('PickedFiles', () => {
  it('names each file with its size, and removes the one whose cross is tapped', async () => {
    const { wrapper, find } = await mountInbox(PickedFiles, { props: { files: FILES, testid: 'reply' } });
    expect(words(find('reply-file-0').element)).toBe('pedido.pdf 2 KB');
    const cross = find('reply-file-0-remove');
    expect(cross.attributes('aria-label')).toBe('Remove pedido.pdf');
    expect(cross.attributes('title')).toBe('Remove pedido.pdf');
    await click(find('reply-file-1-remove').element);
    expect(wrapper.emitted('remove')).toEqual([['new-0-nota.txt']]);
  });

  it('paints nothing without files', async () => {
    const { find } = await mountInbox(PickedFiles, { props: { files: [], testid: 'reply' } });
    expect(find('reply-files').exists()).toBe(false);
  });
});
