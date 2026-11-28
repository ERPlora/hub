import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';

import { doorRequest } from './door-request';

function spaDocument(cookie = 'csrftoken=tok123'): Document {
  const doc = document.implementation.createHTMLDocument('hub');
  const config = doc.createElement('script');
  config.id = 'spa-config';
  config.type = 'application/json';
  config.textContent = JSON.stringify({ csrfCookieName: 'csrftoken', liveUrl: '/api/live', apiBase: '/api', lang: 'en' });
  doc.body.append(config);
  Object.defineProperty(doc, 'cookie', { value: cookie });
  return doc;
}

const reply = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('doorRequest', () => {
  it('sends its method with the CSRF token, without a body when it has none, and answers its JSON', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(200, { covered: 1 }));
    expect(await doorRequest({ method: 'DELETE', path: '/auth/entry' }, { doc: spaDocument(), fetcher })).toEqual({ covered: 1 });
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit];
    expect([url, init.method, init.credentials, init.body]).toEqual(['/auth/entry', 'DELETE', 'same-origin', undefined]);
    expect((init.headers as Record<string, string>)['X-CSRFToken']).toBe('tok123');
  });

  it('a refusal is the envelope’s ApiError', async () => {
    const body = { error: { code: 'base.entry_not_held', message: 'There is no entry waiting here any more.' } };
    const refused = await doorRequest({ method: 'POST', path: '/auth/entry' }, { doc: spaDocument(), fetcher: vi.fn().mockResolvedValue(reply(404, body)) }).catch((e) => e);
    expect(refused).toBeInstanceOf(ApiError);
    expect([refused.status, refused.code]).toEqual([404, 'base.entry_not_held']);
  });

  it('an answer that is not JSON is an empty one', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('', { status: 200 }));
    expect(await doorRequest({ method: 'GET', path: '/auth/entry' }, { doc: spaDocument(), fetcher })).toEqual({});
  });
});
