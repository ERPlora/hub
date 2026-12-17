// The actions of one email of the thread (EMAIL_INBOX-F12, F31, F32, F33): Reply, Reply all and Forward as icons alone,
// each named and titled, and its «⋮» with «Move to a new conversation», with its icon and its words.
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { click, markupText, mountInbox, settle } from '../__tests__/mount-inbox';
import MessageActions from './MessageActions.vue';

const PopoverStub = defineComponent({
  props: { isOpen: Boolean },
  setup: (props, { slots }) => () => (props.isOpen ? h('div', { 'data-stub': 'popover' }, slots.default?.()) : null),
});

const iconOf = (found: { find: (selector: string) => { element: Element } }) =>
  (found.find('ion-icon').element as HTMLElement & { name?: string }).name;

async function mountActions(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountInbox(MessageActions, { locale, props: { testid: 'msg', canMove: true, ...props }, stubs: { IonPopover: PopoverStub } });
}

describe('MessageActions', () => {
  it('answers, answers all and forwards with icons alone, each named and titled', async () => {
    const m = await mountActions({}, 'es');
    const buttons = ['msg-reply', 'msg-reply-all', 'msg-forward'].map((id) => m.find(id));
    expect(buttons.map((one) => [one.text(), one.attributes('aria-label'), one.attributes('title')])).toEqual([
      ['', 'Responder', 'Responder'],
      ['', 'Responder a todos', 'Responder a todos'],
      ['', 'Reenviar', 'Reenviar'],
    ]);
    for (const button of buttons) await click(button.element);
    expect(m.wrapper.emitted('answer')).toEqual([['reply'], ['replyAll'], ['forward']]);
  });

  it('moves the email to a new conversation from its «⋮», with the option’s icon and words', async () => {
    const m = await mountActions();
    const more = m.find('msg-more');
    expect([more.text(), more.attributes('aria-label')]).toEqual(['', 'More actions for this email']);
    await click(more.element);
    await settle();
    const option = m.find('msg-move-to-new');
    expect([markupText(option.html()), iconOf(option)]).toEqual(['Move to a new conversation', 'git-branch-outline']);
    await click(option.element);
    expect(m.wrapper.emitted('move'), 'not while its menu is still on the screen').toBeUndefined();
    m.wrapper.findComponent(PopoverStub).vm.$emit('didDismiss');
    expect(m.wrapper.emitted('move')).toEqual([[]]);
  });

  it('offers no «⋮» when the email cannot move: the only one of its conversation', async () => {
    const m = await mountActions({ canMove: false });
    expect(m.find('msg-more').exists()).toBe(false);
  });
});
