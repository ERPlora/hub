// What «Usage and plan» says is tested in SystemUsage.test.ts and its siblings (SystemUsage.*.test.ts).
import { ANDROID_NOTIFICATIONS, AppPage, type ShellTab } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { flush, installedApp, leaveInstalledApp, mountBase } from '../__tests__/mount-base';
import FailedEvents from '../components/FailedEvents.vue';
import SystemLog from '../components/SystemLog.vue';
import SystemRelease from '../components/SystemRelease.vue';
import SystemReleaseNotes from '../components/SystemReleaseNotes.vue';
import SystemAppCards from '../components/SystemAppCards.vue';
import SystemDeviceNotices from '../components/SystemDeviceNotices.vue';
import SystemUsage from '../components/SystemUsage.vue';
import SystemPage from './SystemPage.vue';

// ── The tabs ────────────────────────────────────────────────────────────────────────────────────────────────

async function at(path: string, options: Parameters<typeof mountBase>[1] = {}) {
  const m = await mountBase(SystemPage, { path, routes: ['/system', '/settings'], ...options });
  await m.live();
  await flush();
  return m;
}

const tabIds = (m: Awaited<ReturnType<typeof at>>) =>
  (m.wrapper.getComponent(AppPage).props('tabs') as ShellTab[]).map((tab) => [`tab-${tab.id}`, tab.label]);

afterEach(() => leaveInstalledApp());

describe('SystemPage › its tabs', () => {
  it('who runs the business has four tabs, in their order', async () => {
    const m = await at('/system');
    expect(tabIds(m)).toEqual([
      ['tab-usage', 'Usage and plan'],
      ['tab-updates', 'Updates'],
      ['tab-events', 'Failed events'],
      ['tab-logs', 'Logs'],
    ]);
  });

  it('opens «Usage and plan», its own and nothing of the others', async () => {
    const m = await at('/system');
    expect(m.wrapper.findComponent(SystemUsage).exists()).toBe(true);
    expect(m.wrapper.findComponent(FailedEvents).exists()).toBe(false);
    expect(m.wrapper.findComponent(SystemLog).exists()).toBe(false);
  });

  it('«Usage and plan» has, below, the cards of the apps on (hub#683)', async () => {
    const owner = await at('/system');
    expect(owner.wrapper.findComponent(SystemAppCards).exists()).toBe(true);
    expect(owner.client.stream.subscriptions('base.system.cards')).toHaveLength(1);
    expect((await at('/system#events')).wrapper.findComponent(SystemAppCards).exists()).toBe(false);
  });

  it('«Usage and plan» has, in the app on Android, the notices of this device below the usage (BASE-F133)', async () => {
    installedApp('play', {
      'plugin:erplora-android|check_permissions': () => ({ [ANDROID_NOTIFICATIONS]: false }),
    });
    const owner = await at('/system');
    const usage = owner.wrapper.getComponent(SystemUsage).element;
    const notices = owner.find('system-device-notices').element;
    expect(usage.compareDocumentPosition(notices) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((await at('/system#updates')).wrapper.findComponent(SystemDeviceNotices).exists()).toBe(false);
  });

  it.each(['#resources', '#plan'])('the old address %s opens «Usage and plan»', async (hash) => {
    const m = await at(`/system${hash}`);
    expect(m.wrapper.findComponent(SystemUsage).exists()).toBe(true);
  });

  it('opens the tab of the address', async () => {
    expect((await at('/system#events')).wrapper.findComponent(FailedEvents).exists()).toBe(true);
    expect((await at('/system#logs')).wrapper.findComponent(SystemLog).exists()).toBe(true);
  });

  it('a tab chosen goes to the address, replacing it (Back leaves System)', async () => {
    const m = await at('/system');
    const segment = m.wrapper.find('ion-segment');
    segment.element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'events' } }));
    await flush();
    expect(m.router.currentRoute.value.hash).toBe('#events');
    expect(m.wrapper.findComponent(FailedEvents).exists()).toBe(true);
  });

  it('Updates says the hub updates itself, with its version', async () => {
    const owner = await at('/system#updates');
    expect(owner.wrapper.find('[data-testid="system-updates"] h2').text()).toBe('What we have updated');
    expect(owner.wrapper.text()).toContain('This hub updates itself when we publish a new version');
    expect(owner.wrapper.findComponent(SystemRelease).exists()).toBe(true);
  });

  it('Updates lists what is new below the version and its date', async () => {
    const owner = await at('/system#updates');
    const release = owner.wrapper.getComponent(SystemRelease).element;
    const notes = owner.wrapper.getComponent(SystemReleaseNotes).element;
    expect(release.compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(owner.find('system-updates').element.contains(notes)).toBe(true);
    expect((await at('/system')).wrapper.findComponent(SystemReleaseNotes).exists()).toBe(false);
  });

  it('the old backups tab goes to Settings › Data', async () => {
    const m = await at('/system#backups');
    expect([m.router.currentRoute.value.path, m.router.currentRoute.value.hash]).toEqual(['/settings', '#data']);
  });
});
