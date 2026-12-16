// The conversation's «⋮» (EMAIL_INBOX-F07): the three dots alone, named «More actions», open a menu with «Move to
// Other» (or «Move to Important») and its two options, each with its icon and its words, «Only this conversation» or
// «Always this sender's».
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, markupText, mountInbox, settle } from '../__tests__/mount-inbox';
import MoveMenu from './MoveMenu.vue';

/** Ionic's popover paints its content only once presented: here, while open. */
const PopoverStub = defineComponent({
  props: { isOpen: Boolean },
  setup: (props, { slots }) => () => (props.isOpen ? h('div', { 'data-stub': 'popover' }, slots.default?.()) : null),
});

describe('MoveMenu', () => {
  it('is the three dots alone, named «More actions»', async () => {
    const { find } = await mountInbox(MoveMenu, { props: { view: 'important' } });
    const more = find('email-inbox-move');
    expect([more.text(), more.attributes('aria-label'), more.attributes('title')]).toEqual(['', 'More actions', 'More actions']);
    expect((more.find('ion-icon').element as HTMLElement & { name?: string }).name).toBe('ellipsis-vertical');
  });

  it('offers to move a conversation of «Important» to «Other»', async () => {
    const { find } = await mountInbox(MoveMenu, { props: { view: 'important' }, stubs: { IonPopover: PopoverStub } });
    await click(find('email-inbox-move').element);
    await settle();
    expect(markupText(find('email-inbox-move-heading').html())).toBe('Move to Other');
  });

  it('asks whether only this conversation moves or every one of its sender, and says which', async () => {
    const { find, wrapper } = await mountInbox(MoveMenu, { props: { view: 'other' }, stubs: { IonPopover: PopoverStub } });
    await click(find('email-inbox-move').element);
    await settle();
    expect(markupText(find('email-inbox-move-heading').html())).toBe('Move to Important');
    expect(markupText(find('email-inbox-move-once').html())).toBe('Only this conversation');
    expect(markupText(find('email-inbox-move-always').html())).toBe('Always this sender\'s');
    await click(find('email-inbox-move-always').element);
    expect(wrapper.emitted('move')).toEqual([[{ view: 'important', always: true }]]);
  });
});
