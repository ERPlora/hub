// Meta's window (WhatsApp Embedded Signup) opened without Facebook's SDK, which the Hub's CSP never loads
// (WHATSAPP_INBOX-F01; WORKBOOK «Contrato con el SaaS», doors 10 and 11). The window is Facebook Login for Business
// with erplora.com's Embedded Signup configuration: when it ends, Meta sends the browser to erplora.com's return page
// with the one-time code, and that page posts it back here (from erplora.com's origin, with this attempt's state).
// Without its SDK Meta never posts this page the account and the number chosen: door 11 asks Meta for them.

/** What door 10 gave to open the window with (`whatsapp_inbox.channel.prepare`). */
export interface SignupOptions {
  app_id: string;
  config_id: string;
  graph_version: string;
  redirect_uri: string;
}

/** What erplora.com's return page brought back: the code, or Meta's reason for not giving one. */
export interface Return {
  code: string;
  error: string;
}

/** The type of the message erplora.com's return page posts to the window that opened Meta's. */
export const RETURN_TYPE = 'erplora.whatsapp.signup';

export function dialogUrl(options: SignupOptions, state: string): string {
  const url = new URL(`https://www.facebook.com/${options.graph_version}/dialog/oauth`);
  const params = {
    client_id: options.app_id,
    config_id: options.config_id,
    response_type: 'code',
    override_default_response_type: 'true',
    redirect_uri: options.redirect_uri,
    state,
    display: 'popup',
    // Embedded Signup v4 takes its products from the configuration. Onboarding WhatsApp Business app users
    // (coexistence) is opt-in: without `featureType`, a number already on the app cannot be connected.
    extras: JSON.stringify({
      setup: {},
      featureType: 'whatsapp_business_app_onboarding',
      sessionInfoVersion: '3',
    }),
  };
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}

/** `<the business>.<32 hex>`: erplora.com's return page answers only the business it names, and this page only
 *  the attempt it opened. */
export function newState(hostname: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const secret = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hostname.split('.')[0]}.${secret}`;
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
/** A return that says why without OAuth's code. */
export const UNNAMED_ERROR = 'unnamed';

export function readReturn(event: MessageEvent, options: SignupOptions, state: string): Return | null {
  if (event.origin !== new URL(options.redirect_uri).origin) return null;
  const message = event.data as Record<string, unknown> | null;
  if (!message || typeof message !== 'object' || message.type !== RETURN_TYPE || message.state !== state) return null;
  const code = text(message.code);
  // OAuth's own code (`access_denied`…), never Meta's description: the screen says it in the reader's words.
  const error = text(message.error) || (text(message.error_description) ? UNNAMED_ERROR : '');
  if (!code && !error) return null;
  return { code, error: code ? '' : error };
}
