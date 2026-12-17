import { describe, expect, it } from 'vitest';

import { embeddable, firstRefusal, refusedToPlay, type PlayerAnswer } from './youtube-refusal';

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

  it("reads «unplayable» as a refusal of this network only for a video that plays outside YouTube elsewhere", async () => {
    const unplayable = { playabilityStatus: { status: 'UNPLAYABLE', reason: 'El vídeo no está disponible' } };
    expect(await refusedToPlay(answer(PLAYER, 200, unplayable), true)).toBe(true);
    expect(await refusedToPlay(answer(PLAYER, 200, unplayable), false)).toBe(false);
    const deleted = { playabilityStatus: { status: 'ERROR', reason: 'Video unavailable' } };
    expect(await refusedToPlay(answer(PLAYER, 200, deleted), true)).toBe(false);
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

describe('firstRefusal', () => {
  /** A page that hands each answer it gets to whoever listens, as a Playwright `Page` does. */
  function pageOfAnswers() {
    const listeners: Array<(answer: PlayerAnswer) => void> = [];
    return {
      on: (_event: 'response', listener: (answer: PlayerAnswer) => void) => listeners.push(listener),
      gets: (answer: PlayerAnswer) => listeners.forEach((listener) => listener(answer)),
    };
  }
  const botCheck = { playabilityStatus: { status: 'LOGIN_REQUIRED', reason: "Sign in to confirm you're not a bot" } };
  /** Whether `promise` settled once what the answers set going has run. */
  async function settledYet(promise: Promise<unknown>): Promise<boolean> {
    let settled = false;
    void promise.then(() => (settled = true));
    await new Promise((done) => setTimeout(done, 0));
    return settled;
  }

  it('settles on a refusal the page got long before it is asked: YouTube does not ask for a player it already gave', async () => {
    const page = pageOfAnswers();
    const refused = firstRefusal(page, Promise.resolve(true));
    page.gets(answer(PLAYER, 200, botCheck));
    page.gets(answer(PLAYER.replace('player', 'next'), 200, {}));
    expect(await settledYet(refused)).toBe(true);
    await expect(refused).resolves.toBe(true);
  });

  it('stays unsettled while every answer of the player plays: the link of the player decides then', async () => {
    const page = pageOfAnswers();
    const refused = firstRefusal(page, Promise.resolve(true));
    page.gets(answer(PLAYER, 200, { playabilityStatus: { status: 'OK' } }));
    expect(await settledYet(refused)).toBe(false);
  });

  it('reads «unplayable» as a refusal only once oEmbed says the video plays elsewhere, and a failed oEmbed as not', async () => {
    const unplayable = { playabilityStatus: { status: 'UNPLAYABLE', reason: 'El vídeo no está disponible' } };
    const elsewhere = pageOfAnswers();
    const refusedElsewhere = firstRefusal(elsewhere, Promise.resolve(true));
    elsewhere.gets(answer(PLAYER, 200, unplayable));
    expect(await settledYet(refusedElsewhere)).toBe(true);
    const unknown = pageOfAnswers();
    const refusedUnknown = firstRefusal(unknown, Promise.reject(new Error('oEmbed did not answer')));
    unknown.gets(answer(PLAYER, 200, unplayable));
    expect(await settledYet(refusedUnknown)).toBe(false);
  });
});

describe('embeddable', () => {
  /** YouTube's oEmbed answering `status`; the addresses asked are kept. */
  function oembed(status: number) {
    const asked: string[] = [];
    return { asked, request: { get: async (url: string) => (asked.push(url), { status: () => status }) } };
  }

  it("asks YouTube's oEmbed for the video and reads its 200 as a public video that may play outside YouTube", async () => {
    const { asked, request } = oembed(200);
    expect(await embeddable(request, 'dIppfjMEKWo')).toBe(true);
    expect(asked).toEqual(['https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdIppfjMEKWo']);
  });

  it('reads its refusal as a video private, deleted or kept to YouTube', async () => {
    expect(await embeddable(oembed(401).request, 'x')).toBe(false);
    expect(await embeddable(oembed(404).request, 'x')).toBe(false);
  });
});
