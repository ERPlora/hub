// @vitest-environment node
// What the assistant's QA with the real model shares: reading a streamed turn, the line of the answering model, keys
// taken out of an output and the cleanup of the stack's SaaS.
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

import { citationsOf, CLEANUP_PY, cleanupCommand, observe, parseFrames, QA_STAFF_EMAIL, redact, seededLine } from './assistant-battery';

const sse = (...frames: object[]): string => frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('');

const DOCS = JSON.stringify({
  results: [
    { path: 'staff/README.md', heading: 'Equipo › Alta', text: '…', score: 0.71, lang: 'es' },
    { path: 'help/pin.md', heading: 'PIN', text: '…', score: 0.6, lang: 'es' },
  ],
});

/** A how-to turn: the model asks for the docs (first response), the Hub runs them and the model answers (second). */
const HOWTO = [
  sse(
    { type: 'text', text: '' },
    { type: 'done', append: [], pending: [{ call_id: 'c1', name: 'base__docs__search', arguments: '{}' }], continuation: 't' },
  ),
  sse(
    { type: 'executed', call_id: 'c1', name: 'base.docs.search', app: 'base', kind: 'query', outcome: 'ok', code: '' },
    { type: 'text', text: 'Ve a Equipo ' },
    { type: 'text', text: 'y pulsa Añadir.' },
    { type: 'usage', used: 4, limit: 30, resets_at: '2026-11-01', demo: false },
    { type: 'done', append: [{ role: 'tool', tool_call_id: 'c1', content: DOCS }], pending: [], continuation: null },
  ),
];

describe('parseFrames', () => {
  it('reads every data line of the stream as one frame, CRLF or not, and skips comments and blank keep-alives', () => {
    const body = `: ping\r\n\r\ndata: {"type":"text","text":"a"}\r\n\r\ndata: {"type":"done"}\n\n`;
    expect(parseFrames(body)).toEqual([{ type: 'text', text: 'a' }, { type: 'done' }]);
  });

  it('says which line it could not read instead of dropping it', () => {
    expect(() => parseFrames('data: {"type":')).toThrow(/data: \{"type":/);
  });
});

describe('observe', () => {
  it('keeps what ran, the citations of the docs search, the usage and no card for a how-to', () => {
    const seen = observe(HOWTO);
    expect(seen.executed).toEqual([{ name: 'base.docs.search', kind: 'query', outcome: 'ok', code: '' }]);
    expect(seen.citations.map((c) => `${c.path} ${c.heading} ${c.lang}`)).toEqual([
      'staff/README.md Equipo › Alta es',
      'help/pin.md PIN es',
    ]);
    expect(seen.usage).toEqual({ used: 4, limit: 30 });
    expect(seen.cards).toEqual([]);
    expect(seen.errors).toEqual([]);
    expect(seen.text).toBe('Ve a Equipo y pulsa Añadir.');
  });

  it('keeps the card of a write and the error a turn ends with', () => {
    const card = { operation: 'customer.customer.create', app: 'customer', risk: 'normal', confirm_word: '', fields: [] };
    const seen = observe([sse({ type: 'confirm', card, call: { call_id: 'w1' } }), sse({ type: 'error', code: 'assistant.cut' })]);
    expect(seen.cards).toEqual([{ operation: 'customer.customer.create', risk: 'normal', confirmWord: '' }]);
    expect(seen.errors).toEqual(['assistant.cut']);
  });

  it('never takes the results of another tool for citations', () => {
    const other = sse(
      { type: 'executed', call_id: 'r1', name: 'customer.customer.list', kind: 'query', outcome: 'ok', code: '' },
      { type: 'done', append: [{ role: 'tool', tool_call_id: 'r1', content: DOCS }], pending: [] },
    );
    expect(observe([other]).citations).toEqual([]);
  });
});

describe('citationsOf', () => {
  it('still reads the excerpts of a result the Hub cut at its size limit', () => {
    const cut = `${DOCS.slice(0, DOCS.indexOf('"text":"…","score":0.6'))} …(cut)`;
    expect(citationsOf(cut).map((c) => c.path)).toEqual(['staff/README.md', 'help/pin.md']);
  });

  it('gives nothing for an error the tool answered', () => {
    expect(citationsOf('{"error":"base.assistant_unavailable"}')).toEqual([]);
  });
});

describe('seededLine', () => {
  it('says in the report which model answered and which one stood in reserve', () => {
    expect(seededLine({ model: 'anthropic/claude-haiku-5-5', fallback: 'openai/gpt-5.4-mini' })).toBe(
      '- Answering model: anthropic/claude-haiku-5-5 · fallback: openai/gpt-5.4-mini',
    );
  });

  it('says so when the seed gave no model and when it seeded no fallback', () => {
    expect(seededLine({ model: '', fallback: '' })).toBe('- Answering model: unknown · fallback: none');
  });
});

describe('redact', () => {
  it('takes every secret out of a text, whatever surrounds it', () => {
    expect(redact('key=sk-abc123 and sk-abc123.', ['sk-abc123', ''])).toBe('key=[redacted] and [redacted].');
  });
});

describe('cleanupCommand', () => {
  it('takes the QA accounts out of the stack’s SaaS, on its database, with the accounts in the environment', () => {
    const command = cleanupCommand({ PATH: '/bin' }, 'saas_e2e_8895', [QA_STAFF_EMAIL, 'qa-manager@example.com']);
    expect(command.file).toBe('uv');
    expect(command.args).toEqual(['run', 'python', 'manage.py', 'shell', '-c', CLEANUP_PY]);
    expect(command.env).toMatchObject({ PATH: '/bin', DB_NAME: 'saas_e2e_8895', QA_CLEANUP_EMAILS: `${QA_STAFF_EMAIL},qa-manager@example.com` });
  });

  it('refuses the shared SaaS database and any database that is not an e2e one', () => {
    expect(() => cleanupCommand({}, 'saas', [QA_STAFF_EMAIL])).toThrow(/shared SaaS database «saas»/);
    expect(() => cleanupCommand({}, 'saas_dev', [QA_STAFF_EMAIL])).toThrow(/not an e2e database/);
  });

  it('deletes only the named accounts, in development only, and is Python', () => {
    expect(CLEANUP_PY).toContain('if not settings.DEBUG');
    expect(CLEANUP_PY).toContain('email__in=');
    expect(CLEANUP_PY).toContain('os.environ["QA_CLEANUP_EMAILS"]');
    expect(CLEANUP_PY).not.toMatch(/cursor|raw\(/);
    const parsed = spawnSync('python3', ['-c', 'import ast, sys; ast.parse(sys.stdin.read())'], { input: CLEANUP_PY, encoding: 'utf8' });
    expect(parsed.status, parsed.stderr).toBe(0);
  });

  it('has no key to take out: the stack’s SaaS reads the keys from its environment, never from its database', () => {
    expect(CLEANUP_PY).not.toMatch(/credential|Credential|api_key|label="qa"/);
    expect(CLEANUP_PY).toContain('print(json.dumps({"accounts": named}))');
  });
});
