// The head every email of a thread shares, sent or scheduled: who wrote it, from which address, to whom and when.
// Its actions beside when are in the tests of who fills them (ScheduledMessage.test.ts).
import { describe, expect, it } from 'vitest';

import { mountInbox, words } from '../__tests__/mount-inbox';
import MessageHead from './MessageHead.vue';

async function mountHead(props: Record<string, unknown> = {}) {
  const m = await mountInbox(MessageHead, { props: { testid: 'head', name: 'Fernanda Montesinos', when: '10:42 AM', ...props } });
  return { ...m, said: (part: string) => words(m.find(`head-${part}`).element) };
}

describe('MessageHead', () => {
  it('says who wrote it, from which address, where it came from, to whom and when', async () => {
    const { said, find } = await mountHead({
      address: 'fernanda@salon.example',
      origin: 'From another program',
      to: 'lucia@cliente.example',
      cc: 'marta@salon.example',
      bcc: 'luis@salon.example',
      whole: 'Dec 3, 2026, 10:42 AM',
    });
    expect(['from', 'origin', 'to', 'cc', 'bcc', 'when'].map(said)).toEqual([
      'Fernanda Montesinos fernanda@salon.example',
      'From another program',
      'To: lucia@cliente.example',
      'Cc: marta@salon.example',
      'Bcc: luis@salon.example',
      '10:42 AM',
    ]);
    expect(find('head-when').attributes('title'), 'the whole date, at a hover').toBe('Dec 3, 2026, 10:42 AM');
  });

  it('leaves out what the email does not say', async () => {
    const { said, find } = await mountHead();
    expect(said('from')).toBe('Fernanda Montesinos');
    expect(['origin', 'to', 'cc', 'bcc'].filter((part) => find(`head-${part}`).exists())).toEqual([]);
  });
});
