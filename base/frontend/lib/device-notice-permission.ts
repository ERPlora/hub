// Whether this device lets the installed app notify, and the two ways back once it does not (ERPlora/app HUB_APP-F08):
// asking Android again, which shows its dialog only while Android still allows it, or opening the app's own page in
// the system settings, the only place left after two refusals. Only an Android 13 or later has the permission: on a
// browser, a computer or an older Android there is nothing to turn on, which reads as «does not apply», never «off».
import { ANDROID_NOTIFICATIONS, nativeBridge } from '@erplora/ui/shell';
import { ref } from 'vue';

export type NoticeState = 'on' | 'off';

/**
 * Counts the times this page saw the notices go from off to on. The app keeps listening with the screen off only
 * while they are on, and decides it when the listening starts: `DeviceNotices` starts it again on each count.
 */
export const noticesTurnedOn = ref(0);

const CHECK = 'plugin:erplora-android|check_permissions';
const REQUEST = 'plugin:erplora-android|request_permissions';
const SETTINGS = 'plugin:erplora-android|open_app_settings';

/** What Android says now, or `null` where it does not apply or the app does not answer this page. */
export async function readNotices(win: object = window): Promise<NoticeState | null> {
  const bridge = nativeBridge(win);
  if (!bridge) return null;
  try {
    const status = (await bridge.invoke(CHECK)) as Record<string, unknown> | null;
    const granted = status?.[ANDROID_NOTIFICATIONS];
    return typeof granted === 'boolean' ? (granted ? 'on' : 'off') : null;
  } catch {
    return null;
  }
}

/** Asks Android to let the app notify and answers what it says afterwards: a no, or no dialog at all, stays off. */
export async function askForNotices(win: object = window): Promise<NoticeState | null> {
  const bridge = nativeBridge(win);
  if (!bridge) return null;
  try {
    await bridge.invoke(REQUEST, { permissions: [ANDROID_NOTIFICATIONS] });
  } catch (error) {
    console.warn('base: Android could not be asked for the notices', error);
  }
  return readNotices(win);
}

/** Opens the app's page in the system settings; `false` on a device without it or an app older than the command. */
export async function openAppSettings(win: object = window): Promise<boolean> {
  const bridge = nativeBridge(win);
  if (!bridge) return false;
  try {
    await bridge.invoke(SETTINGS);
    return true;
  } catch (error) {
    console.warn('base: the app could not open its system settings', error);
    return false;
  }
}
