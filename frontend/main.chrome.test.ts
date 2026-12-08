// base's chrome and, on a page that opens on the Home, the components of its board's panels mount with the screen:
// they load on demand, but the hub mounts only once they are here. The apps followed beside the pane (background) and
// those panels read a live query: mounted after the screen, it came more than 150 ms after its queries on a slow
// device, and the one live stream was cut and opened again with it (tests/e2e/base-home.live.spec.ts, «when base's
// chrome arrives late» and «when its panels' own components arrive late»). Its own file: the modules are held from the
// first import of main.ts, which boots on import.
import { describe, expect, it, vi } from 'vitest';
import { createApp, h } from 'vue';

const { chrome, panel } = vi.hoisted(() => {
  const held = () => {
    let arrive!: () => void;
    const late = new Promise<void>((resolve) => (arrive = resolve));
    return { late, arrive: () => arrive() };
  };
  return { chrome: held(), panel: held() };
});

vi.mock('@erplora/ui/shell', async (importOriginal) => (await import('./__tests__/main-boot')).shellModule(importOriginal));
vi.mock('@erplora/ui/sdk', async (importOriginal) => (await import('./__tests__/main-boot')).sdkModule(importOriginal));
// Each piece a stub of its own (`__esModule`: Vue takes `default` from a module it recognises; Vitest's mock is not
// tagged `Module`). The one beside the pane is held until the test lets it arrive; the menu's foot («Upgrade plan»,
// «Manage on erplora.com») never loads (a chunk the network lost): the piece's own load reports it at render.
vi.mock('../base/frontend/components/TopbarChrome.vue', () => ({ __esModule: true, default: { render: () => null } }));
vi.mock('../base/frontend/components/BackgroundChrome.vue', async () => {
  await chrome.late;
  return { __esModule: true, default: { render: () => h('span', { 'data-testid': 'background-chrome' }) } };
});
vi.mock('../base/frontend/components/SidebarFooter.vue', () => {
  throw new Error('chunk lost');
});
// The Home's «Income this month», on the board by default: held until the test lets it arrive.
vi.mock('../apps/invoice/frontend/components/RevenuePanel.vue', async () => {
  await panel.late;
  return { __esModule: true, default: { render: () => null } };
});

import { createShell } from '@erplora/ui/shell';

import { widget } from '../base/frontend/__tests__/home-fixtures';
import { memoryStorage } from '../base/frontend/__tests__/mount-base';
import { useHubActionNotices } from '../base/frontend/lib/action-notices';
import { appComponent, loadedComponent } from '../base/frontend/lib/app-components';
import { embedPage, shellFakes } from './__tests__/main-boot';

const { app, router } = shellFakes();

// Importing main.ts boots it, with the file: out of any test's or hook's clock, which its module graph (Ionic, every
// component, every app's routes and catalogues) outlasted on a loaded machine (a 10 s hook at load ~22).
// The page opens on the Home, with a browser that chose no panels yet: the board shows the catalogue's defaults.
vi.stubGlobal('localStorage', memoryStorage());
embedPage();
const catalogue = document.createElement('script');
catalogue.id = 'widget-list';
catalogue.type = 'application/json';
catalogue.textContent = JSON.stringify({
  widgets: [widget('demo.open_items', { default: true }), widget('invoice.revenue', { default: true, component: 'RevenuePanel', operation: null })],
});
document.body.append(catalogue);
vi.mocked(createShell).mockResolvedValue({ app, router } as never);
const main = await import('./main');

describe("main.ts — base's chrome and the Home's panels mount with the screen", () => {
  it('mounts #app only once the pieces of the chrome and the components of the panels have loaded, and a piece that fails to load does not keep it from mounting', async () => {
    await vi.waitFor(() => expect(router.isReady).toHaveBeenCalled());
    // The router is ready and the other pieces are here: the one beside the pane is still on its way.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(app.mount).not.toHaveBeenCalled();

    chrome.arrive();
    // The chrome is here: the panel's component is still on its way.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(app.mount).not.toHaveBeenCalled();

    panel.arrive();
    await vi.waitFor(() => expect(app.mount).toHaveBeenCalledExactlyOnceWith('#app'));

    // Mounted, the piece paints in the same render as the screen around it, with no task in between: a module
    // imported again would resolve in a later one, after the screen's stream opened.
    const host = document.createElement('div');
    createApp({ render: () => h(main.CHROME.background!) }).mount(host);
    expect(host.querySelector('[data-testid="background-chrome"]')).not.toBeNull();
    // So does the panel's component: the board is handed the component itself, not one that loads at render.
    const revenue = loadedComponent(appComponent('invoice', 'RevenuePanel'), () => undefined);
    expect(revenue).not.toBeNull();
    expect(revenue).not.toHaveProperty('__asyncLoader');
  });

  it("hands the shell the hub's notices: the bell, its arrivals and its panel are the shell's", () => {
    expect(vi.mocked(createShell).mock.calls[0][0].actionNotices).toBe(useHubActionNotices);
  });
});
