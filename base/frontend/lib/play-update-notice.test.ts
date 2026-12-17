// The notice of a new version of the Google Play copy, in the bell, for whoever runs the business.
import { type ActionNotice, resolveIcon, toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';
import { type ComputedRef, defineComponent, h } from 'vue';

import { EMPLOYEE, flush, installedApp, leaveInstalledApp, mountBase } from '../__tests__/mount-base';
import { usePlayUpdateNotice } from './play-update-notice';

let notice: ComputedRef<ActionNotice | undefined>;
const Host = defineComponent({
  setup() {
    notice = usePlayUpdateNotice();
    return () => h('div');
  },
});

const AVAILABLE = { state: 'available', version: '1.1.44' };
const DOWNLOADING = { state: 'downloading', version: '1.1.44' };
const READY = { state: 'ready', version: '1.1.44' };

async function show(update: object, options: { locale?: 'en' | 'es'; employee?: boolean; answers?: Record<string, () => unknown> } = {}) {
  const invoke = installedApp('play', { erplora_play_update: () => update, ...options.answers });
  await mountBase(Host, { locale: options.locale ?? 'es', ...(options.employee ? { session: EMPLOYEE } : {}) });
  await flush();
  return invoke;
}

/** Presses the notice's button, as the bell does. */
async function press() {
  const run = notice.value?.action?.run;
  if (!run) throw new Error('the notice has no button that runs');
  await run();
  await flush();
}

afterEach(() => {
  leaveInstalledApp();
  document.body.innerHTML = '';
});

describe('usePlayUpdateNotice', () => {
  it('a new version is offered to whoever runs the business, with its number and the button to download it', async () => {
    await show(AVAILABLE);
    expect(notice.value).toEqual({
      id: 'base.play_update',
      severity: 'info',
      icon: 'ion:download-outline',
      label: 'Nueva versión de ERPlora: 1.1.44',
      title: 'Nueva versión de ERPlora: 1.1.44',
      body: 'Se descarga mientras sigues trabajando y se instala cuando reinicies la aplicación.',
      action: { label: 'Actualizar', run: expect.any(Function) },
    });
  });

  it('says it in English too', async () => {
    await show(AVAILABLE, { locale: 'en' });
    expect(notice.value?.title).toBe('New version of ERPlora: 1.1.44');
    expect(notice.value?.body).toBe('It downloads while you keep working and installs when you restart the app.');
    expect(notice.value?.action?.label).toBe('Update');
  });

  it('whoever does not run the business is not told', async () => {
    await show(AVAILABLE, { employee: true });
    expect(notice.value).toBeUndefined();
  });

  it.each([AVAILABLE, DOWNLOADING, READY])('the icon of the notice is one the app carries ($state)', async (update) => {
    await show(update);
    expect(resolveIcon(notice.value?.icon ?? '')).toBeDefined();
  });

  it('with no new version there is no notice', async () => {
    await show({ state: 'none' });
    expect(notice.value).toBeUndefined();
  });

  it('the button opens Google Play’s window', async () => {
    const invoke = await show(AVAILABLE, { answers: { erplora_play_update_start: () => ({ accepted: true }) } });
    await press();
    expect(invoke).toHaveBeenCalledWith('erplora_play_update_start');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('when Google Play cannot update, the person is told', async () => {
    const refused = () => {
      throw new Error('play_update_failed');
    };
    await show(AVAILABLE, { answers: { erplora_play_update_start: refused } });
    await press();
    expect(toastError).toHaveBeenCalledWith('Google Play no ha podido actualizar ERPlora. Inténtalo más tarde.');
  });

  it('while it downloads the notice says so, with nothing to press', async () => {
    await show(DOWNLOADING);
    expect(notice.value).toEqual({
      id: 'base.play_update',
      severity: 'info',
      icon: 'ion:download-outline',
      label: 'Descargando ERPlora 1.1.44',
      title: 'Descargando ERPlora 1.1.44',
      body: 'Puedes seguir trabajando. Cuando termine, podrás reiniciar la aplicación para instalarla.',
    });
  });

  it('a downloaded version arrives as a new notice, with the button that restarts the app into it', async () => {
    const invoke = await show(READY, { answers: { erplora_play_update_restart: () => undefined } });
    expect(notice.value).toEqual({
      id: 'base.play_update.ready',
      severity: 'info',
      icon: 'ion:refresh-outline',
      label: 'ERPlora 1.1.44 está lista para instalarse',
      title: 'ERPlora 1.1.44 está lista para instalarse',
      body: 'Reinicia la aplicación cuando no estés atendiendo a nadie.',
      action: { label: 'Reiniciar', run: expect.any(Function) },
    });
    await press();
    expect(invoke).toHaveBeenCalledWith('erplora_play_update_restart');
  });

  it('a restart Google Play refuses is told as well', async () => {
    const refused = () => {
      throw new Error('play_update_failed');
    };
    await show(READY, { answers: { erplora_play_update_restart: refused } });
    await press();
    expect(toastError).toHaveBeenCalledWith('Google Play no ha podido actualizar ERPlora. Inténtalo más tarde.');
  });
});
