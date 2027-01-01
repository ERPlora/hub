// @vitest-environment node
// How the e2e reaches the run's erplora.com as this Hub does: its WhatsApp doors, signed as
// apps/whatsapp_inbox/gateway.py signs them (askDoor), and where the run's Meta Graph is for a stack (erploraRun). The
// e2e's start (global-setup.ts) and the WhatsApp specs (metaGraph of whatsapp-helpers.ts) ask the same way.
// flow: none — the e2e harness.
import { createHmac } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { join } from 'node:path';

import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { askDoor, erploraRun, internalSecret } from './whatsapp-graph-erplora';

interface Heard {
  path: string;
  headers: IncomingMessage['headers'];
  body: string;
}

let server: Server | undefined;

/** An erplora.com on a free port of 127.0.0.1 that answers every request with `status` and `text`: its origin and
 *  what it heard. */
async function erploraAnswering(status: number, text: string): Promise<{ origin: string; heard: Heard[] }> {
  const heard: Heard[] = [];
  server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      heard.push({ path: request.url ?? '', headers: request.headers, body });
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(text);
    });
  });
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', () => resolve()));
  return { origin: `http://127.0.0.1:${(server.address() as { port: number }).port}`, heard };
}

async function closeServer(): Promise<void> {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
}

// fetch arms its own clock (undici's timer tick) the first time the process uses it and refreshes that one after:
// armed here, before the tests, it is nobody's test.
beforeAll(async () => {
  const erplora = await erploraAnswering(200, '{}');
  await askDoor(erplora.origin, 'e2e-secret', 'config', { hub: 'a' });
  await closeServer();
});

afterEach(closeServer);

describe('askDoor', () => {
  it("posts the payload as JSON to the door, signed with HMAC-SHA256 of «<timestamp>.<body>» as this Hub signs it", async () => {
    const erplora = await erploraAnswering(200, '{"configured": true}');

    const answer = await askDoor(erplora.origin, 'e2e-secret', 'config', { hub: 'a' });

    expect(answer).toEqual({ status: 200, body: { configured: true } });
    const [{ path, headers, body }] = erplora.heard;
    expect(path).toBe('/internal/whatsapp/config');
    expect(body).toBe('{"hub":"a"}');
    expect(headers['content-type']).toBe('application/json');
    const timestamp = String(headers['x-erplora-timestamp']);
    expect(Math.abs(Number(timestamp) - Date.now() / 1000)).toBeLessThan(60);
    expect(headers['x-erplora-signature']).toBe(createHmac('sha256', 'e2e-secret').update(`${timestamp}.${body}`).digest('hex'));
  });

  it('keeps a body that is not JSON as the text it is, with its status', async () => {
    const erplora = await erploraAnswering(502, 'Bad Gateway');

    expect(await askDoor(erplora.origin, 'e2e-secret', 'connect', { hub: 'a', code: 'x' })).toEqual({ status: 502, body: 'Bad Gateway' });
    expect(erplora.heard[0]?.path).toBe('/internal/whatsapp/connect');
  });

  it('answers status 0 and why when nothing listens there', async () => {
    const { origin } = await erploraAnswering(200, '{}');
    await closeServer();

    const answer = await askDoor(origin, 'e2e-secret', 'config', { hub: 'a' });

    expect(answer.status).toBe(0);
    expect(String(answer.body)).toContain('ECONNREFUSED');
  });
});

describe('internalSecret', () => {
  it("is the run's INTERNAL_SHARED_SECRET, else the local default both servers sign with", () => {
    expect(internalSecret({ INTERNAL_SHARED_SECRET: 'exported' })).toBe('exported');
    expect(internalSecret({})).toBe('local-internal-shared-secret');
    expect(internalSecret({ INTERNAL_SHARED_SECRET: '' })).toBe('local-internal-shared-secret');
  });
});

describe('erploraRun', () => {
  it("puts the stack's Meta Graph on the Hub's port + 9, trusted with the authority of that port in the artifacts", () => {
    expect(erploraRun('http://localhost:24941', 24940, '/hub/tests/e2e/.artifacts')).toEqual({
      saas: 'http://localhost:24941',
      hubPort: 24940,
      graphPort: 24949,
      ca: join('/hub/tests/e2e/.artifacts', 'meta-graph-24940', 'ca.pem'),
    });
  });
});
