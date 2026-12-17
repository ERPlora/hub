// An email's Reply and Reply all buttons, and the conversation's, on a reply's composer (EMAIL_INBOX-F12, F31): with the
// person's own draft already answering that email that way they only open it, keeping the copies the person changed;
// another way asks the Hub, and a draft that was there before the button is never thrown away when the composer goes.
// Pressed before the draft kept is read (a composer that has just come back from a forward, a slow network), they
// decide once it is.
import { describe, expect, it } from 'vitest';

import { draftOut as draft } from '../__tests__/draft-out';
import { onDraftClock } from '../__tests__/draft-host';
import { flush, prop } from '../__tests__/mount-inbox';
import { mountReply, mountReplyUnread } from '../__tests__/mount-reply';
import EmailFields from './EmailFields.vue';

const JORGE = { address: 'jorge@estudio.example', name: 'Jorge Vidal' };
const ASESORA = { address: 'asesora@gestoria.example', name: '' };

type Answer = (how: string, messageId?: string) => Promise<void>;
type Mounted = Awaited<ReturnType<typeof mountReply>>;
const pressed = (m: Mounted, how: string, messageId?: string) => (m.wrapper.vm as unknown as { answer: Answer }).answer(how, messageId);
const saves = (m: Mounted) => m.sent().filter((call) => call.path.endsWith('/drafts/save'));
const discarded = (m: Mounted) => m.sent().some((call) => call.path.endsWith('/drafts/discard'));

onDraftClock();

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

  it('only open a draft read after they were pressed when it already answers that way', async () => {
    const all = await mountReplyUnread();
    const pressing = pressed(all, 'replyAll');
    await all.read(draft({ reply_all: true, cc: [], text: 'Sin Jorge' }));
    await pressing;
    await flush();
    expect([saves(all), prop(all.wrapper.findComponent(EmailFields), 'cc')]).toEqual([[], []]);
    const one = await mountReplyUnread();
    const again = pressed(one, 'reply');
    await one.read(draft({ cc: [ASESORA], text: 'Con la gestoría' }));
    await again;
    await flush();
    expect([saves(one), prop(one.wrapper.findComponent(EmailFields), 'cc')]).toEqual([[], [ASESORA]]);
  });

  it('never throw away a draft read after they were pressed, also when they change its way', async () => {
    const m = await mountReplyUnread({ '/api/email_inbox/drafts/save': [200, draft({ cc: [], text: 'Escrito ayer' })] });
    const pressing = pressed(m, 'reply');
    await m.read(draft({ reply_all: true, cc: [JORGE], text: 'Escrito ayer' }));
    await pressing;
    await flush();
    expect(saves(m)[0].body).toMatchObject({ reply_all: false, cc: [] });
    m.wrapper.unmount();
    await flush();
    expect(discarded(m)).toBe(false);
  });
});
