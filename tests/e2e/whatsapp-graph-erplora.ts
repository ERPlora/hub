// The run's erplora.com as the Meta Graph (whatsapp-graph.ts) needs it: how it is started, how its WhatsApp doors are
// asked, and the checks of its doors 10 and 11 that name what it was started without.
import { createHmac } from 'node:crypto';
import { join } from 'node:path';

import { GRAPH_HOST, GRAPH_PORT_OFFSET, type GraphCall, META_APP, PROBE_CODE } from './whatsapp-graph-answers.ts';

/** Where the run's erplora.com is (`SAAS_URL`), this Hub's port, the Graph's and the authority erplora.com trusts. */
export interface ErploraRun {
  saas: string;
  hubPort: number;
  graphPort: number;
  ca: string;
}

/** The run of the stack whose erplora.com is `saas` beside the Hub on `hubPort`: its Graph on the Hub's port + 9, and
 *  the authority of that Hub's port in `artifacts` (the checkout's tests/e2e/.artifacts). */
export function erploraRun(saas: string, hubPort: number, artifacts: string): ErploraRun {
  return { saas, hubPort, graphPort: hubPort + GRAPH_PORT_OFFSET, ca: join(artifacts, `meta-graph-${hubPort}`, 'ca.pem') };
}

/** The secret the stack signs `/internal` with: the run's INTERNAL_SHARED_SECRET, else the local default of both. */
export const internalSecret = (env: NodeJS.ProcessEnv): string => env.INTERNAL_SHARED_SECRET || 'local-internal-shared-secret';

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/** Calls erplora.com's WhatsApp door `name` at `saas` as this Hub does (apps/whatsapp_inbox/gateway.py: JSON signed
 *  with HMAC-SHA256 of `<timestamp>.<body>`): its status and body, or status 0 and why nothing answered. */
export async function askDoor(saas: string, secret: string, name: 'config' | 'connect', payload: Record<string, string>): Promise<DoorAnswer> {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  try {
    const response = await fetch(`${saas}/internal/whatsapp/${name}`, {
      method: 'POST',
      body,
      headers: { 'Content-Type': 'application/json', 'X-Erplora-Timestamp': timestamp, 'X-Erplora-Signature': signature },
      signal: AbortSignal.timeout(30_000),
    });
    return { status: response.status, body: parsed(await response.text()) };
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause?.message;
    return { status: 0, body: cause ? `${(error as Error).message}: ${cause}` : (error as Error).message };
  }
}

/** How the run's erplora.com is started (besides its database and ports): this Hub, its own origin for attachments
 *  and Meta's return page, the e2e Meta app and this run's Graph. whatsapp-helpers.ts's header names each one. */
export function erploraEnv(run: ErploraRun): Record<string, string> {
  const origin = new URL(run.saas).origin;
  return {
    HUB_INTERNAL_URL: `http://127.0.0.1:${run.hubPort}`,
    WHATSAPP_MEDIA_BASE_URL: origin,
    WHATSAPP_REDIRECT_URI: `${origin}/whatsapp/return`,
    WHATSAPP_APP_ID: META_APP.id,
    WHATSAPP_APP_SECRET: META_APP.secret,
    WHATSAPP_VERIFY_TOKEN: META_APP.verifyToken,
    WHATSAPP_CONFIG_ID: META_APP.configId,
    HTTPS_PROXY: `http://127.0.0.1:${run.graphPort}`,
    SSL_CERT_FILE: run.ca,
  };
}

/** How to start the run's erplora.com right: under the command that prints all of `erploraEnv` (HTTPS_PROXY too, which
 *  a few variables typed by hand leave out), naming the ones `names` that were missing. */
const startWith = (run: ErploraRun, ...names: string[]): string => {
  const env = erploraEnv(run);
  const sets = names.length > 0 ? `, which sets ${names.map((name) => `${name}=${env[name]}`).join(' ')}` : '';
  return (
    `start it with \`env $(node tests/e2e/whatsapp-graph.ts ${run.hubPort} ${run.saas}) …\` ` +
    `(that script of this Hub's checkout; tests/e2e/README.md)${sets}`
  );
};

/** What one of erplora.com's doors answered the Hub: its status (0: no answer, `body` the reason) and its body. */
export interface DoorAnswer {
  status: number;
  body: unknown;
}

const errorOf = (answer: DoorAnswer): { code: string; message: string } => {
  const error = (answer.body as { error?: { code?: unknown; message?: unknown } } | null)?.error;
  return { code: String(error?.code ?? ''), message: String(error?.message ?? '') };
};

/** Why door 10 (what opens Meta's window) shows the run's erplora.com is not the one the WhatsApp specs need — no
 *  answer, another secret, the hub `a` not seeded, no Meta app or another one, Meta's code brought back elsewhere —
 *  naming what to start it with; `''` when it opens the window with the e2e Meta app and its page on SAAS_URL. */
export function configProblem(answer: DoorAnswer, run: ErploraRun): string {
  const at = `erplora.com at ${run.saas} (SAAS_URL)`;
  if (answer.status === 0) return `${at} does not answer (${String(answer.body)}): ${startWith(run)}.`;
  if (answer.status === 401) return `${at} refused this Hub's signature: start it with this stack's INTERNAL_SHARED_SECRET.`;
  if (answer.status === 404 && errorOf(answer).code === 'hub_unknown') {
    return `${at} does not know the hub a: seed it first (seedErplora, whatsapp-helpers.ts).`;
  }
  if (answer.status !== 200) return `${at} answered HTTP ${answer.status} to door 10: ${JSON.stringify(answer.body)}.`;
  const opens = (answer.body ?? {}) as { configured?: boolean; app_id?: string; redirect_uri?: string };
  const back = erploraEnv(run).WHATSAPP_REDIRECT_URI;
  if (!opens.configured) {
    return (
      `${at} has no Meta app to open Meta's window with: ` +
      startWith(run, 'WHATSAPP_APP_ID', 'WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_CONFIG_ID', 'WHATSAPP_REDIRECT_URI') +
      '.'
    );
  }
  if (opens.app_id !== META_APP.id) {
    return `${at} opens Meta's window with the app ${opens.app_id}, not the e2e Meta app: ${startWith(run, 'WHATSAPP_APP_ID', 'WHATSAPP_APP_SECRET')}.`;
  }
  if (opens.redirect_uri !== back) {
    return `${at} brings Meta's code back to ${opens.redirect_uri}, not to its page on SAAS_URL: ${startWith(run, 'WHATSAPP_REDIRECT_URI')}.`;
  }
  return '';
}

/** Why door 11 with `PROBE_CODE` shows the run's erplora.com does not reach Meta only through this run's Graph — it
 *  went to the real graph.facebook.com (or to no Meta at all), came through the proxy without trusting the Graph, or
 *  exchanged the code with another app secret — naming what to start it with; `''` when this Graph got the code. */
export function graphProblem(answer: DoorAnswer, seen: { calls: GraphCall[]; tunnels: string[] }, run: ErploraRun): string {
  const at = `erplora.com at ${run.saas} (SAAS_URL)`;
  const probe = seen.calls.find((call) => call.path === '/oauth/access_token' && call.query.code === PROBE_CODE);
  if (probe) {
    if (probe.query.client_secret !== META_APP.secret) {
      return `${at} asks Meta with another app secret than the e2e Meta app's: ${startWith(run, 'WHATSAPP_APP_SECRET')}.`;
    }
    return '';
  }
  if (seen.tunnels.includes(`${GRAPH_HOST}:443`)) {
    return `${at} reached this run's Meta Graph through HTTPS_PROXY but did not trust its certificate: ${startWith(run, 'SSL_CERT_FILE')}.`;
  }
  const { message } = errorOf(answer);
  const said = answer.status === 409 ? `the real ${GRAPH_HOST}, which answered «${message}»` : `no Meta at all (HTTP ${answer.status}: «${message}»)`;
  return (
    `${at} did not go through this run's Meta Graph: it reached ${said}. No e2e call may reach the real Meta: ` +
    `${startWith(run, 'HTTPS_PROXY', 'SSL_CERT_FILE')}.`
  );
}
