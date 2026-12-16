// What the Google Play copy says about a new version, and how often it is asked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetAppDistribution } from './app-distribution';
import {
  CHECK_DOWNLOADING_MS,
  CHECK_EVERY_MS,
  forgetPlayUpdate,
  playUpdate,
  restartForPlayUpdate,
  startPlayUpdate,
} from './play-update';

type Invoke = (command: string, args?: unknown) => Promise<unknown>;

/** The installed app from `distribution`, answering each command with the next of its answers (the last repeats). */
function installed(distribution: string, answers: Record<string, unknown[]> = {}) {
  const invoke = vi.fn<Invoke>(async (command) => {
    if (command === 'device_context') return { id: 'd1', distribution };
    const queue = answers[command] ?? [];
    const answer = queue.length > 1 ? queue.shift() : queue[0];
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { win: { __TAURI__: { core: { invoke } } }, invoke };
}

const asked = (invoke: ReturnType<typeof installed>['invoke'], command: string) =>
  invoke.mock.calls.filter(([called]) => called === command).length;

const AVAILABLE = { state: 'available', version: '1.1.44' };
const DOWNLOADING = { state: 'downloading', version: '1.1.44' };
const READY = { state: 'ready', version: '1.1.44' };

function visible(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  forgetPlayUpdate();
  forgetAppDistribution();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('playUpdate', () => {
  it('a browser has no Google Play to ask', () => {
    expect(playUpdate({}).value).toEqual({ state: 'none', version: null });
  });

  it.each(['direct', 'msstore'])('the %s copy never asks Google Play', async (distribution) => {
    const { win, invoke } = installed(distribution, { erplora_play_update: [AVAILABLE] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS);
    expect(asked(invoke, 'erplora_play_update')).toBe(0);
    expect(update.value).toEqual({ state: 'none', version: null });
  });

  it('the Google Play copy asks at once and says what Google Play says', async () => {
    const { win, invoke } = installed('play', { erplora_play_update: [AVAILABLE] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked(invoke, 'erplora_play_update')).toBe(1);
    expect(update.value).toEqual(AVAILABLE);
  });

  it('asks once per page: every screen shares the answer', async () => {
    const { win, invoke } = installed('play', { erplora_play_update: [AVAILABLE] });
    playUpdate(win);
    const later = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    expect(asked(invoke, 'erplora_play_update')).toBe(1);
    expect(later.value).toEqual(AVAILABLE);
  });

  it('asks again every 6 hours', async () => {
    const { win, invoke } = installed('play', { erplora_play_update: [{ state: 'none' }, AVAILABLE] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS - 1);
    expect(asked(invoke, 'erplora_play_update')).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(asked(invoke, 'erplora_play_update')).toBe(2);
    expect(update.value).toEqual(AVAILABLE);
  });

  it('while Google Play downloads, asks every 30 seconds until the version is ready', async () => {
    const { win, invoke } = installed('play', { erplora_play_update: [DOWNLOADING, READY] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(CHECK_DOWNLOADING_MS);
    expect(asked(invoke, 'erplora_play_update')).toBe(2);
    expect(update.value).toEqual(READY);
    await vi.advanceTimersByTimeAsync(CHECK_DOWNLOADING_MS);
    expect(asked(invoke, 'erplora_play_update')).toBe(2);
  });

  it('asks again each time the app comes back to the foreground', async () => {
    const { win, invoke } = installed('play', { erplora_play_update: [{ state: 'none' }, READY] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    visible('hidden');
    await vi.advanceTimersByTimeAsync(0);
    expect(asked(invoke, 'erplora_play_update')).toBe(1);
    visible('visible');
    await vi.advanceTimersByTimeAsync(0);
    expect(asked(invoke, 'erplora_play_update')).toBe(2);
    expect(update.value).toEqual(READY);
  });

  it('an app older than the question, or an answer it cannot read, says nothing and keeps asking', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const older = new Error('Command erplora_play_update not found');
    const { win, invoke } = installed('play', { erplora_play_update: [older, { state: 'available' }, AVAILABLE] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    expect(update.value).toEqual({ state: 'none', version: null });
    expect(error).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS);
    expect(update.value).toEqual({ state: 'none', version: null });
    await vi.advanceTimersByTimeAsync(CHECK_EVERY_MS);
    expect(asked(invoke, 'erplora_play_update')).toBe(3);
    expect(update.value).toEqual(AVAILABLE);
  });

  it('a refusal of the app itself is logged and nothing is said', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { win } = installed('play', { erplora_play_update: [new Error('not_the_linked_hub')] });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    expect(update.value).toEqual({ state: 'none', version: null });
    expect(error).toHaveBeenCalled();
  });
});

describe('startPlayUpdate and restartForPlayUpdate', () => {
  it('once the person accepts in Google Play’s window, it asks again at once: the download has begun', async () => {
    const { win, invoke } = installed('play', {
      erplora_play_update: [AVAILABLE, DOWNLOADING],
      erplora_play_update_start: [{ accepted: true }],
    });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    await expect(startPlayUpdate(win)).resolves.toBe(true);
    expect(asked(invoke, 'erplora_play_update_start')).toBe(1);
    expect(update.value).toEqual(DOWNLOADING);
  });

  it('when the person closes Google Play’s window, the version is still offered', async () => {
    const { win } = installed('play', {
      erplora_play_update: [AVAILABLE],
      erplora_play_update_start: [{ accepted: false }],
    });
    const update = playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    await expect(startPlayUpdate(win)).resolves.toBe(false);
    expect(update.value).toEqual(AVAILABLE);
  });

  it('what Google Play refuses reaches the caller', async () => {
    const { win, invoke } = installed('play', {
      erplora_play_update: [READY],
      erplora_play_update_start: [new Error('play_update_failed')],
      erplora_play_update_restart: [new Error('play_update_failed')],
    });
    playUpdate(win);
    await vi.advanceTimersByTimeAsync(0);
    await expect(startPlayUpdate(win)).rejects.toThrow('play_update_failed');
    await expect(restartForPlayUpdate(win)).rejects.toThrow('play_update_failed');
    expect(asked(invoke, 'erplora_play_update_restart')).toBe(1);
  });
});
