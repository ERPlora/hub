// ChatBarButton (CHAT-F21): the chat's piece of the Hub's topbar, a route marked `meta.topbar`, which the shell paints in
// the bar before the bell, and in the «⋮» on a narrow page. With Chat on in the business and the permission to answer
// it, an icon-only «Chat» that says it opens a window, without a number (the bell counts); it only asks for the window
// at the address that opens it over the screen in view, and the window lives beside the pane (ChatBarWindow), so it
// outlives the «⋮».
import { TopbarButton } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { flush, mountTeam, TEAM } from '../__tests__/mount-chat';
import { BAR_WINDOW_PATH } from '../lib/bar-window';
import ChatBarButton from './ChatBarButton.vue';

async function setup(options: Parameters<typeof mountTeam>[1] = {}) {
  const s = await mountTeam(ChatBarButton, options);
  return { ...s, button: () => s.find('chat-bar-button') };
}

describe('ChatBarButton', () => {
  it('is the chat’s icon alone, named «Chat», with no number', async () => {
    const s = await setup();
    expect(iconOnly(s.button())).toEqual(iconOnlyNamed('Chat'));
    expect(s.wrapper.findComponent(TopbarButton).props('icon')).toBe('ion:chatbubbles-outline');
    expect(s.button().find('ion-badge').exists()).toBe(false);
  });

  it('says it opens a window and asks for the chat’s window', async () => {
    const s = await setup();
    const element = s.button().element as HTMLElement;
    const native = element.shadowRoot?.querySelector('button') ?? element;
    expect(native.getAttribute('aria-haspopup')).toBe('dialog');
    const push = vi.spyOn(s.router, 'push').mockResolvedValue(undefined);
    await s.button().trigger('click');
    await flush();
    expect(push).toHaveBeenCalledWith(BAR_WINDOW_PATH);
  });

  it('is not there without the permission to answer the chat, nor with Chat off', async () => {
    expect((await setup({ session: { ...TEAM, permissions: [] } })).button().exists()).toBe(false);
    expect((await setup({ session: { ...TEAM, apps: [{ label: 'chat', state: 'off' }] } })).button().exists()).toBe(false);
    expect((await setup({ session: { ...TEAM, apps: [] } })).button().exists()).toBe(false);
  });

  it('is «Chat» in Spanish too', async () => {
    const s = await setup({ locale: 'es' });
    expect(iconOnly(s.button()).name).toBe('Chat');
  });
});
