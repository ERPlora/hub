// The conversation's «⋮» for the team (CHAT-F22): the three dots alone, named «More actions», open a menu with «Block»,
// or «Unblock» for a blocked visitor, each with its icon and its words. What was picked is asked for once the menu has
// gone, and the dots wait while a block or an unblock goes.
import { untitledIconButtons } from '@erplora/ui/testing';
import { PopoverStub } from '@erplora/ui/testing/ionic';
import { describe, expect, it } from 'vitest';

import { click, mountTeam, settle } from '../__tests__/mount-chat';
import ConversationMenu from './ConversationMenu.vue';
import source from './ConversationMenu.vue?raw';

async function setup(props: { blocked: boolean; pending?: boolean }, locale: 'en' | 'es' = 'en') {
  const s = await mountTeam(ConversationMenu, { props, stubs: { IonPopover: PopoverStub }, locale });
  await click(s.find('chat-team-menu').element);
  await settle();
  return s;
}

/** What an option of the menu says: Ionic's hosts answer no text in happy-dom, so it is read from their markup. */
const words = (el: Element) => el.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const iconOf = (el: Element) => (el.querySelector('ion-icon') as (Element & { name?: string }) | null)?.name;

describe('ConversationMenu', () => {
  it('is the three dots alone, named «More actions»', async () => {
    const s = await setup({ blocked: false });
    const more = s.find('chat-team-menu');
    expect([more.text(), more.attributes('aria-label'), more.attributes('title')]).toEqual(['', 'More actions', 'More actions']);
    expect(iconOf(more.element)).toBe('ellipsis-vertical');
  });

  it('offers «Block» with its icon, and asks for it once the menu has gone', async () => {
    const s = await setup({ blocked: false });
    const option = s.find('chat-team-block');
    expect([words(option.element), iconOf(option.element)]).toEqual(['Block', 'ban-outline']);
    expect(s.find('chat-team-unblock').exists()).toBe(false);
    await click(option.element);
    expect(s.wrapper.emitted('block')).toBeUndefined();
    s.wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
    expect(s.wrapper.emitted('block')).toEqual([[]]);
  });

  it('offers «Unblock» for a blocked visitor', async () => {
    const s = await setup({ blocked: true });
    const option = s.find('chat-team-unblock');
    expect([words(option.element), iconOf(option.element)]).toEqual(['Unblock', 'checkmark-circle-outline']);
    await click(option.element);
    s.wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
    expect(s.wrapper.emitted('unblock')).toEqual([[]]);
    expect(s.wrapper.emitted('block')).toBeUndefined();
  });

  it('closed without picking, asks for nothing', async () => {
    const s = await setup({ blocked: false });
    s.wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
    expect(s.wrapper.emitted('block')).toBeUndefined();
  });

  it('waits while a block or an unblock goes', async () => {
    const s = await mountTeam(ConversationMenu, { props: { blocked: false, pending: true } });
    expect((s.find('chat-team-menu').element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ blocked: false }, 'es');
    expect(s.find('chat-team-menu').attributes('aria-label')).toBe('Más acciones');
    expect(words(s.find('chat-team-block').element)).toBe('Bloquear');
    const blocked = await setup({ blocked: true }, 'es');
    expect(words(blocked.find('chat-team-unblock').element)).toBe('Desbloquear');
  });

  it('every button that is only an icon says what it does', () => {
    expect(untitledIconButtons(source)).toEqual([]);
  });
});
