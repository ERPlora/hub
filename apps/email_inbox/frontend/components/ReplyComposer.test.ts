// The box under the thread (EMAIL_INBOX-F12, F17): «Reply» writes to the other side, «Internal note» writes for the
// team; the reply first.
import { describe, expect, it } from 'vitest';
import { h } from 'vue';

import { conversation, ionValue, markupText, mountInbox } from '../__tests__/mount-inbox';
import ReplyComposer from './ReplyComposer.vue';

const shown = (el: { attributes: (name: string) => string | undefined }) => !(el.attributes('style') ?? '').includes('display: none');

async function mountComposer() {
  return mountInbox({
    render: () =>
      h(ReplyComposer, { conversation: conversation() }, { note: () => h('p', { 'data-testid': 'note-box' }, 'note') }),
  });
}

describe('ReplyComposer', () => {
  it('offers «Reply» and «Internal note», the reply first', async () => {
    const { find } = await mountComposer();
    expect(markupText(find('email-inbox-composer-tab-reply').html())).toBe('Reply');
    expect(markupText(find('email-inbox-composer-tab-note').html())).toBe('Internal note');
    expect(shown(find('email-inbox-reply'))).toBe(true);
    expect(shown(find('email-inbox-composer-note'))).toBe(false);
  });

  it('turns to the internal note and back to the reply, keeping what was typed in each', async () => {
    const { find } = await mountComposer();
    await ionValue(find('email-inbox-reply-text').element, 'Hola', 'ionInput');
    await ionValue(find('email-inbox-composer-tabs').element, 'note');
    expect(shown(find('email-inbox-composer-note'))).toBe(true);
    expect(find('note-box').exists()).toBe(true);
    expect(shown(find('email-inbox-reply'))).toBe(false);
    await ionValue(find('email-inbox-composer-tabs').element, 'reply');
    expect(shown(find('email-inbox-reply'))).toBe(true);
    expect((find('email-inbox-reply-text').element as HTMLElement & { value?: string }).value).toBe('Hola');
  });
});
