// What the run's Meta Graph (whatsapp-graph.ts) answers erplora.com: the run's Meta ids and codes, and Meta's answer
// to each call.

export const GRAPH_HOST = 'graph.facebook.com';
/** The Graph listens on the Hub's port + 9 (`HTTPS_PROXY` of the run's erplora.com). */
export const GRAPH_PORT_OFFSET = 9;

/** The e2e Meta app (`WHATSAPP_E2E` of erplora.com's tests/e2e/panel/project.ts): what erplora.com runs with. */
export const META_APP = { id: '1234567890', secret: 'e2e-meta-app-secret', verifyToken: 'e2e-meta-verify-token', configId: '987654321' };

/** Meta's ids of `a`'s number and its account (erplora.com's seed, whatsapp_hub_seed.py). */
export const NUMBER_ID = '880000000000101';
export const WABA_ID = '880000000000100';

/** The codes Meta's window gives in whatsapp-inbox-connect-return.spec.ts, and the business's token the good one
 *  is exchanged for: the only permission this Graph ever gave. */
export const CODE = 'AQBe2e-one-time-code_ok';
export const EXPIRED_CODE = 'AQBe2e-one-time-code_expired';
export const TOKEN = 'EAAGe2e-business-token';
/** The number's name and its display at Meta once connected. */
export const SHOWN_NAME = 'E2E Peluquería';
const SHOWN_DISPLAY = '+34 910 00 01 01';
/** The code of the check before a spec: only this Graph receives it, and refuses it (nothing is connected). */
export const PROBE_CODE = 'AQBe2e-probe-code';
/** A template's header sample (WHATSAPP_INBOX-F29, Meta's Resumable Upload API): the session it opens on the e2e Meta
 *  app, the handle the bytes get, and the id of the template registered with it. */
export const UPLOAD_SESSION = 'upload:ZTJlLWhlYWRlci1zYW1wbGU=';
export const HEADER_HANDLE = '4::aW1hZ2UvanBlZw==:e2e-header-handle';
export const TEMPLATE_ID = '880000000000200';
/** The id Meta gives a header's file put on `a`'s number, and the id of the template message sent with it (F33). */
export const MEDIA_ID = '880000000000300';
export const SENT_WAMID = 'wamid.e2e-graph-template-with-file';

/** Meta's refusal of an expired code (erplora.com's tests: `OAUTH_ERROR`). */
/** What the window's permission shares, as Meta's `debug_token` says it: `a`'s account, the newest first. */
const SHARED = [
  { scope: 'whatsapp_business_management', target_ids: [WABA_ID] },
  { scope: 'whatsapp_business_messaging', target_ids: [WABA_ID] },
];
const OAUTH_ERROR = {
  error: { message: 'This authorization code has expired.', type: 'OAuthException', code: 100, error_subcode: 36007, fbtrace_id: 'A1' },
};
/** What Meta answers a permission it never gave, such as the seed's made-up one (seen from the real Meta: 401, 190). */
const INVALID_TOKEN = {
  error: { message: 'Invalid OAuth access token - Cannot parse access token', type: 'OAuthException', code: 190, fbtrace_id: 'A2' },
};
const PROBE_REFUSED = {
  error: { message: 'e2e probe: this run’s Meta Graph never exchanges this code.', type: 'OAuthException', code: 100, error_subcode: 36007 },
};

/** What erplora.com asked Meta's Graph: the method, the path without its version, the query and the bearer token;
 *  how many bytes its body had and, for a JSON body, the body itself. */
export interface GraphCall {
  method: string;
  path: string;
  query: Record<string, string>;
  token: string;
  bytes?: number;
  json?: unknown;
}

/** The permission an `Authorization` header carries: `Bearer <token>`, or `OAuth <token>` (the upload's bytes). */
export const graphToken = (authorization: string): string => authorization.replace(/^(Bearer|OAuth) /, '');

/** What Meta answers each call made with the business's token, by its method and path. */
const WITH_TOKEN: Record<string, unknown> = {
  [`GET /${WABA_ID}/phone_numbers`]: { data: [{ id: NUMBER_ID, display_phone_number: SHOWN_DISPLAY, verified_name: SHOWN_NAME }] },
  [`GET /${NUMBER_ID}`]: { is_on_biz_app: false, platform_type: 'CLOUD_API', id: NUMBER_ID },
  [`POST /${WABA_ID}/subscribed_apps`]: { success: true },
  [`POST /${NUMBER_ID}/register`]: { success: true },
  [`POST /${META_APP.id}/uploads`]: { id: UPLOAD_SESSION },
  [`POST /${UPLOAD_SESSION}`]: { h: HEADER_HANDLE },
  [`POST /${WABA_ID}/message_templates`]: { id: TEMPLATE_ID, status: 'PENDING', category: 'UTILITY' },
  [`POST /${NUMBER_ID}/media`]: { id: MEDIA_ID },
  [`POST /${NUMBER_ID}/messages`]: { messaging_product: 'whatsapp', contacts: [], messages: [{ id: SENT_WAMID }] },
};

/** Meta's Graph for the run: door 11's exchange and calls with the business's token (connect-return), the probe's
 *  code refused, and any other permission refused as Meta refuses one it never gave — the seed's, with which every
 *  other door (a reply, a template, an attachment, a disconnection) reaches Meta. */
export function graphAnswer(call: GraphCall): [number, unknown] {
  const route = `${call.method} ${call.path}`;
  if (route === 'GET /oauth/access_token') {
    if (call.query.code === PROBE_CODE) return [400, PROBE_REFUSED];
    return call.query.code === CODE ? [200, { access_token: TOKEN, token_type: 'bearer' }] : [400, OAUTH_ERROR];
  }
  if (route === 'GET /debug_token') {
    return call.query.input_token === TOKEN ? [200, { data: { is_valid: true, expires_at: 0, granular_scopes: SHARED } }] : [401, INVALID_TOKEN];
  }
  if (call.token !== TOKEN) return [401, INVALID_TOKEN];
  if (route in WITH_TOKEN) return [200, WITH_TOKEN[route]];
  return [400, { error: { message: `Unsupported request: ${route}.`, type: 'GraphMethodException', code: 100 } }];
}

/** The messages erplora.com asked Meta to send from `a`'s number (`POST /<NUMBER_ID>/messages`) among `calls`. */
export const messageSends = (calls: GraphCall[]): GraphCall[] =>
  calls.filter((call) => call.method === 'POST' && call.path === `/${NUMBER_ID}/messages`);
