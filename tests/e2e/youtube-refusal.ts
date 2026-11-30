// From a data centre's network, as the CI's runners, YouTube may refuse to play its videos: its player's answer is a
// 403, or a 200 whose `playabilityStatus` is not «OK», the «Sign in to confirm you're not a bot» screen among them.
// Only YouTube can lift that, so a spec that needs the video to play has nothing to try there.
import type { Response } from '@playwright/test';

/** What `refusedToPlay` reads of an answer: a Playwright `Response` has it. */
export type PlayerAnswer = Pick<Response, 'url' | 'status' | 'json'>;

/** Whether `answer` is YouTube's player refusing to play to this network. */
export async function refusedToPlay(answer: PlayerAnswer): Promise<boolean> {
  if (!answer.url().includes('/youtubei/v1/player')) return false;
  if (answer.status() === 403) return true;
  const body = (await answer.json().catch(() => undefined)) as { playabilityStatus?: { status?: unknown } } | undefined;
  const status = body?.playabilityStatus?.status;
  return status !== undefined && status !== 'OK';
}
