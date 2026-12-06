// The help's «?» of the screen in view (BASE-F115), part of base's piece of the topbar: an icon-only named button
// where the screen has help ready for this person, and nothing elsewhere. It only asks for the help: the window lives
// beside the pane (HelpEntry).
import { afterEach, describe, expect, it } from 'vitest';

import type { SessionMe } from '@erplora/ui/shell';
import type { RouteMeta } from 'vue-router';

import { accessibleName, EMPLOYEE, flush, mountBase } from '../__tests__/mount-base';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { helpOpen } from '../lib/help';
import HelpButton from './HelpButton.vue';

afterEach(() => {
  forgetHubHome();
  helpOpen.value = false;
  document.body.innerHTML = '';
});

async function onApp(app = 'table', locale: 'en' | 'es' = 'en', session: SessionMe = EMPLOYEE) {
  embedHubHome({ help_apps: ['table'] });
  return mountBase(HelpButton, { path: `/${app}/floor-plan`, routes: [`/${app}/floor-plan`], app, locale, session });
}

async function onPlatform(path: string, meta: RouteMeta, helpApps = ['base'], locale: 'en' | 'es' = 'en') {
  embedHubHome({ help_apps: helpApps });
  return mountBase(HelpButton, { path, routes: [path], meta, locale });
}

const button = (m: Awaited<ReturnType<typeof onApp>>) => m.wrapper.find('[data-testid="help-button"]');

describe('HelpButton', () => {
  it('is an icon-only named button only where the current app has help', async () => {
    const ready = await onApp('table');
    const element = button(ready).element as HTMLElement;
    expect(accessibleName(element)).toBe('Help');
    expect(element.getAttribute('title')).toBe('Help');
    expect(element.querySelector('ion-icon')?.getAttribute('name')).toBe('help-circle-outline');
    expect(element.textContent?.trim()).toBe('');
    ready.wrapper.unmount();

    const notReady = await onApp('demo');
    expect(button(notReady).exists()).toBe(false);
  });

  it('uses the default Ionic topbar colour like the assistant button', async () => {
    const m = await onApp();
    expect(button(m).attributes('fill')).toBeUndefined();
  });

  it('uses the Spanish accessible name', async () => {
    const m = await onApp('table', 'es');
    expect(accessibleName(button(m).element as HTMLElement)).toBe('Ayuda');
  });

  it('is not there for whoever cannot read the help', async () => {
    const m = await onApp('table', 'en', { ...EMPLOYEE, permissions: ['table.view'] });
    expect(button(m).exists()).toBe(false);
  });

  it('says it opens a window and asks for the help of the screen in view', async () => {
    const m = await onApp();
    const element = button(m).element as HTMLElement;
    // Ionic hands the host's aria attributes to its inner button, where a screen reader reads them.
    const native = element.shadowRoot?.querySelector('button') ?? element;
    expect(native.getAttribute('aria-haspopup')).toBe('dialog');
    await button(m).trigger('click');
    await flush();
    expect(helpOpen.value).toBe(true);
  });
});

describe('HelpButton on the screens of the Hub itself', () => {
  it('is on a screen of the platform that has help', async () => {
    const m = await onPlatform('/settings', { auth: true, help: true });
    expect(button(m).exists()).toBe(true);
  });

  it('is not on a screen of the platform without help', async () => {
    const m = await onPlatform('/api-docs', { auth: true });
    expect(button(m).exists()).toBe(false);
  });

  it('is not there while the platform has no help ready', async () => {
    const m = await onPlatform('/settings', { auth: true, help: true }, ['table']);
    expect(button(m).exists()).toBe(false);
  });

  it('uses the Spanish accessible name', async () => {
    const m = await onPlatform('/settings', { auth: true, help: true }, ['base'], 'es');
    expect(accessibleName(button(m).element as HTMLElement)).toBe('Ayuda');
  });
});
