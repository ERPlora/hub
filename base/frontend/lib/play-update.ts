// A new version of the Google Play copy (BASE-F139). The installed app asks Google Play, with its own in-app updates
// in flexible mode: whether there is one, its window to download it while the till keeps selling, and the restart
// that installs it. Only the Google Play copy asks; a browser and every other copy stay at `none`, and so does an app
// older than these commands, in silence.
import { isOlderAppRefusal, nativeBridge } from '@erplora/ui/shell';
import { readonly, ref, watch, type Ref } from 'vue';

import { appDistribution } from './app-distribution';

export type PlayUpdateState = 'none' | 'available' | 'downloading' | 'ready';

export interface PlayUpdate {
  readonly state: PlayUpdateState;
  /** The new version (`1.1.44`); `null` with `none`. */
  readonly version: string | null;
}

export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
export const CHECK_DOWNLOADING_MS = 30 * 1000;

const PLAY = 'play';
const NONE: PlayUpdate = { state: 'none', version: null };
const NEWS: readonly string[] = ['available', 'downloading', 'ready'];

interface Watcher {
  readonly update: Ref<PlayUpdate>;
  check(): Promise<void>;
  stop(): void;
}

let watcher: Watcher | undefined;

function readAnswer(answer: unknown): PlayUpdate {
  const { state, version } = (answer ?? {}) as { state?: unknown; version?: unknown };
  if (typeof state !== 'string' || !NEWS.includes(state) || typeof version !== 'string') return NONE;
  return { state: state as PlayUpdateState, version };
}

function watchGooglePlay(win: object): Watcher {
  const update = ref<PlayUpdate>(NONE);
  const bridge = nativeBridge(win);
  if (!bridge) return { update, check: async () => {}, stop: () => {} };
  const { invoke } = bridge;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function check(): Promise<void> {
    clearTimeout(timer);
    try {
      update.value = readAnswer(await invoke('erplora_play_update'));
    } catch (error) {
      if (!isOlderAppRefusal(error)) console.error('hub: erplora_play_update failed', error);
      update.value = NONE;
    }
    timer = setTimeout(check, update.value.state === 'downloading' ? CHECK_DOWNLOADING_MS : CHECK_EVERY_MS);
  }

  const onForeground = () => {
    if (document.visibilityState === 'visible') void check();
  };
  const stopWaiting = watch(
    appDistribution(win),
    (copy) => {
      if (copy !== PLAY) return;
      document.addEventListener('visibilitychange', onForeground);
      void check();
    },
    { immediate: true },
  );
  return {
    update,
    check,
    stop() {
      stopWaiting();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onForeground);
    },
  };
}

/** What Google Play says about a new version of this copy, kept up to date; shared by every screen of this page. */
export function playUpdate(win: object = window): Readonly<Ref<PlayUpdate>> {
  watcher ??= watchGooglePlay(win);
  return readonly(watcher.update);
}

/** Google Play's window for the new version: `true` once the person accepted the download, which then goes on while
 *  the app is in use. Rejects with the app's refusal (`play_update_failed`). */
export async function startPlayUpdate(win: object = window): Promise<boolean> {
  const answer = (await nativeBridge(win)?.invoke('erplora_play_update_start')) as { accepted?: unknown } | undefined;
  await watcher?.check();
  return answer?.accepted === true;
}

/** Google Play installs the downloaded version and opens the app again in it. Rejects with the app's refusal. */
export async function restartForPlayUpdate(win: object = window): Promise<void> {
  await nativeBridge(win)?.invoke('erplora_play_update_restart');
}

/** Stops asking and forgets the answer (tests). */
export function forgetPlayUpdate(): void {
  watcher?.stop();
  watcher = undefined;
}
