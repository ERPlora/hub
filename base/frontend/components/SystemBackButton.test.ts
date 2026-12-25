// BASE-F05: base takes the installed app's Back button beside the pane (`chrome.background`) while a
// person is signed in. Its layers are pinned in `lib/system-back.test.ts`; here, the wiring: on the root of an app a
// press goes Home the way the menu's «Home» does, on Home it leaves the app, and the button is let go when the person
// signs out (the component goes); in a browser no button is registered. With the assistant's panel open a press only
// closes it: the panel is no Ionic overlay, so nothing else would (BASE-F92). The browser's Back does the same on a phone.
import { createAssistant, installAssistant, useAssistant } from '@erplora/ui/components';
import { askSystemBack, BACK_LAYER_EVENT } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { fakeMedia } from '../__tests__/fake-media';
import { flush, memoryStorage, mountBase } from '../__tests__/mount-base';
import BackgroundChrome from './BackgroundChrome.vue';
import SystemBackButton from './SystemBackButton.vue';

type TauriWindow = { __TAURI__?: unknown };
type BackHandler = (payload: unknown) => Promise<void>;

afterEach(() => {
  delete (window as TauriWindow).__TAURI__;
  installAssistant(undefined);
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

/** The installed app's bridge (`window.__TAURI__`, as DeviceNotices.test.ts): what it is asked, and the listener. */
function installedApp(opts: { answer?: Promise<void> } = {}) {
  const state: { handler?: BackHandler; unregister: ReturnType<typeof vi.fn> } = { unregister: vi.fn(async () => undefined) };
  const invoke = vi.fn(async () => null);
  const addPluginListener = vi.fn(async (_plugin: string, _event: string, handler: BackHandler) => {
    await opts.answer;
    state.handler = handler;
    return { unregister: state.unregister };
  });
  (window as TauriWindow).__TAURI__ = { core: { invoke, addPluginListener } };
  return { state, invoke, addPluginListener };
}

describe('SystemBackButton (the installed app\'s Back button)', () => {
  it('on the root of an app a press goes Home, as the menu\'s «Home» (root, not a push on top)', async () => {
    const app = installedApp();
    const m = await mountBase(SystemBackButton, { path: '/demo/items', routes: ['/demo/items'] });
    await flush();

    await app.state.handler!({ canGoBack: false });
    await flush();

    expect(m.ionRouter.handleNavigate).toHaveBeenCalledWith('/', 'push', 'root', undefined);
    expect(m.router.currentRoute.value.path).toBe('/');
    expect(app.invoke).not.toHaveBeenCalledWith('plugin:erplora-android|leave_app');
  });

  it('on Home a press leaves the app', async () => {
    const app = installedApp();
    const m = await mountBase(SystemBackButton, { path: '/' });
    await flush();

    await app.state.handler!({ canGoBack: true });

    expect(app.invoke).toHaveBeenCalledWith('plugin:erplora-android|leave_app');
    expect(m.ionRouter.handleNavigate).not.toHaveBeenCalled();
  });

  it.each([
    { screen: 'Home', path: '/', next: 'leaves the app' },
    { screen: 'the root of an app', path: '/demo/items', next: 'goes Home' },
  ])('on $screen with the assistant\'s panel open a press only closes it; the next one $next', async ({ path }) => {
    installAssistant(createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined }));
    const app = installedApp();
    const m = await mountBase(SystemBackButton, { path, routes: ['/demo/items'] });
    useAssistant().setOpen(true);
    await flush();

    await app.state.handler!({ canGoBack: false });
    await flush();

    expect(useAssistant().state.open).toBe(false);
    expect(m.router.currentRoute.value.path).toBe(path);
    expect(m.ionRouter.handleNavigate).not.toHaveBeenCalled();
    expect(app.invoke).not.toHaveBeenCalledWith('plugin:erplora-android|leave_app');

    await app.state.handler!({ canGoBack: false });
    await flush();

    if (path === '/') expect(app.invoke).toHaveBeenCalledWith('plugin:erplora-android|leave_app');
    else expect(m.ionRouter.handleNavigate).toHaveBeenCalledWith('/', 'push', 'root', undefined);
  });

  it('the panel this device left open closes with the first press after a reload', async () => {
    const openStorage = memoryStorage();
    const left = createAssistant({ storage: memoryStorage(), openStorage, post: async () => undefined });
    left.setOpen(true);
    installAssistant(createAssistant({ storage: memoryStorage(), openStorage, post: async () => undefined }));
    const app = installedApp();
    await mountBase(SystemBackButton, { path: '/' });
    await flush();

    await app.state.handler!({ canGoBack: false });

    expect(useAssistant().state.open).toBe(false);
    expect(app.invoke).not.toHaveBeenCalledWith('plugin:erplora-android|leave_app');
  });

  it('the browser\'s own Back closes the assistant\'s panel where it covers the screen, a phone, and leaves it open beside a wider one', async () => {
    installAssistant(createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined }));
    const phone = fakeMedia(true);
    vi.stubGlobal('matchMedia', phone.matchMedia);
    await mountBase(SystemBackButton, { path: '/' });
    const { state, setOpen } = useAssistant();

    setOpen(true);
    expect(askSystemBack({ from: 'browser' })).toBe(true);
    expect(state.open).toBe(false);
    expect(askSystemBack({ from: 'browser' })).toBe(false);

    phone.change(false);
    setOpen(true);
    expect(askSystemBack({ from: 'browser' })).toBe(false);
    expect(state.open).toBe(true);
  });

  it('a panel open beside the screen that comes to cover it (a phone turned upright) says so to the browser\'s Back', async () => {
    installAssistant(createAssistant({ storage: memoryStorage(), openStorage: memoryStorage(), post: async () => undefined }));
    const phone = fakeMedia(false);
    vi.stubGlobal('matchMedia', phone.matchMedia);
    await mountBase(SystemBackButton, { path: '/' });
    const said = vi.fn();
    window.addEventListener(BACK_LAYER_EVENT, said);
    const turn = async (upright: boolean) => {
      phone.change(upright);
      await flush();
    };

    await turn(true);
    await turn(false);
    expect(said).not.toHaveBeenCalled();
    useAssistant().setOpen(true);
    await turn(true);
    await turn(false);
    window.removeEventListener(BACK_LAYER_EVENT, said);

    expect(said).toHaveBeenCalledOnce();
  });

  it('lets go of the button when it goes (the person signs out)', async () => {
    const app = installedApp();
    const { wrapper } = await mountBase(SystemBackButton);
    await flush();

    wrapper.unmount();

    expect(app.state.unregister).toHaveBeenCalledTimes(1);
  });

  it('gone before the app answered: lets go as soon as it answers', async () => {
    let answer!: () => void;
    const app = installedApp({ answer: new Promise<void>((resolve) => (answer = resolve)) });
    const { wrapper } = await mountBase(SystemBackButton);

    wrapper.unmount();
    answer();
    await flush();

    expect(app.state.unregister).toHaveBeenCalledTimes(1);
  });

  it('in a browser registers no button and paints nothing', async () => {
    const { wrapper } = await mountBase(SystemBackButton);
    await flush();

    expect(wrapper.get('[data-testid="system-back"]').attributes('hidden')).toBeDefined();
    expect(wrapper.text()).toBe('');
  });

  it('is one of base\'s pieces beside the pane', async () => {
    const { wrapper } = await mountBase(BackgroundChrome);

    expect(wrapper.find('[data-testid="system-back"]').exists()).toBe(true);
  });
});
