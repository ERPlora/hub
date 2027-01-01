// The live subscriptions a page holds, read from its requests to `/api/live`: a GET opens the stream with every one of
// them (`?s=`, base64url JSON, `encodeSubscriptions` of @erplora/ui) and a POST changes the open stream
// (`{token, add, remove}`): the Hub runs only what it adds.
import type { Page, Request } from '@playwright/test';

/** A subscription as the SDK sends it. */
export interface LiveSub {
  id: string;
  op: string;
  params: Record<string, unknown>;
}

/** What one request to `/api/live` asks: a GET opens a stream with `add`; a POST adds `add` and removes `remove`. */
export interface LiveAsk {
  opens: boolean;
  add: LiveSub[];
  remove: string[];
}

/** Decodes the `s=` of a `/api/live` URL (base64url JSON) into its subscriptions. */
export function decodeSubs(url: string): unknown[] {
  const s = new URL(url).searchParams.get('s') ?? '';
  const json = Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value : [value];
  } catch {
    return [json];
  }
}

/** Whether `url` opens the live stream (a change of the open one goes to `/api/live` itself, with no `s`). */
export const isLiveStream = (url: string): boolean => new URL(url).pathname === '/api/live' && new URL(url).searchParams.has('s');

/** What the request `method url` with `body` asks of the live stream; nothing when it is no request to `/api/live`. */
export function liveAskOf(url: string, method = 'GET', body?: string | null): LiveAsk | undefined {
  if (new URL(url).pathname !== '/api/live') return undefined;
  if (method.toUpperCase() !== 'POST') return { opens: true, add: decodeSubs(url).filter(isLiveSub), remove: [] };
  const change = JSON.parse(body ?? '{}') as Partial<LiveAsk>;
  return { opens: false, add: change.add ?? [], remove: change.remove ?? [] };
}

function isLiveSub(value: unknown): value is LiveSub {
  const sub = value as Partial<LiveSub> | null;
  return typeof sub?.id === 'string' && typeof sub.op === 'string';
}

/** Whether `request` asks the Hub to follow a subscription `wanted` takes: the stream it opens, or what it adds. */
export function asksFor(request: Request, wanted: (sub: LiveSub) => boolean): boolean {
  return liveAskOf(request.url(), request.method(), request.postData())?.add.some(wanted) ?? false;
}

/** The subscriptions after `ask`, from the ones `before` it. */
export function afterAsk(before: LiveSub[], ask: LiveAsk): LiveSub[] {
  if (ask.opens) return [...ask.add];
  const added = new Set(ask.add.map((sub) => sub.id));
  return [...before.filter((sub) => !ask.remove.includes(sub.id) && !added.has(sub.id)), ...ask.add];
}

/** The page's live subscriptions from now on: each set it held after opening the stream or changing it, in order. */
export interface LiveSubscriptions {
  sets: LiveSub[][];
  /** How many times the page opened the stream. */
  opens(): number;
  /** What it follows now. */
  current(): LiveSub[];
  /** The params it follows `op` with now. */
  params(op: string): Record<string, unknown> | undefined;
}

export function trackLiveSubscriptions(page: Page): LiveSubscriptions {
  const sets: LiveSub[][] = [];
  let opens = 0;
  page.on('request', (request) => {
    const ask = liveAskOf(request.url(), request.method(), request.postData());
    if (!ask) return;
    if (ask.opens) opens++;
    sets.push(afterAsk(sets.at(-1) ?? [], ask));
  });
  const current = () => sets.at(-1) ?? [];
  return { sets, opens: () => opens, current, params: (op) => current().find((sub) => sub.op === op)?.params };
}

/**
 * From now on the Hub answers `op` on `page` with an error, and only `op`: the stream and every change of it ask for an
 * operation the Hub does not know under the same subscription, so the Hub sends an error frame for it alone.
 */
export async function failLiveRead(page: Page, op: string): Promise<void> {
  const unknown = `${op}_unknown`;
  const renamed = (subs: unknown[]) => subs.map((sub) => (isLiveSub(sub) && sub.op === op ? { ...sub, op: unknown } : sub));
  await page.route(/\/api\/live\b/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (isLiveStream(url.href)) {
      url.searchParams.set('s', Buffer.from(JSON.stringify(renamed(decodeSubs(url.href)))).toString('base64url'));
      return route.continue({ url: url.href });
    }
    if (request.method() === 'POST' && url.pathname === '/api/live') {
      const change = JSON.parse(request.postData() ?? '{}') as Partial<LiveAsk>;
      return route.continue({ postData: JSON.stringify({ ...change, add: renamed(change.add ?? []) }) });
    }
    return route.continue();
  });
}
