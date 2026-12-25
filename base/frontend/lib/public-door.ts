// A public page's way in through base's public door (`base/public_door.py`), for a visitor without a session: each
// operation the page names posted to `/p/<slug>/api/<operation>` with its input as the JSON body (never the query
// string, which servers log: a personal link's token travels in it), and the business's slug, money and time zone from
// the page's own HTML (`public-door`), since a visitor has no session to read `base.business.get` with. With reCAPTCHA on, the block also
// names the page's sends (`base/public_recaptcha.py`): each carries Google's token of its action, a read never asks.
// While the business publishes its website, the block carries the website's look too (`base/public_home.py`).
import type { Money } from '@erplora/ui/components';
import {
  type ApiClient,
  createApiClient,
  createHeaderProvider,
  type HeaderDeps,
  type OperationRoutes,
  RECAPTCHA_SCRIPT_ORIGINS,
  RECAPTCHA_TOKEN_FIELD,
  recaptchaToken,
  type SpaConfig,
} from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

import { readJsonBlock } from './embedded';
import type { PublicLook } from './public-look';

/** What a public page calls the business with, and the money it writes its amounts in (unknown without it). */
export interface PublicDoorClient {
  api: ApiClient;
  money: ComputedRef<Money | undefined>;
  /** The business's time zone, the clock its hours are written on; unknown without the block, and then the device's. */
  timeZone: string | undefined;
  /** reCAPTCHA's site key, for the page's form; empty while it is off or the page only reads. */
  recaptchaSiteKey: string;
  /** The look of the business's published website, which the page may wear; `null` without one. */
  look: PublicLook | null;
}

export interface DoorDeps extends HeaderDeps {
  fetchImpl: (url: string, init: RequestInit) => Promise<Response>;
  doc: Document;
  /** Google's token of an action (`recaptchaToken` of `@erplora/ui/sdk` by default). */
  recaptchaToken?: (siteKey: string, action: string) => Promise<string | undefined>;
}

/** What base embeds as `public-door`; `recaptcha` only while it is on, on a page that sends; `look` only while the
 *  business publishes its website. */
interface DoorBlock {
  slug: string;
  currency: string;
  currency_decimals: number;
  timezone?: string;
  recaptcha?: { site_key: string; actions: Record<string, string> };
  look?: PublicLook;
}

export function doorRoutes(slug: string, operations: readonly string[]): OperationRoutes {
  return Object.fromEntries(operations.map((op) => [op, { method: 'post', path: `/p/${slug}/api/${op}` }]));
}

function browser(): DoorDeps {
  return {
    fetchImpl: (url, init) => globalThis.fetch(url, init),
    storage: globalThis.localStorage,
    cookies: () => document.cookie,
    randomUUID: () => globalThis.crypto.randomUUID(),
    doc: document,
  };
}

/** The business's page: its slug and the operations it calls, each asking the page's own permission (the only ones
 *  the door runs). */
export interface PublicPage {
  slug: string;
  operations: readonly string[];
}

/** The slug of the business whose page this is, for a page whose address names none (the chat's `/chat`); '' without
 *  the block. */
export function doorSlug(doc: Document = document): string {
  return readJsonBlock<DoorBlock>('public-door', doc)?.slug ?? '';
}

/** The shell's trusted script origins on this page: Google's two on a page that sends with reCAPTCHA on, else none. */
export function doorScriptOrigins(doc: Document = document): readonly string[] {
  return readJsonBlock<DoorBlock>('public-door', doc)?.recaptcha?.site_key ? RECAPTCHA_SCRIPT_ORIGINS : [];
}

/** `api`, whose sends of `recaptcha.actions` carry Google's token of their action (none if Google gives none). */
function withTokens(api: ApiClient, recaptcha: NonNullable<DoorBlock['recaptcha']>, token: NonNullable<DoorDeps['recaptchaToken']>): ApiClient {
  const call = async (op: string, input?: Record<string, unknown>) => {
    const action = recaptcha.actions[op];
    const got = action ? await token(recaptcha.site_key, action) : undefined;
    const sent = got ? { ...input, [RECAPTCHA_TOKEN_FIELD]: got } : input;
    return (api.call as (op: string, input?: Record<string, unknown>) => Promise<unknown>)(op, sent);
  };
  return { call: call as ApiClient['call'] };
}

export function openPublicDoor(config: SpaConfig, page: PublicPage, deps: DoorDeps = browser()): PublicDoorClient {
  const api = createApiClient({
    fetchImpl: deps.fetchImpl,
    headers: createHeaderProvider(config, deps),
    apiBase: '',
    routes: doorRoutes(page.slug, page.operations),
  });
  const block = readJsonBlock<DoorBlock>('public-door', deps.doc);
  const recaptcha = block?.recaptcha;
  return {
    api: recaptcha ? withTokens(api, recaptcha, deps.recaptchaToken ?? recaptchaToken) : api,
    money: computed(() => (block ? { currency: block.currency, decimals: block.currency_decimals } : undefined)),
    timeZone: block?.timezone,
    recaptchaSiteKey: recaptcha?.site_key ?? '',
    look: block?.look ?? null,
  };
}
