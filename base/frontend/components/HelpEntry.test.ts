import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SessionMe } from '@erplora/ui/shell';
import type { RouteMeta } from 'vue-router';

import { EMPLOYEE, flush, help, mountBase } from '../__tests__/mount-base';
import { embedHubHome, forgetHubHome } from '../__tests__/hub-home';
import { helpOpen, openHelp } from '../lib/help';
import HelpEntry from './HelpEntry.vue';
import HelpWindow from './HelpWindow.vue';

afterEach(() => {
  vi.restoreAllMocks();
  forgetHubHome();
  helpOpen.value = false;
  document.body.innerHTML = '';
});

async function setup(app = 'table', locale: 'en' | 'es' = 'en', session: SessionMe = EMPLOYEE) {
  embedHubHome({ help_apps: ['table'] });
  return mountBase(HelpEntry, {
    path: `/${app}/floor-plan`, routes: [`/${app}/floor-plan`], app, locale, session,
    onApi: () => Response.json(help),
  });
}

async function setupPlatform(path: string, meta: RouteMeta, helpApps = ['base']) {
  embedHubHome({ help_apps: helpApps });
  return mountBase(HelpEntry, {
    path, routes: [path], meta,
    onApi: () => Response.json({ ...help, app: 'base', name: 'ERPlora' }),
  });
}

async function askForHelp(): Promise<void> {
  openHelp();
  await flush();
}

// The «?» that asks for it is base's piece of the topbar (HelpButton); the window lives here, beside the pane, so it
// outlives the bar's «⋮» on a narrow page and is one for every page Ionic keeps mounted.
describe('HelpEntry', () => {
  it('opens the window for the current app when the help is asked for', async () => {
    const m = await setup();
    expect(m.wrapper.getComponent(HelpWindow).props('open')).toBe(false);
    await askForHelp();
    expect(m.wrapper.getComponent(HelpWindow).props()).toMatchObject({ app: 'table', open: true });
    expect(m.net.api.some((call) => call.url.includes('/api/help?app=table'))).toBe(true);
  });

  it('has no window where the app has no help ready', async () => {
    const m = await setup('demo');
    await askForHelp();
    expect(m.wrapper.findComponent(HelpWindow).exists()).toBe(false);
  });

  it('has no window for whoever cannot read the help', async () => {
    const m = await setup('table', 'en', { ...EMPLOYEE, permissions: ['table.view'] });
    await askForHelp();
    expect(m.wrapper.findComponent(HelpWindow).exists()).toBe(false);
  });

  it('closes when the person goes to another module', async () => {
    const m = await setup();
    await askForHelp();
    await m.router.push('/');
    await flush();
    expect(helpOpen.value).toBe(false);
  });
});

describe('HelpEntry on the screens of the Hub itself', () => {
  it('opens the help of the platform on a screen of the platform that has help', async () => {
    const m = await setupPlatform('/settings', { auth: true, help: true });
    await askForHelp();
    expect(m.wrapper.getComponent(HelpWindow).props()).toMatchObject({ app: 'base', appName: 'ERPlora', open: true });
    expect(m.net.api.some((call) => call.url.includes('/api/help?app=base'))).toBe(true);
  });

  it('has no window on a screen of the platform without help', async () => {
    const m = await setupPlatform('/api-docs', { auth: true });
    expect(m.wrapper.findComponent(HelpWindow).exists()).toBe(false);
  });

  it('has no window while the platform has no help ready', async () => {
    const m = await setupPlatform('/settings', { auth: true, help: true }, ['table']);
    expect(m.wrapper.findComponent(HelpWindow).exists()).toBe(false);
  });
});
