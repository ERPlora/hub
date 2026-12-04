// «Attach» (EMAIL_INBOX-F12, F13): the paper clip, its name only for the screen reader and the pointer, opens the
// device's file chooser and hands over the files picked, one or several.
import { describe, expect, it, vi } from 'vitest';

import { click, mountInbox } from '../__tests__/mount-inbox';
import AttachButton from './AttachButton.vue';

describe('AttachButton', () => {
  it('is the paper clip alone, named «Attach»', async () => {
    const { find } = await mountInbox(AttachButton, { props: { testid: 'reply' } });
    const button = find('reply-attach');
    expect(button.attributes('aria-label')).toBe('Attach');
    expect(button.attributes('title')).toBe('Attach');
    expect(button.text()).toBe('');
  });

  it('opens the file chooser and hands over the files picked', async () => {
    const { find, wrapper } = await mountInbox(AttachButton, { props: { testid: 'reply' } });
    const input = find('reply-attach-input').element as HTMLInputElement;
    const chooser = vi.spyOn(input, 'click');
    await click(find('reply-attach').element);
    expect(chooser).toHaveBeenCalled();
    const picked = new File(['a'], 'a.pdf');
    Object.defineProperty(input, 'files', { value: [picked] });
    input.dispatchEvent(new Event('change'));
    expect(wrapper.emitted('pick')).toEqual([[[picked]]]);
    expect(input.multiple).toBe(true);
  });
});
