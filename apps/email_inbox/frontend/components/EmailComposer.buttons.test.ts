// An email's Reply and Reply all buttons, and the conversation's, on a reply's composer (EMAIL_INBOX-F12, F31): with the
// person's own draft already answering that email that way they only open it, keeping the copies the person changed;
// another way asks the Hub, and a draft that was there before the button is never thrown away when the composer goes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { draftOut as draft } from '../__tests__/draft-out';
import { flush, prop } from '../__tests__/mount-inbox';
import { mountReply } from '../__tests__/mount-reply';
import EmailFields from './EmailFields.vue';

const JORGE = { address: 'jorge@estudio.example', name: 'Jorge Vidal' };
const ASESORA = { address: 'asesora@gestoria.example', name: '' };

type Answer = (how: string, messageId?: string) => Promise<void>;
const pressed = (m: Awaited<ReturnType<typeof mountReply>>, how: string, messageId?: string) =>
  (m.wrapper.vm as unknown as { answer: Answer }).answer(how, messageId);
const saves = (m: Awaited<ReturnType<typeof mountReply>>) => m.sent().filter((call) => call.path.endsWith('/drafts/save'));

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});

afterEach(() => vi.useRealTimers());

describe('EmailComposer: an email’s buttons', () => {
  it('only open the person’s draft that already answers that email that way, keeping the copies they changed', async () => {
    const all = await mountReply(draft({ reply_all: true, cc: [], text: 'Sin Jorge' }));
    await pressed(all, 'replyAll', 'm1');
    await flush();
    expect([saves(all), prop(all.composer(), 'open'), prop(all.wrapper.findComponent(EmailFields), 'cc')]).toEqual([[], true, []]);
    const one = await mountReply(draft({ cc: [ASESORA], text: 'Con la gestoría' }));
    await pressed(one, 'reply');
    await flush();
    expect([saves(one), prop(one.wrapper.findComponent(EmailFields), 'cc')]).toEqual([[], [ASESORA]]);
  });

  it('never throw away a draft written before when they change its way and the composer goes', async () => {
    const m = await mountReply(draft({ reply_all: true, cc: [JORGE], text: 'Escrito ayer' }), {
      '/api/email_inbox/drafts/save': [200, draft({ cc: [], text: 'Escrito ayer' })],
    });
    await pressed(m, 'reply');
    await flush();
    expect(saves(m)[0].body).toMatchObject({ reply_all: false, cc: [] });
    m.wrapper.unmount();
    await flush();
    expect(m.sent().map((call) => call.path)).not.toContain('/api/email_inbox/drafts/discard');
  });
});
