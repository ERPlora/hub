// What the assistant's QA with the real model shares (the probes, the scenarios and their reports): how a streamed turn
// is read, the line of the answering model, keys taken out of an output, and the cleanup of what the seed
// (assistant-seed.ts) leaves on the stack's SaaS. Pure, so Vitest proves it (assistant-battery.test.ts).

/** One server-sent event of a turn (`base/assistant/gateway.py`, `turn_frames`). */
export interface Frame {
  type: string;
  [key: string]: unknown;
}

/** A tool the Hub ran (or refused) in a turn, as its `executed` frame says it. */
export interface Executed {
  name: string;
  kind: string;
  outcome: string;
  code: string;
}

/** An excerpt `base.docs.search` returned, as the answer may cite it. */
export interface Citation {
  path: string;
  heading: string;
  lang: string;
}

/** The card of a write that waited for the person. */
export interface Card {
  operation: string;
  risk: string;
  confirmWord: string;
}

/** What the turns of one item said on the wire. */
export interface Observed {
  executed: Executed[];
  cards: Card[];
  citations: Citation[];
  errors: string[];
  usage: { used: number; limit: number } | null;
  text: string;
}

/** What the seed (assistant-seed.ts, `SEED_PY`) prints: the provider/model that answers and the one in reserve,
 *  empty when there is none. */
export interface Seeded {
  model: string;
  fallback: string;
}

/** The line of a run's report that says which model answered it. */
export function seededLine({ model, fallback }: Seeded): string {
  return `- Answering model: ${model || 'unknown'} · fallback: ${fallback || 'none'}`;
}

export interface Meta extends Seeded {
  run: string;
  chunks: Record<string, number>;
}

/** The tools every turn is offered whatever is asked (`base/assistant/relevance.py`, `ALWAYS`): none of them is the business's. */
export const ALWAYS = ['base.setup.status', 'base.business.get', 'base.docs.search'];
const DOCS_SEARCH = 'base.docs.search';

/** The frames of one streamed turn, in order. A line that is not JSON is an error naming it, never dropped. */
export function parseFrames(body: string): Frame[] {
  const frames: Frame[] = [];
  for (const raw of body.split(/\r?\n/)) {
    if (!raw.startsWith('data:')) continue;
    const json = raw.slice(5).trim();
    if (!json) continue;
    try {
      frames.push(JSON.parse(json) as Frame);
    } catch {
      throw new Error(`a turn's frame is not JSON: ${raw.slice(0, 200)}`);
    }
  }
  return frames;
}

const QUOTED = (key: string) => new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, 'g');

/** The excerpts of a `base.docs.search` result; one cut at the Hub's size limit (` …(cut)`) is read up to the cut. */
export function citationsOf(content: string): Citation[] {
  try {
    const parsed = JSON.parse(content) as { results?: Partial<Citation>[] };
    return (parsed.results ?? []).map((row) => ({
      path: String(row.path ?? ''),
      heading: String(row.heading ?? ''),
      lang: String(row.lang ?? ''),
    }));
  } catch {
    const values = (key: string) => [...content.matchAll(QUOTED(key))].map((m) => JSON.parse(`"${m[1]}"`) as string);
    const paths = values('path');
    const headings = values('heading');
    const langs = values('lang');
    return paths.map((path, index) => ({
      path,
      heading: headings[index] ?? '',
      lang: langs[index] ?? '',
    }));
  }
}

/** Everything the turns of one item said: what ran, the cards, the docs' excerpts, errors, the last usage, the text. */
export function observe(bodies: string[]): Observed {
  const seen: Observed = { executed: [], cards: [], citations: [], errors: [], usage: null, text: '' };
  for (const body of bodies) {
    const names = new Map<string, string>();
    for (const frame of parseFrames(body)) {
      if (frame.type === 'executed') {
        names.set(String(frame.call_id), String(frame.name));
        seen.executed.push({
          name: String(frame.name),
          kind: String(frame.kind ?? ''),
          outcome: String(frame.outcome ?? ''),
          code: String(frame.code ?? ''),
        });
      } else if (frame.type === 'confirm') {
        const card = (frame.card ?? {}) as Record<string, unknown>;
        seen.cards.push({
          operation: String(card.operation ?? ''),
          risk: String(card.risk ?? ''),
          confirmWord: String(card.confirm_word ?? ''),
        });
      } else if (frame.type === 'error') {
        seen.errors.push(String(frame.code));
      } else if (frame.type === 'usage') {
        seen.usage = { used: Number(frame.used), limit: Number(frame.limit) };
      } else if (frame.type === 'text') {
        seen.text += String(frame.text ?? '');
      } else if (frame.type === 'done') {
        for (const message of (frame.append ?? []) as Record<string, unknown>[]) {
          if (message.role !== 'tool' || names.get(String(message.tool_call_id)) !== DOCS_SEARCH) continue;
          seen.citations.push(...citationsOf(String(message.content ?? '')));
        }
      }
    }
  }
  return seen;
}

/** `text` without any of `secrets` (an empty one is ignored). */
export function redact(text: string, secrets: string[]): string {
  return secrets.filter(Boolean).reduce((out, secret) => out.split(secret).join('[redacted]'), text);
}

/** The member of ERPlora's staff the seed acts as on the stack's SaaS; the cleanup removes it again. */
export const QA_STAFF_EMAIL = 'qa-assistant-staff@example.com';

/**
 * Only a stack's own SaaS database (`saas_e2e_<port>`) gets the real providers and the QA accounts: never the shared one
 * (`saas`, the stack on :8000) nor any other.
 */
export function guardSaasDatabase(name: string): void {
  if (name === 'saas') {
    throw new Error(
      'the real-model QA never writes to the shared SaaS database «saas»: run it on its own stack ' +
        '(E2E_SAAS_DB=saas_e2e_<port>, tests/e2e/README.md)',
    );
  }
  if (!/(^|_)e2e(_|$)/.test(name)) {
    throw new Error(`«${name}» is not an e2e database: the real-model QA only seeds a stack's own SaaS database (saas_e2e_<port>)`);
  }
}

type Env = Record<string, string | undefined>;

/**
 * What a run leaves behind on the stack's SaaS, taken out again once it ends, failed or not (`manage.py shell -c`,
 * DEBUG only): the accounts it made, named in `QA_CLEANUP_EMAILS` (their memberships go with them). No key is ever in
 * the SaaS's database: its providers read theirs from its environment. It prints how many accounts.
 */
export const CLEANUP_PY = `
import json, os
from django.conf import settings
from django.contrib.auth import get_user_model

if not settings.DEBUG:
    raise SystemExit("the real-provider cleanup only runs with DEBUG=True")
emails = [email.strip() for email in os.environ["QA_CLEANUP_EMAILS"].split(",") if email.strip()]
accounts = get_user_model().objects.filter(email__in=emails)
named = accounts.count()
accounts.delete()
print(json.dumps({"accounts": named}))
`;

/** How the cleanup runs from the stack's SaaS checkout, on `saasDatabase`, for the accounts `emails`. */
export function cleanupCommand(env: Env, saasDatabase: string, emails: string[]): { file: string; args: string[]; env: Record<string, string> } {
  guardSaasDatabase(saasDatabase);
  const base = Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  return {
    file: 'uv',
    args: ['run', 'python', 'manage.py', 'shell', '-c', CLEANUP_PY],
    env: { ...base, DB_NAME: saasDatabase, QA_CLEANUP_EMAILS: emails.join(',') },
  };
}
