// From a data centre's network, as the CI's runners, YouTube may refuse to play its videos: its player's answer is a
// 403, a 200 whose `playabilityStatus` is «LOGIN_REQUIRED», the «Sign in to confirm you're not a bot» screen, or
// «UNPLAYABLE» («This content isn't available») for a video that plays anywhere else. Only YouTube can lift that, so a
// spec that needs the video to play has nothing to try there. A video that cannot play anywhere (deleted, or not allowed
// outside YouTube) is no refusal of the network: the spec has to fail on it. YouTube's oEmbed tells them apart.
import type { Response } from '@playwright/test';

/** What `refusedToPlay` reads of an answer: a Playwright `Response` has it. */
export type PlayerAnswer = Pick<Response, 'url' | 'status' | 'json'>;

/** What `embeddable` asks oEmbed with: a Playwright `APIRequestContext` has it. */
export interface OEmbedRequest {
  get(url: string): Promise<{ status(): number }>;
}

/** Whether `video` is public and may play outside YouTube: its oEmbed answers 200 for it, and refuses one that is
 *  private, deleted or kept to YouTube. */
export async function embeddable(request: OEmbedRequest, video: string): Promise<boolean> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${video}`);
  return (await request.get(`https://www.youtube.com/oembed?format=json&url=${watch}`)).status() === 200;
}

/** What `firstRefusal` listens to: a Playwright `Page` has it. */
export interface Answers {
  on(event: 'response', listener: (answer: PlayerAnswer) => void): unknown;
}

/** Settles on the first answer of `page` that refuses to play to this network (`refusedToPlay`, with `playsElsewhere`
 *  from `embeddable`; a failed oEmbed counts as no). Listen from the page's start: YouTube asks for a video's player
 *  once and plays it again in the page without asking, so the refusal may come long before the player that shows it. */
export function firstRefusal(page: Answers, playsElsewhere: Promise<boolean>): Promise<true> {
  const elsewhere = playsElsewhere.catch(() => false);
  return new Promise((resolve) => {
    page.on('response', (answer) => {
      void elsewhere.then((plays) => refusedToPlay(answer, plays)).then((refused) => refused && resolve(true));
    });
  });
}

/** Whether `answer` is YouTube's player refusing to play to this network; «UNPLAYABLE» only of a video that
 *  `playsElsewhere` (`embeddable`). */
export async function refusedToPlay(answer: PlayerAnswer, playsElsewhere = false): Promise<boolean> {
  if (!answer.url().includes('/youtubei/v1/player')) return false;
  if (answer.status() === 403) return true;
  const body = (await answer.json().catch(() => undefined)) as { playabilityStatus?: { status?: unknown } } | undefined;
  const status = body?.playabilityStatus?.status;
  return status === 'LOGIN_REQUIRED' || (status === 'UNPLAYABLE' && playsElsewhere);
}
