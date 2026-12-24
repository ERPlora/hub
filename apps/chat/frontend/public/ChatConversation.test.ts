// ChatConversation (CHAT-F06, F07, F11, F12, F13, F18, F22): the open chat page's own part, in the website's Bootstrap
// with the business's words. A first visit is the empty conversation with the email above the box, sent with the first
// message, and who uses it under the box; then, under the conversation, whether the answers go by email. The key stays in
// the browser by the business, an email's link brings it in the page's address (with `?emails=off` when the link is the
// one to stop the emails, which only asks), and one that opens nothing goes back to the start, saying so. An email that
// already has its conversation shows nothing of it, and says where its link went. A conversation the business blocked
// lets nobody write in it, and says why above the box. With reCAPTCHA on, Google's words stand under the box in place of
// its badge.
import { type ApiClient, ApiError, resetRecaptcha } from '@erplora/ui/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { memoryStorage } from '../../../../base/frontend/__tests__/mount-base';
import {
  chatMessage as message,
  confirmStopping,
  fakeDoor as door,
  mountPage,
  PDF,
  PHOTO,
  settle,
  startAsCarmen as startAs,
  writeMessage as write,
} from '../__tests__/mount-page';
import { REREAD_MS } from '../composables/useConversation';
import { type ConversationLink, NO_LINK } from '../composables/useConversationKey';
import { Chime, type SupportChatMessage } from '../lib/ui-parts';
import ChatConversation from './ChatConversation.vue';

const KEY = 'k'.repeat(43);
const PRIVACY = 'https://erplora.com/legal/privacy/';
const STORED = 'chat.key.salon-aurora';
/** An email's link, `/chat/<key>`, and the one to stop the emails, with `?emails=off`. */
const LINK: ConversationLink = { key: KEY, stopEmails: false };
const STOP: ConversationLink = { key: KEY, stopEmails: true };
const NOT_FOUND = new ApiError(404, 'chat.conversation_not_found', 'This link no longer opens any conversation. You can start another.');
const READ = (emails: boolean, messages: SupportChatMessage[] = [], blocked = false) => ({ messages, has_more: false, emails, blocked });
const CANNOT_WRITE = 'You cannot write in this chat.';

async function open(api: ApiClient, locale = 'en', link: ConversationLink = NO_LINK, recaptchaSiteKey = '') {
  const m = await mountPage(ChatConversation, {
    props: { api, slug: 'salon-aurora', link, businessName: 'Salón Aurora', privacyPolicyUrl: PRIVACY, recaptchaSiteKey },
    locale,
  });
  const texts = () => m.wrapper.findAll('[data-testid="support-chat-message"]').map((el) => el.text());
  const field = () => m.find('chat-start-email');
  const email = () => (field().exists() ? (field().element as HTMLInputElement).value : null);
  const emailError = () => {
    const described = field().attributes('aria-describedby');
    return described ? m.wrapper.find(`#${described}`).text() : '';
  };
  const box = () => (m.find('support-chat-input').find('textarea').element as HTMLTextAreaElement).value;
  const canSend = () => m.find('support-chat-send').attributes('disabled') === undefined;
  const asking = () => m.find('chat-emails-ask').exists();
  const follows = (first: string, then: string) =>
    !!(m.find(first).element.compareDocumentPosition(m.find(then).element) & Node.DOCUMENT_POSITION_FOLLOWING);
  return { ...m, texts, email, emailError, box, canSend, asking, follows };
}

/** The page's audio as Safari on the iPhone gives it: it starts only when it is asked to inside a touch, an earlier
 *  touch does not count, and each note it plays is counted. */
function safariAudio(): { touch: () => void; notes: () => number } {
  let touching = false;
  let notes = 0;
  class SafariContext {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    resume(): Promise<void> {
      if (touching) this.state = 'running';
      return this.state === 'running' ? Promise.resolve() : new Promise(() => undefined);
    }
    createGain() {
      return { gain: { setValueAtTime: () => undefined, linearRampToValueAtTime: () => undefined }, connect: () => undefined };
    }
    createOscillator() {
      notes += 1;
      const node = () => undefined;
      return { type: '', frequency: { setValueAtTime: node }, connect: node, start: node, stop: node };
    }
  }
  vi.stubGlobal('AudioContext', SafariContext);
  const touch = () => {
    touching = true;
    try {
      document.dispatchEvent(new Event('pointerup'));
    } finally {
      touching = false;
    }
  };
  return { touch, notes: () => notes };
}

const opsOf = (calls: { op: string }[]) => calls.map(({ op }) => op);
const said = (text: string) => text.replace(/\s+/g, ' ').trim();

beforeEach(() => {
  resetRecaptcha();
  vi.stubGlobal('localStorage', memoryStorage());
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:hub/photo');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ChatConversation: a first visit', () => {
  it('is the empty conversation, with the email above the box and who uses it under the box', async () => {
    const { api, calls } = door({});
    const s = await open(api);
    expect(s.find('support-chat-empty').text()).toBe('How can we help you?');
    expect(s.follows('chat-start-email', 'support-chat-input')).toBe(true);
    expect(s.follows('support-chat-input', 'chat-privacy')).toBe(true);
    expect(s.find('chat-emails').exists()).toBe(false);
    expect(calls).toEqual([]);
  });

  it('says under the box who uses the details, ending in the privacy policy, which opens apart', async () => {
    const s = await open(door({}).api);
    const link = s.find('chat-privacy').find('a');
    expect([link.attributes('href'), link.attributes('target'), link.attributes('rel'), link.text()]).toEqual([
      PRIVACY,
      '_blank',
      'noopener noreferrer',
      'privacy policy',
    ]);
    expect(said(s.find('chat-privacy').text())).toBe(
      'Your details will be used by Salón Aurora to answer you, and ERPlora will process them on behalf of Salón Aurora. ' +
        'Read the privacy policy.',
    );
  });

  it('says it in Spanish', async () => {
    const s = await open(door({}).api, 'es');
    expect(said(s.find('chat-privacy').text())).toBe(
      'Tus datos los usará Salón Aurora para contestarte, y ERPlora los tratará por encargo de Salón Aurora. Lee la ' +
        'política de privacidad.',
    );
  });

  it('sends the email with the first message and keeps the key it gets, saying nothing of the emails it cannot change', async () => {
    const { api, calls } = door({ 'chat.public.send': { key: KEY, message: message('m1', { text: 'Hola' }) } });
    const s = await open(api);
    await s.type('chat-start-email', ' carmen@example.com ');
    await write(s, 'Hola');
    expect(calls[0].op).toBe('chat.public.send');
    expect(calls[0].input).toMatchObject({ key: '', email: 'carmen@example.com', website: '', text: 'Hola' });
    expect(localStorage.getItem(STORED)).toBe(KEY);
    expect(s.texts()).toEqual([expect.stringContaining('Hola')]);
    expect(s.find('support-chat').attributes('aria-label')).toBe('Chat with Salón Aurora');
    expect([s.email(), s.find('chat-privacy').exists()]).toEqual([null, false]);
    expect(s.find('chat-emails').exists()).toBe(false);
  });

  it('with an email that already has its conversation, shows nothing of it and says where its link went', async () => {
    const { api, calls } = door({ 'chat.public.send': { key: '', message: null } });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    expect(said(s.find('chat-start-emailed').text())).toBe(
      'Message sent. We have emailed carmen@example.com the link to continue this conversation.',
    );
    expect([s.texts(), s.box(), localStorage.getItem(STORED)]).toEqual([[], '', null]);
    expect(s.email()).toBe('carmen@example.com');
    expect(s.find('support-chat-send-failed').exists()).toBe(false);
    expect(opsOf(calls)).toEqual(['chat.public.send']);
  });

  it('says under the field what the email lacks, keeping what was written, and sends nothing', async () => {
    const { api, calls } = door({});
    const s = await open(api);
    await write(s, 'Hola');
    expect(s.emailError()).toBe('Enter your email.');
    await s.type('chat-start-email', 'carmen@');
    expect(s.emailError()).toBe('');
    await s.press('support-chat-send');
    expect([s.emailError(), s.email(), s.box()]).toEqual(['Enter a valid email address.', 'carmen@', 'Hola']);
    expect(s.find('support-chat-send-failed').exists()).toBe(false);
    expect(calls).toEqual([]);
  });

  it('says under the field why the server refused the email, keeping the message, and nothing above the box', async () => {
    const refused = new ApiError(422, 'invalid_payload', 'Check the highlighted details.', { email: 'Enter a valid email address.' });
    const { api } = door({ 'chat.public.send': refused });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    expect([s.email(), s.emailError(), s.box()]).toEqual(['carmen@example.com', 'Enter a valid email address.', 'Hola']);
    expect(s.find('support-chat-send-failed').exists()).toBe(false);
    expect(localStorage.getItem(STORED)).toBeNull();
  });

  it('says an email only the server finds wrong as it says any other wrong email, keeping what was written', async () => {
    const refused = new ApiError(422, 'invalid_payload', 'Check the highlighted details.', { email: 'Enter a valid email.' });
    const { api } = door({ 'chat.public.send': refused });
    const s = await open(api);
    await s.type('chat-start-email', 'carmen@gmail');
    await write(s, 'Hola');
    expect([s.email(), s.emailError(), s.box()]).toEqual(['carmen@gmail', 'Enter a valid email address.', 'Hola']);
  });

  it('sends the hidden field as a robot filled it', async () => {
    const { api, calls } = door({ 'chat.public.send': { key: KEY, message: message('m1') } });
    const s = await open(api);
    await s.type('chat-start-trap-input', 'http://spam.example');
    await startAs(s);
    await write(s, 'Hola');
    expect(calls[0].input).toMatchObject({ email: 'carmen@example.com', website: 'http://spam.example' });
  });
});

describe('ChatConversation: coming back', () => {
  it('opens the conversation this browser keeps, with who answered and whether the answers go by email', async () => {
    localStorage.setItem(STORED, KEY);
    const { api, calls } = door({
      'chat.public.messages': READ(false, [message('m1'), message('m2', { author: 'agent', author_name: 'Marta' })]),
    });
    const s = await open(api);
    expect(calls[0]).toEqual({ op: 'chat.public.messages', input: { key: KEY } });
    expect([s.email(), s.find('chat-privacy').exists()]).toEqual([null, false]);
    expect(s.find('support-chat-author').text()).toBe('Marta');
    expect(s.texts()).toHaveLength(2);
    expect(s.find('chat-emails').text()).toContain('You get no emails from this conversation.');
  });

  it('rings the chime for an answer that comes while it is open, not for those it opened with', async () => {
    localStorage.setItem(STORED, KEY);
    const marta = { author: 'agent' as const, author_name: 'Marta' };
    const first = [message('m1'), message('m2', { ...marta, created_at: '2030-03-05T10:00:00Z' })];
    const answer = message('m3', { ...marta, created_at: '2030-03-05T10:05:00Z' });
    const { api } = door({ 'chat.public.messages': [READ(true, first), READ(true, [...first, answer])] });
    const play = vi.spyOn(Chime.prototype, 'play').mockImplementation(() => undefined);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const s = await open(api);
    expect(play).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    await settle();
    expect(s.texts()).toHaveLength(3);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('on the iPhone, a touch on the page before the answer lets the answer ring when it comes', async () => {
    localStorage.setItem(STORED, KEY);
    const marta = { author: 'agent' as const, author_name: 'Marta' };
    const first = [message('m1')];
    const answer = message('m2', { ...marta, created_at: '2030-03-05T10:05:00Z' });
    const { api } = door({ 'chat.public.messages': [READ(true, first), READ(true, [...first, answer])] });
    const audio = safariAudio();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await open(api);

    audio.touch();
    await vi.advanceTimersByTimeAsync(REREAD_MS);
    await settle();

    expect(audio.notes()).toBe(2);
  });

  it('opens a personal link’s conversation having confirmed its email, and keeps its key', async () => {
    const { api, calls } = door({ 'chat.public.confirm': {}, 'chat.public.messages': READ(true, [message('m1')]) });
    const s = await open(api, 'en', LINK);
    expect(calls.slice(0, 2)).toEqual([
      { op: 'chat.public.confirm', input: { key: KEY } },
      { op: 'chat.public.messages', input: { key: KEY } },
    ]);
    expect(localStorage.getItem(STORED)).toBe(KEY);
    expect(s.asking()).toBe(false);
  });

  it('sends a kept key that opens nothing any more back to the start, saying above the email that the link is in it', async () => {
    localStorage.setItem(STORED, KEY);
    const { api } = door({ 'chat.public.messages': NOT_FOUND });
    const s = await open(api, 'es');
    expect(s.find('chat-start-lost').text()).toBe('El enlace para seguir esta conversación está en tu correo.');
    expect(s.follows('chat-start-lost', 'chat-start-email')).toBe(true);
    expect(localStorage.getItem(STORED)).toBeNull();
  });

  it('a personal link that opens nothing says so and leaves the conversation this browser kept', async () => {
    localStorage.setItem(STORED, 'older');
    const { api } = door({ 'chat.public.confirm': NOT_FOUND });
    const s = await open(api, 'en', LINK);
    expect(s.find('chat-start-lost').text()).toContain(NOT_FOUND.message);
    expect(localStorage.getItem(STORED)).toBe('older');
  });

  it('shows a photo in its place once it came from the business’s file store', async () => {
    localStorage.setItem(STORED, KEY);
    const { api, calls } = door({
      'chat.public.messages': READ(true, [message('m1', { attachments: [PHOTO] })]),
      'chat.public.attachment': { filename: 'color.jpg', content_type: 'image/jpeg', content_base64: 'AAEC' },
    });
    const s = await open(api);
    expect(calls[1]).toEqual({ op: 'chat.public.attachment', input: { key: KEY, attachment_id: 'a1' } });
    expect(s.find('support-chat-image').find('img').attributes('src')).toBe('blob:hub/photo');
  });

  it('says above the box why a message did not leave, keeping what was written', async () => {
    localStorage.setItem(STORED, KEY);
    const tooMany = new ApiError(429, 'chat.too_many_messages', 'You have sent many messages in a row. Wait a few minutes and try again.');
    const { api } = door({ 'chat.public.messages': READ(true), 'chat.public.send': tooMany });
    const s = await open(api);
    await write(s, '¿Me contestáis?');
    expect(s.find('support-chat-send-failed').text()).toContain(tooMany.message);
    expect(s.box()).toBe('¿Me contestáis?');
  });

  it('tells the page when a message finds the chat closed', async () => {
    localStorage.setItem(STORED, KEY);
    const closed = new ApiError(409, 'chat.closed', 'This chat is not available.');
    const { api } = door({ 'chat.public.messages': READ(true), 'chat.public.send': closed });
    const s = await open(api);
    await write(s, 'Hola');
    expect(s.wrapper.emitted('closed')).toHaveLength(1);
  });
});

describe('ChatConversation: the emails', () => {
  it('asks before stopping them when opened from the link to stop them, and «Cancel» stops nothing', async () => {
    const { api, calls } = door({ 'chat.public.messages': READ(true, [message('m1')]) });
    const s = await open(api, 'en', STOP);
    expect([s.asking(), localStorage.getItem(STORED)]).toEqual([true, KEY]);
    await s.press('chat-emails-ask-cancel');
    expect(s.asking()).toBe(false);
    expect(opsOf(calls)).not.toContain('chat.public.set_emails');
    expect(s.find('chat-emails').text()).toBe('We send each answer to your email.');
  });

  it('stops them once the customer confirms, and «Get them again» asks for them again', async () => {
    const { api, calls } = door({
      'chat.public.messages': READ(true, [message('m1')]),
      'chat.public.set_emails': [{ emails: false }, { emails: true }],
    });
    const s = await open(api, 'en', STOP);
    await confirmStopping(s, calls, KEY);
    await s.press('chat-emails-resume');
    expect(calls.at(-1)).toEqual({ op: 'chat.public.set_emails', input: { key: KEY, emails: true } });
    expect(s.find('chat-emails').text()).toBe('We send each answer to your email.');
  });

  it('a link to stop them that opens nothing asks nothing, and says so', async () => {
    const { api } = door({ 'chat.public.messages': NOT_FOUND });
    const s = await open(api, 'en', STOP);
    expect(s.asking()).toBe(false);
    expect(s.find('chat-start-lost').text()).toContain(NOT_FOUND.message);
  });
});

describe('ChatConversation: blocked by the business', () => {
  it('lets nobody write in a blocked conversation and says why above the box, keeping what was written', async () => {
    localStorage.setItem(STORED, KEY);
    const { api, calls } = door({ 'chat.public.messages': READ(true, [message('m1')], true) });
    const s = await open(api);
    expect(s.find('chat-blocked').text()).toBe(CANNOT_WRITE);
    expect(s.follows('chat-blocked', 'support-chat-input')).toBe(true);
    await write(s, '¿Seguís ahí?');
    expect(s.canSend()).toBe(false);
    expect(opsOf(calls)).not.toContain('chat.public.send');
    expect(s.box()).toBe('¿Seguís ahí?');
  });

  it('a message the server refuses because it was blocked meanwhile is held, and the box says why', async () => {
    localStorage.setItem(STORED, KEY);
    const blocked = new ApiError(403, 'chat.blocked', CANNOT_WRITE);
    const { api } = door({ 'chat.public.messages': READ(true, [message('m1')]), 'chat.public.send': blocked });
    const s = await open(api);
    expect(s.find('chat-blocked').exists()).toBe(false);
    await write(s, '¿Seguís ahí?');
    expect(s.find('chat-blocked').text()).toBe(CANNOT_WRITE);
    expect(s.find('support-chat-send-failed').exists()).toBe(false);
    expect(s.box()).toBe('¿Seguís ahí?');
  });

  it('starting with a blocked email says the server’s words under the email, keeping the message', async () => {
    const blocked = new ApiError(403, 'chat.blocked', CANNOT_WRITE, { email: CANNOT_WRITE });
    const { api } = door({ 'chat.public.send': blocked });
    const s = await open(api);
    await startAs(s);
    await write(s, 'Hola');
    expect([s.emailError(), s.box()]).toEqual([CANNOT_WRITE, 'Hola']);
    expect(s.find('support-chat-send-failed').exists()).toBe(false);
    // Another email may still start a conversation.
    expect(s.canSend()).toBe(true);
  });

  it('lets them write again once a read says the business unblocked it', async () => {
    // Only the page's reading again every 10 s runs on a clock the test moves.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    localStorage.setItem(STORED, KEY);
    const { api } = door({ 'chat.public.messages': [READ(true, [], true), READ(true, [], false)] });
    const s = await open(api);
    expect(s.find('chat-blocked').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    await settle();
    expect(s.find('chat-blocked').exists()).toBe(false);
    await s.type('support-chat-input', 'Hola');
    expect(s.canSend()).toBe(true);
  });

  it('says why in Spanish', async () => {
    localStorage.setItem(STORED, KEY);
    const { api } = door({ 'chat.public.messages': READ(true, [], true) });
    const s = await open(api, 'es');
    expect(s.find('chat-blocked').text()).toBe('No puedes escribir en este chat.');
  });
});

describe('ChatConversation: reCAPTCHA and files', () => {
  const GOOGLE = 'https://www.google.com/recaptcha/enterprise.js?render=site-key';
  const loaded = () => [...document.head.querySelectorAll('script')].map((script) => script.getAttribute('src'));

  afterEach(() => {
    for (const script of document.head.querySelectorAll('script')) script.remove();
  });

  it('with reCAPTCHA on, loads Google’s script and says Google’s words under the box instead of its badge', async () => {
    const s = await open(door({}).api, 'en', NO_LINK, 'site-key');
    expect(loaded()).toContain(GOOGLE);
    expect(said(s.text('chat-recaptcha'))).toBe(
      'This site is protected by reCAPTCHA and the Google Privacy Policy and Terms of Service apply.',
    );
    expect(s.find('chat-recaptcha').findAll('a').map((link) => [link.attributes('href'), link.attributes('target')])).toEqual([
      ['https://policies.google.com/privacy', '_blank'],
      ['https://policies.google.com/terms', '_blank'],
    ]);
    expect(s.follows('support-chat-input', 'chat-recaptcha')).toBe(true);
  });

  it('says Google’s words in Spanish', async () => {
    const s = await open(door({}).api, 'es', NO_LINK, 'site-key');
    expect(said(s.text('chat-recaptcha'))).toBe(
      'Este sitio está protegido por reCAPTCHA y se aplican la Política de privacidad y las Condiciones del servicio de Google.',
    );
  });

  it('loads nothing of Google and says nothing of it while reCAPTCHA is off', async () => {
    const s = await open(door({}).api);
    expect(loaded()).not.toContain(GOOGLE);
    expect(s.find('chat-recaptcha').exists()).toBe(false);
  });

  it('says above the box why a file could not be opened', async () => {
    localStorage.setItem(STORED, KEY);
    const gone = new ApiError(404, 'chat.attachment_not_found', 'This file is no longer available.');
    const { api } = door({ 'chat.public.messages': READ(true, [message('m1', { attachments: [PDF] })]), 'chat.public.attachment': gone });
    const s = await open(api);
    await s.find('support-chat-file').trigger('click');
    await settle();
    expect(s.text('chat-file-failed')).toBe('This file is no longer available.');
    expect(s.find('chat-file-failed').attributes('role')).toBe('alert');
  });
});
