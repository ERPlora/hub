import { describe, expect, it } from 'vitest';

import { refusedToPlay, type PlayerAnswer } from './youtube-refusal';

const PLAYER = 'https://www.youtube-nocookie.com/youtubei/v1/player?prettyPrint=false';

function answer(url: string, status: number, body: unknown): PlayerAnswer {
  return {
    url: () => url,
    status: () => status,
    json: () => (body instanceof Error ? Promise.reject(body) : Promise.resolve(body)),
  };
}

describe('refusedToPlay', () => {
  it('reads a 403 of the player as a refusal', async () => {
    expect(await refusedToPlay(answer(PLAYER, 403, null))).toBe(true);
  });

  it('reads the player\'s «Sign in to confirm you\'re not a bot» as a refusal', async () => {
    const botCheck = { playabilityStatus: { status: 'LOGIN_REQUIRED', reason: "Sign in to confirm you're not a bot" } };
    expect(await refusedToPlay(answer(PLAYER, 200, botCheck))).toBe(true);
  });

  it('does not read a video that cannot play anywhere as a refusal: a deleted or unembeddable video must fail the spec', async () => {
    const deleted = { playabilityStatus: { status: 'ERROR', reason: 'Video unavailable' } };
    const unembeddable = { playabilityStatus: { status: 'UNPLAYABLE', reason: 'Playback on other websites has been disabled' } };
    expect(await refusedToPlay(answer(PLAYER, 200, deleted))).toBe(false);
    expect(await refusedToPlay(answer(PLAYER, 200, unembeddable))).toBe(false);
  });

  it('reads a video that plays as no refusal', async () => {
    expect(await refusedToPlay(answer(PLAYER, 200, { playabilityStatus: { status: 'OK' } }))).toBe(false);
  });

  it('says nothing of an answer it cannot read: what the page shows decides', async () => {
    expect(await refusedToPlay(answer(PLAYER, 200, new SyntaxError('Unexpected end of JSON input')))).toBe(false);
    expect(await refusedToPlay(answer(PLAYER, 200, { responseContext: {} }))).toBe(false);
  });

  it('looks only at the player: another request of YouTube, refused or not, is not the video', async () => {
    const next = 'https://www.youtube-nocookie.com/youtubei/v1/next?prettyPrint=false';
    expect(await refusedToPlay(answer(next, 403, null))).toBe(false);
    expect(await refusedToPlay(answer(next, 200, { playabilityStatus: { status: 'LOGIN_REQUIRED' } }))).toBe(false);
  });
});
