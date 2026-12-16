// A new version of the Google Play copy as a notice of the bell (BASE-F139): an action that stays true until it is done,
// for whoever runs the business. The bell holds it, and it arrives as a card only while nobody is charging. It is
// downloaded when the person asks and installed only when they restart: never in the middle of a sale.
import { type ActionNotice, toastError, useSession } from '@erplora/ui/shell';
import { computed, type ComputedRef } from 'vue';

import { useBaseI18n } from './i18n';
import { playUpdate, restartForPlayUpdate, startPlayUpdate } from './play-update';

const ADMINISTER_HUB = 'base.administer_hub';

export function usePlayUpdateNotice(win: object = window): ComputedRef<ActionNotice | undefined> {
  const { t } = useBaseI18n();
  const session = useSession();
  const update = playUpdate(win);

  const told = (ask: (win: object) => Promise<unknown>) => async () => {
    try {
      await ask(win);
    } catch (error) {
      console.error('hub: Google Play could not update the app', error);
      toastError(t('base.playUpdate.failed'));
    }
  };
  const start = told(startPlayUpdate);
  const restart = told(restartForPlayUpdate);

  return computed(() => {
    const { state, version } = update.value;
    if (state === 'none' || !session.can(ADMINISTER_HUB)) return undefined;
    const title = t(`base.playUpdate.${state}.title`, { version });
    const said = { severity: 'info' as const, label: title, title, body: t(`base.playUpdate.${state}.body`) };
    if (state === 'ready') {
      return {
        id: 'base.play_update.ready',
        icon: 'ion:refresh-outline',
        ...said,
        action: { label: t('base.playUpdate.ready.action'), run: restart },
      };
    }
    const download = state === 'available' ? { action: { label: t('base.playUpdate.available.action'), run: start } } : {};
    return { id: 'base.play_update', icon: 'ion:download-outline', ...said, ...download };
  });
}
