// A public page's way to base's public door (`base/public_door.py`): each operation the page names posted to
// `/p/<slug>/api/<operation>` with its input as the JSON body (never the query string: a personal link's token travels
// in it), the page's CSRF token sent back, and the business's slug and money read from the page's own HTML.
import { ApiError, RECAPTCHA_SCRIPT_ORIGINS } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';

import { DOOR_CONFIG as CONFIG, doorDeps as deps, doorDocument as doc, jsonAnswer as json } from '../__tests__/public-door-deps';
import { LOOK } from '../__tests__/public-look';
import { doorRoutes, doorScriptOrigins, doorSlug, openPublicDoor } from './public-door';

const OPERATIONS = ['invoice.public.ticket', 'invoice.public.substitute'] as const;
const PAGE = { slug: 'salon-lucia', operations: OPERATIONS };

describe('the public door of a page without a session', () => {
  it('posts each operation the page names to its address under the business’s slug, and nothing else', () => {
    const routes = doorRoutes('salon-lucia', OPERATIONS);
    expect(routes).toEqual({
      'invoice.public.ticket': { method: 'post', path: '/p/salon-lucia/api/invoice.public.ticket' },
      'invoice.public.substitute': { method: 'post', path: '/p/salon-lucia/api/invoice.public.substitute' },
    });
  });

  it('sends the input as the JSON body with the page’s CSRF token, and reads the answer', async () => {
    const ticket = { ticket: { number: 'T-1' }, invoice: null, record: null };
    const d = deps(json(200, ticket));
    const door = openPublicDoor(CONFIG, PAGE, d);
    const answer = await door.api.call('invoice.public.ticket', { code: '20261119-0001-K7Q2M9XD3FPA' });
    expect(answer).toEqual(ticket);
    const [url, init] = d.fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/p/salon-lucia/api/invoice.public.ticket');
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({ code: '20261119-0001-K7Q2M9XD3FPA' });
    expect(init.headers).toMatchObject({ 'X-CSRFToken': 'tok', 'Content-Type': 'application/json' });
  });

  it('a refusal is the API’s error, with its code and message', async () => {
    const message = 'This code opens no receipt.';
    const d = deps(json(404, { error: { code: 'invoice.code_not_found', message } }));
    const door = openPublicDoor(CONFIG, PAGE, d);
    const refused = await door.api.call('invoice.public.ticket', { code: 'x' }).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(ApiError);
    expect(refused).toMatchObject({ status: 404, code: 'invoice.code_not_found', message });
  });

  it('the amounts are in the business’s money the page’s HTML carries', () => {
    const block = JSON.stringify({ currency: 'PLN', currency_decimals: 2 });
    const door = openPublicDoor(CONFIG, PAGE, deps(json(200, {}), doc(block)));
    expect(door.money.value).toEqual({ currency: 'PLN', decimals: 2 });
  });

  it('without that block the money is unknown, never euros by default', () => {
    expect(openPublicDoor(CONFIG, PAGE, deps(json(200, {}))).money.value).toBeUndefined();
  });

  it('the hours are on the business’s clock the page’s HTML carries; without the block, the clock is unknown', () => {
    const block = JSON.stringify({ currency: 'EUR', currency_decimals: 2, timezone: 'Atlantic/Canary' });
    expect(openPublicDoor(CONFIG, PAGE, deps(json(200, {}), doc(block))).timeZone).toBe('Atlantic/Canary');
    expect(openPublicDoor(CONFIG, PAGE, deps(json(200, {}))).timeZone).toBeUndefined();
  });

  it('names the business whose page it is, for a page whose address does not (the chat’s `/chat`)', () => {
    expect(doorSlug(doc(JSON.stringify({ slug: 'salon-lucia', currency: 'EUR', currency_decimals: 2 })))).toBe('salon-lucia');
    expect(doorSlug(doc())).toBe('');
  });

  it('the page wears the look of the business’s published website its HTML carries', () => {
    const block = JSON.stringify({ currency: 'EUR', currency_decimals: 2, look: LOOK });
    expect(openPublicDoor(CONFIG, PAGE, deps(json(200, {}), doc(block))).look).toEqual(LOOK);
  });

  it('without a published website, or without the block, the page wears no look', () => {
    const block = JSON.stringify({ currency: 'EUR', currency_decimals: 2 });
    expect(openPublicDoor(CONFIG, PAGE, deps(json(200, {}), doc(block))).look).toBeNull();
    expect(openPublicDoor(CONFIG, PAGE, deps(json(200, {}))).look).toBeNull();
  });
});

describe('reCAPTCHA on the sends of a public page', () => {
  const SENDS = ['chat.public.messages', 'chat.public.send'] as const;
  const CHAT = { slug: 'salon-lucia', operations: SENDS };
  const ON = JSON.stringify({
    currency: 'EUR',
    currency_decimals: 2,
    recaptcha: { site_key: 'site-key', actions: { 'chat.public.send': 'chat_public_send' } },
  });
  const MESSAGE = { email: 'carmen@example.com', text: 'Hola', attachments: [], client_key: 'c1' };
  const body = (d: ReturnType<typeof deps>, call = 0) => JSON.parse(String((d.fetchImpl.mock.calls[call] as [string, RequestInit])[1].body));

  it('a send carries Google’s token of its action; a read asks for none', async () => {
    const token = vi.fn(async () => 'tok');
    const d = { ...deps(json(200, {}), doc(ON)), recaptchaToken: token };
    const door = openPublicDoor(CONFIG, CHAT, d);
    await door.api.call('chat.public.send', MESSAGE);
    await door.api.call('chat.public.messages', { key: 'k' });
    expect(token.mock.calls).toEqual([['site-key', 'chat_public_send']]);
    expect(body(d, 0)).toEqual({ ...MESSAGE, recaptcha_token: 'tok' });
    expect(body(d, 1)).toEqual({ key: 'k' });
    expect(door.recaptchaSiteKey).toBe('site-key');
  });

  it('each send asks Google for a token of its own: a token is good for one check', async () => {
    let made = 0;
    const d = { ...deps(json(200, {}), doc(ON)), recaptchaToken: vi.fn(async () => `tok-${++made}`) };
    const door = openPublicDoor(CONFIG, CHAT, d);
    await door.api.call('chat.public.send', MESSAGE);
    await door.api.call('chat.public.send', MESSAGE);
    expect([body(d, 0).recaptcha_token, body(d, 1).recaptcha_token]).toEqual(['tok-1', 'tok-2']);
  });

  it('a token Google does not give sends the input without one: the server decides', async () => {
    const d = { ...deps(json(200, {}), doc(ON)), recaptchaToken: vi.fn(async () => undefined) };
    await openPublicDoor(CONFIG, CHAT, d).api.call('chat.public.send', MESSAGE);
    expect(body(d)).toEqual(MESSAGE);
  });

  it('switched off, nothing is asked of Google and the page has no site key', async () => {
    const token = vi.fn(async () => 'tok');
    const d = { ...deps(json(200, {}), doc(JSON.stringify({ currency: 'EUR', currency_decimals: 2 }))), recaptchaToken: token };
    const door = openPublicDoor(CONFIG, CHAT, d);
    await door.api.call('chat.public.send', MESSAGE);
    expect(body(d)).toEqual(MESSAGE);
    expect(token).not.toHaveBeenCalled();
    expect(door.recaptchaSiteKey).toBe('');
  });

  it('the shell trusts Google’s scripts only on a page that sends with reCAPTCHA on', () => {
    expect(doorScriptOrigins(doc(ON))).toEqual(RECAPTCHA_SCRIPT_ORIGINS);
    expect(doorScriptOrigins(doc(JSON.stringify({ currency: 'EUR', currency_decimals: 2 })))).toEqual([]);
    expect(doorScriptOrigins(doc())).toEqual([]);
  });
});
