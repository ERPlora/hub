// BASE-F135 · «Support»: the person's conversation with ERPlora's support, which erplora.com keeps and the Hub asks for
// when they open the screen. It follows what support answers, marks it read only while somebody can see it, and writes
// from the screen the person came from. In the installed app a file is saved, since its webview opens no link.
import { SupportChat, type SupportChatMessage } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserDownloads, insideTheAppSaving, outOfTheAppAfterEach } from '../__tests__/app-download';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { flush, mountBase, tap } from '../__tests__/mount-base';
import SupportPage from './SupportPage.vue';

const ionic = vi.hoisted(() => ({ enter: [] as (() => void)[], leave: [] as (() => void)[] }));
vi.mock('@ionic/vue', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ionic/vue')>()),
  onIonViewWillEnter: (hook: () => void) => void ionic.enter.push(hook),
  onIonViewDidLeave: (hook: () => void) => void ionic.leave.push(hook),
}));

const EMAIL = 'support@example.com';
const NOTHING_READ = { count: 0, last_message_id: null, last_message_at: null };
const refused = (status: number, code: string, message = 'Server words') => Response.json({ error: { code, message } }, { status });

const said = (id: string, author: 'customer' | 'agent', text = id): SupportChatMessage => ({
  id,
  author,
  author_name: author === 'agent' ? 'Sam' : 'Ana',
  text,
  created_at: '2026-12-02T10:00:00Z',
  attachments: [],
});
const MINE = said('m1', 'customer', 'The printer stops');
const ANSWER = said('m2', 'agent', 'Which printer is it?');

type Answer = () => Response | Promise<Response>;

/** The page opened, with erplora.com's side as a test answers it: the conversation, what is written and what is read. */
async function open(
  { messages = [MINE], more = false, ...answers }: { messages?: SupportChatMessage[]; more?: boolean; list?: Answer; send?: Answer; read?: Answer } = {},
  locale: 'en' | 'es' = 'en',
) {
  const kept = { messages, more };
  const conversation: Answer = () => Response.json({ messages: kept.messages, has_more: kept.more });
  const doors: Record<string, Answer> = {
    'GET /api/support/messages': () => (answers.list ?? conversation)(),
    'POST /api/support/messages/send': () => (answers.send ?? (() => Response.json(said('m9', 'customer', 'Sent'))))(),
    'POST /api/support/messages/read': () => (answers.read ?? (() => Response.json(NOTHING_READ)))(),
  };
  const door = ({ url, init }: { url: string; init: RequestInit }) => `${init.method ?? 'GET'} ${url.split('?')[0]}`;
  const m = await mountBase(SupportPage, {
    path: '/support',
    routes: ['/support'],
    locale,
    onApi: (call) => doors[door(call)]?.() ?? refused(404, 'not_found'),
  });
  const stream = await m.live();
  let rev = 0;
  const calls = (name: string) => m.net.api.filter((call) => door(call) === name);
  return {
    ...m,
    kept,
    asked: () => calls('GET /api/support/messages').map((call) => new URL(call.url, 'http://a.localhost').searchParams.get('before')),
    read: () => calls('POST /api/support/messages/read').length,
    sent: () => calls('POST /api/support/messages/send').map((call) => JSON.parse(String(call.init.body)) as unknown),
    /** erplora.com tells the business that support answered: the live count of the person. */
    async told(count: number, last_message_id: string | null) {
      rev += 1;
      await m.result(stream, 'base.support.unread', { count, last_message_id, last_message_at: null }, rev);
      await flush();
    },
    /** The business's settings arrive, with its time zone. */
    async business(timezone: string, version = 1) {
      await m.result(stream, 'base.business.get', { timezone }, version);
      await flush();
    },
    chat: () => m.wrapper.getComponent(SupportChat),
    texts: () => m.wrapper.findAll('[data-testid="support-chat-text"]').map((text) => text.text()),
    press: async (testid: string) => {
      await m.wrapper.get(`[data-testid="${testid}"]`).trigger('click');
      await flush();
    },
  };
}

function seen(state: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  ionic.enter.length = 0;
  ionic.leave.length = 0;
  embedHubHome({ support_email: EMAIL });
});

outOfTheAppAfterEach();
afterEach(() => {
  forgetHubHome();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '');
  document.body.innerHTML = '';
});

describe('the conversation', () => {
  it('is asked for once, from its beginning, and painted by the shared chat, which takes the whole page', async () => {
    const m = await open({ messages: [MINE, ANSWER] }, 'es');

    expect(m.wrapper.getComponent(AppPage).props()).toMatchObject({ title: 'Soporte', contentLayout: 'detail-fill' });
    expect(m.asked()).toEqual([null]);
    expect(m.texts()).toEqual([MINE.text, ANSWER.text]);
    expect(m.chat().props()).toMatchObject({ loading: false, failed: false, hasMore: false, supportEmail: EMAIL });
  });

  it('says the day and the hour of each message on the business\'s clock, wherever the device is', async () => {
    const late = { ...MINE, created_at: '2026-11-30T23:30:00Z' };
    const m = await open({ messages: [late] }, 'es');
    const said = () => [m.wrapper.get('[data-testid="support-chat-day"]').text(), m.wrapper.get('time').text()];

    await m.business('America/Los_Angeles');
    expect(said()).toEqual(['30 de noviembre de 2026', '15:30']);
    await m.business('Europe/Madrid', 2);
    expect(said()).toEqual(['1 de diciembre de 2026', '0:30']);
  });

  it('says it is loading until it arrives, and then that there is nothing yet', async () => {
    let arrive!: (response: Response) => void;
    const m = await open({ list: () => new Promise<Response>((resolve) => (arrive = resolve)) });
    expect(m.wrapper.find('[data-testid="support-chat-loading"]').exists()).toBe(true);

    arrive(Response.json({ messages: [], has_more: false }));
    await flush();

    expect(m.wrapper.find('[data-testid="support-chat-empty"]').exists()).toBe(true);
    expect(m.read()).toBe(0);
  });

  it('that does not open says so, with the address to write to, and «Retry» opens it as if it had', async () => {
    let down = true;
    const m = await open({
      list: () => (down ? refused(503, 'base.support_unavailable') : Response.json({ messages: [MINE, ANSWER], has_more: false })),
    });
    expect(m.wrapper.get('[data-testid="support-chat-failed"]').text()).toContain(EMAIL);

    down = false;
    await m.press('support-chat-retry');

    expect(m.wrapper.find('[data-testid="support-chat-failed"]').exists()).toBe(false);
    expect(m.texts()).toEqual([MINE.text, ANSWER.text]);
    expect(m.read()).toBe(1);
  });

  it('gives its earlier messages before the first one, and they stay when support answers', async () => {
    const m = await open({ messages: [MINE, ANSWER], more: true });

    m.kept.messages = [said('m0', 'customer', 'Hello')];
    m.kept.more = false;
    await m.press('support-chat-earlier');

    expect(m.asked()).toEqual([null, MINE.id]);
    expect(m.texts()).toEqual(['Hello', MINE.text, ANSWER.text]);
    expect(m.chat().props('hasMore')).toBe(false);

    m.kept.messages = [MINE, ANSWER, said('m3', 'agent', 'Try this')];
    m.kept.more = true;
    await m.told(1, 'm3');

    expect(m.texts()).toEqual(['Hello', MINE.text, ANSWER.text, 'Try this']);
    expect(m.chat().props('hasMore')).toBe(false);
  });

  it('whose earlier messages did not come asks for those again with «Retry»', async () => {
    let down = false;
    const m = await open({
      list: () => (down ? refused(503, 'base.support_unavailable') : Response.json({ messages: [MINE], has_more: true })),
    });
    down = true;
    await m.press('support-chat-earlier');
    expect(m.texts()).toEqual([MINE.text]);

    await m.press('support-chat-retry');

    expect(m.asked()).toEqual([null, MINE.id, MINE.id]);
  });

  it('is not for a session without an erplora.com account: the Hub’s sentence, and nothing to write in', async () => {
    const sentence = 'Entra con tu cuenta de erplora.com para hablar con soporte.';
    const m = await open({ list: () => refused(403, 'base.support_needs_account', sentence) }, 'es');

    expect(m.wrapper.get('[data-testid="support-needs-account"]').text()).toBe(sentence);
    expect(m.wrapper.findComponent(SupportChat).exists()).toBe(false);
  });
});

describe('what support answers', () => {
  it('is read once it is on screen; what only the person wrote is not', async () => {
    expect((await open({ messages: [MINE, ANSWER] })).read()).toBe(1);
    expect((await open({ messages: [MINE] })).read()).toBe(0);
  });

  it('comes without reloading, and is read', async () => {
    const m = await open();
    await m.told(0, null);
    expect([m.asked().length, m.read()]).toEqual([1, 0]);

    m.kept.messages = [MINE, ANSWER];
    await m.told(1, ANSWER.id);

    expect(m.texts()).toEqual([MINE.text, ANSWER.text]);
    expect([m.asked().length, m.read()]).toEqual([2, 1]);
    await m.told(0, ANSWER.id);
    expect([m.asked().length, m.read()]).toEqual([2, 1]);
  });

  it('already on screen when the business is told is read without asking for the conversation again', async () => {
    const m = await open({ messages: [MINE, ANSWER] });
    expect([m.asked().length, m.read()]).toEqual([1, 1]);

    await m.told(1, ANSWER.id);

    expect([m.asked().length, m.read()]).toEqual([1, 2]);
  });

  it('that could not be brought to the screen is not read, though others were', async () => {
    let down = false;
    const m = await open({
      list: () => (down ? refused(503, 'base.support_unavailable') : Response.json({ messages: [MINE, ANSWER], has_more: false })),
    });
    down = true;
    await m.told(1, 'm3');
    seen('visible');
    await flush();

    expect([m.asked().length, m.read()]).toEqual([2, 1]);
  });

  it('in a tab nobody sees waits to be read until it is seen', async () => {
    seen('hidden');
    const m = await open({ messages: [MINE, ANSWER] });
    expect(m.texts()).toEqual([MINE.text, ANSWER.text]);
    expect(m.read()).toBe(0);

    seen('visible');
    await flush();

    expect(m.read()).toBe(1);
  });

  it('that could not be marked read is marked the next time it is looked at', async () => {
    let down = true;
    const m = await open({
      messages: [ANSWER],
      read: () => (down ? refused(503, 'base.support_unavailable') : Response.json(NOTHING_READ)),
    });
    down = false;
    seen('visible');
    await flush();
    seen('visible');
    await flush();

    expect(m.read()).toBe(2);
  });

  it('that comes while the screen is kept under another is not read until the person comes back to it', async () => {
    const m = await open();
    for (const hook of ionic.leave) hook();

    m.kept.messages = [MINE, ANSWER];
    await m.told(1, ANSWER.id);
    expect(m.read()).toBe(0);

    for (const hook of ionic.enter) hook();
    await flush();

    expect(m.texts()).toEqual([MINE.text, ANSWER.text]);
    expect(m.read()).toBe(1);
  });

  it('is asked for again when the person comes back to the screen, which was kept under another', async () => {
    const m = await open();
    for (const hook of ionic.enter) hook();
    await flush();
    expect(m.asked()).toHaveLength(1);

    for (const hook of ionic.leave) hook();
    m.kept.messages = [MINE, ANSWER];
    for (const hook of ionic.enter) hook();
    await flush();

    expect(m.asked()).toHaveLength(2);
    expect(m.texts()).toEqual([MINE.text, ANSWER.text]);
  });
});

describe('writing', () => {
  const DRAFT = { text: 'Look', attachments: [{ name: 'ticket.png', content_type: 'image/png', data: 'cG5n' }] };

  it('sends the words and the files with the screen the person came from, and shows the message kept', async () => {
    window.history.replaceState({ back: '/sale/pos?table=4' }, '');
    const m = await open();

    await m.chat().props('send')(DRAFT);
    await flush();

    expect(m.sent()).toEqual([{ ...DRAFT, page: '/sale/pos?table=4' }]);
    expect(m.texts()).toEqual([MINE.text, 'Sent']);
    expect(m.asked()).toHaveLength(1);
  });

  it('from a direct address, it names no screen', async () => {
    const m = await open();
    await m.chat().props('send')(DRAFT);
    expect(m.sent()).toEqual([{ ...DRAFT, page: null }]);
  });

  it('while the conversation is still on its way, the message is not lost when it arrives', async () => {
    const waiting: ((response: Response) => void)[] = [];
    const m = await open({ list: () => new Promise<Response>((resolve) => waiting.push(resolve)) });

    await m.chat().props('send')(DRAFT);
    const [askedBefore, askedAfter] = waiting;
    askedAfter?.(Response.json({ messages: [MINE, said('m9', 'customer', 'Sent')], has_more: false }));
    askedBefore(Response.json({ messages: [MINE], has_more: false }));
    await flush();

    expect(m.texts()).toEqual([MINE.text, 'Sent']);
  });

  it('a message that a refresh brings before its own answer shows once', async () => {
    let keep!: (response: Response) => void;
    const m = await open({ send: () => new Promise<Response>((resolve) => (keep = resolve)) });
    const sent = said('m9', 'customer', 'Sent');

    const sending = m.chat().props('send')(DRAFT);
    m.kept.messages = [MINE, sent, ANSWER];
    await m.told(1, ANSWER.id);
    keep(Response.json(sent));
    await sending;
    await flush();

    expect(m.texts()).toEqual([MINE.text, 'Sent', ANSWER.text]);
  });

  it('a refusal goes back to the chat, which says it and keeps what was written', async () => {
    const m = await open({ send: () => refused(429, 'base.too_many_attempts') });
    await expect(m.chat().props('send')(DRAFT)).rejects.toMatchObject({ code: 'base.too_many_attempts' });
    expect(m.texts()).toEqual([MINE.text]);
  });
});

describe('its files', () => {
  const file = (name: string, content_type: string) => ({ id: 'f1', name, content_type, size: 3 });
  const withFile = (attachment: ReturnType<typeof file>) => ({ messages: [{ ...MINE, attachments: [attachment] }] });

  it('are at the Hub’s own address, which a browser opens or downloads by itself', async () => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    const m = await open(withFile(file('notes.pdf', 'application/pdf')));

    const link = m.wrapper.get('[data-testid="support-chat-file"]');
    expect(link.attributes('href')).toBe('/api/support/attachments?id=f1');
    expect(tap(link.element).defaultPrevented).toBe(false);
    expect(fetched).not.toHaveBeenCalled();
  });

  it.each([
    ['a photo', 'support-chat-image', file('ticket.png', 'image/png'), 'image/png'],
    ['any other file, which the Hub gives only to be downloaded', 'support-chat-file', file('notes.pdf', 'application/pdf'), 'application/octet-stream'],
  ])('in the installed app, %s is saved in the device', async (_what, testid, attachment, served) => {
    browserDownloads();
    const invoke = insideTheAppSaving({ path: `Download/${attachment.name}` });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('png', { headers: { 'Content-Type': served, 'Content-Disposition': `attachment; filename="${attachment.name}"` } })),
    );
    const m = await open(withFile(attachment));

    expect(tap(m.wrapper.get(`[data-testid="${testid}"]`).element).defaultPrevented).toBe(true);
    await flush();

    expect(invoke).toHaveBeenCalledWith('save_download', { name: attachment.name, dataBase64: btoa('png') });
  });

  it('in the installed app, one that does not arrive says so by its name', async () => {
    insideTheAppSaving({ path: 'unused' });
    vi.stubGlobal('fetch', vi.fn(async () => refused(404, 'base.support_file_missing', 'That file is no longer in the conversation.')));
    const m = await open(withFile(file('notes.pdf', 'application/pdf')));

    tap(m.wrapper.get('[data-testid="support-chat-file"]').element);
    await flush();

    expect(toastError).toHaveBeenCalledWith('Could not download “notes.pdf”: That file is no longer in the conversation.');
  });
});
