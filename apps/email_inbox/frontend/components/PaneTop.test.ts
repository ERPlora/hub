// The top of what the inbox has open (EMAIL_INBOX-F09, F13): its title and its own way out. On the whole page, Back to
// the list before the title; beside the list, «Close» at the end of its line. Each is its icon alone, named. Android's
// Back on the installed app takes the same way out while it is open. What is open at an address of its own carries
// «Copy link» after its title.
import { describe, expect, it } from 'vitest';

import { CopyLinkButton } from '@erplora/ui/components';
import { askSystemBack, SHELL_BACK_EVENT } from '@erplora/ui/shell';
import { iconOnly, iconOnlyNamed } from '../../../../base/frontend/__tests__/icon-only';
import { click, mountInbox } from '../__tests__/mount-inbox';
import PaneTop from './PaneTop.vue';

async function mountTop(wide: boolean) {
  return mountInbox(PaneTop, { props: { title: 'Cambiar mi cita del viernes', wide, testid: 'email-inbox-conversation' } });
}

describe('PaneTop', () => {
  it('on the whole page, goes back to the list from before its title', async () => {
    const { find, wrapper } = await mountTop(false);
    const back = find('email-inbox-conversation-close');
    expect([back.text(), back.attributes('aria-label'), back.attributes('title')]).toEqual(['', 'Back to the list', 'Back to the list']);
    expect((back.find('ion-icon').element as HTMLElement & { name?: string }).name).toBe('arrow-back-outline');
    expect(wrapper.find('header').classes()).not.toContain('ei-pane-top--beside');
    expect(find('email-inbox-conversation-title').element.tagName).toBe('H2');
    expect(find('email-inbox-conversation-title').text()).toBe('Cambiar mi cita del viernes');
    await click(back.element);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('beside the list, closes from the end of its line', async () => {
    const { find, wrapper } = await mountTop(true);
    const close = find('email-inbox-conversation-close');
    expect([close.text(), close.attributes('aria-label'), close.attributes('title')]).toEqual(['', 'Close', 'Close']);
    expect((close.find('ion-icon').element as HTMLElement & { name?: string }).name).toBe('close');
    expect(wrapper.find('header').classes()).toContain('ei-pane-top--beside');
    await click(close.element);
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('carries «Copy link», its icon alone, after its title when what is open has an address of its own', async () => {
    for (const wide of [false, true]) {
      const { find, wrapper } = await mountInbox(PaneTop, {
        props: { title: 'Cambiar mi cita del viernes', wide, testid: 'email-inbox-conversation', copyLink: true },
      });
      const copy = find('email-inbox-conversation-copy-link');
      expect(wrapper.findComponent(CopyLinkButton).element, `at wide=${wide}`).toBe(copy.element);
      expect(iconOnly(copy)).toEqual(iconOnlyNamed('Copy link'));
      expect(find('email-inbox-conversation-title').element.nextElementSibling).toBe(copy.element);
      wrapper.unmount();
    }
  });

  it('carries no «Copy link» when what is open has no address of its own yet', async () => {
    const { wrapper } = await mountInbox(PaneTop, { props: { title: 'Correo nuevo', wide: false, testid: 'email-inbox-compose' } });
    expect(wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    wrapper.unmount();
  });

  it('takes Android’s Back while it is open, and leaves it once it is gone', async () => {
    const { wrapper } = await mountTop(false);
    const press = () => {
      const event = new Event(SHELL_BACK_EVENT, { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(press()).toBe(true);
    expect(wrapper.emitted('close')).toHaveLength(1);
    wrapper.unmount();
    expect(press()).toBe(false);
  });

  it('leaves the browser’s own Back to the step it has in the address', async () => {
    const { wrapper } = await mountTop(false);
    expect(askSystemBack({ from: 'browser' })).toBe(false);
    expect(wrapper.emitted('close')).toBeUndefined();
    wrapper.unmount();
  });

  it('while what is open is sending, keeps it: its button off, and Android’s Back held on the screen', async () => {
    const { find, wrapper } = await mountInbox(PaneTop, { props: { title: 'Correo nuevo', wide: false, testid: 'email-inbox-compose', held: true } });
    const way = find('email-inbox-compose-close');
    expect((way.element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
    await click(way.element);
    const event = new Event(SHELL_BACK_EVENT, { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented, 'the screen stays').toBe(true);
    expect(wrapper.emitted('close')).toBeUndefined();
    wrapper.unmount();
  });

  it('takes the focus to its title as it opens, so a screen reader starts there', async () => {
    const { find, wrapper } = await mountInbox(PaneTop, {
      props: { title: 'Cambiar mi cita del viernes', wide: true, testid: 'email-inbox-conversation' },
      attachTo: document.body,
    });
    expect(document.activeElement).toBe(find('email-inbox-conversation-title').element);
    wrapper.unmount();
  });
});
