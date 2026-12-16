// A reply on its way, in the composer's place (EMAIL_INBOX-F27): its author reads «Sending…» with «Undo»; anybody else,
// who is sending it, and nobody starts another reply meanwhile.
import { describe, expect, it } from 'vitest';

import { click, mountInbox, words } from '../__tests__/mount-inbox';
import SendingLine from './SendingLine.vue';

describe('SendingLine', () => {
  it('lets its author take it back', async () => {
    const m = await mountInbox(SendingLine, { props: { mine: true, author: 'Luis Gil', pending: false, testid: 'reply-sending' } });
    expect(words(m.find('reply-sending').element)).toContain('Sending…');
    await click(m.find('reply-sending-undo').element);
    expect(m.wrapper.emitted('undo')).toHaveLength(1);
  });

  it('tells anybody else who is sending it, with nothing to press', async () => {
    const m = await mountInbox(SendingLine, { props: { mine: false, author: 'Marta', pending: false, testid: 'reply-sending' } });
    expect(words(m.find('reply-sending').element)).toContain('Marta is sending a reply');
    expect(m.find('reply-sending-undo').exists()).toBe(false);
  });

  it('holds «Undo» while it is being taken back', async () => {
    const m = await mountInbox(SendingLine, { props: { mine: true, author: 'Luis Gil', pending: true, testid: 'reply-sending' } });
    expect((m.find('reply-sending-undo').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });
});
