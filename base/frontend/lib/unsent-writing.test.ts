// What a screen of conversations keeps written and not sent, one per conversation, while the person is on it: each
// app says what one holds, when something in it would be lost and how it is emptied.
import { unsavedOn } from '@erplora/ui/shell';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { pageLeft } from '../__tests__/page-view';
import { type UnsentWriting, useUnsentScreen, useUnsentWriting, type WritingShape } from './unsent-writing';

interface Line {
  text: string;
  mode: string;
  /** On its way: emptying leaves it alone. */
  busy: boolean;
}

const LINE: WritingShape<Line> = {
  blank: () => ({ text: '', mode: 'reply', busy: false }),
  written: (line) => line.text.trim() !== '',
  discard: (line) => {
    if (!line.busy) line.text = '';
  },
};

describe('useUnsentWriting', () => {
  it('keeps what is written in each conversation apart, the same each time it is asked for', () => {
    const unsent = useUnsentWriting(LINE);
    unsent.of('c1').text = 'Hola, Ana';
    expect(unsent.of('c1')).toBe(unsent.of('c1'));
    expect(unsent.of('c1').text).toBe('Hola, Ana');
    expect(unsent.of('c2').text).toBe('');
  });

  it('a conversation opened for the first time starts from what it is given; one already open keeps its own', () => {
    const unsent = useUnsentWriting(LINE);
    expect(unsent.of('c1').mode).toBe('reply');
    expect(unsent.of('c2', { mode: 'note' }).mode).toBe('note');
    expect(unsent.of('c1', { mode: 'note' }).mode).toBe('reply');
  });

  it('holds while some conversation has something written, as the app tells it, never for blanks', () => {
    const unsent = useUnsentWriting(LINE);
    unsent.of('c2');
    expect(unsent.held.value).toBe(false);
    unsent.of('c1').text = '  \n';
    expect(unsent.held.value).toBe(false);
    unsent.of('c1').text = 'Hola';
    expect(unsent.held.value).toBe(true);
    unsent.of('c1').text = '';
    expect(unsent.held.value).toBe(false);
  });

  it('discards every conversation as the app empties one, which leaves alone what is on its way', () => {
    const unsent = useUnsentWriting(LINE);
    unsent.of('c1').text = 'Hola';
    Object.assign(unsent.of('c2'), { text: 'Ya va', busy: true });
    unsent.discard();
    expect([unsent.of('c1').text, unsent.of('c2').text]).toEqual(['', 'Ya va']);
  });

  it('forgets a conversation that is no more', () => {
    const unsent = useUnsentWriting(LINE);
    unsent.of('c1').text = 'Hola';
    unsent.forget('c1');
    expect(unsent.held.value).toBe(false);
    expect(unsent.of('c1').text).toBe('');
  });
});

describe('useUnsentScreen', () => {
  function screen() {
    let unsent: UnsentWriting<Line> | undefined;
    const Page = defineComponent({
      setup() {
        unsent = useUnsentScreen(LINE);
        return () => h('div', { class: 'ion-page' }, h('p', 'Inbox'));
      },
    });
    const wrapper = mount(Page);
    return { wrapper, unsent: unsent!, holds: () => unsavedOn(wrapper.element) };
  }

  it('asks before the screen is left while something is written, and what was asked about goes once it is left', () => {
    const s = screen();
    expect(s.holds()).toBe(false);
    s.unsent.of('c1').text = 'Hola';
    expect(s.holds()).toBe(true);
    pageLeft(s.wrapper);
    expect([s.unsent.of('c1').text, s.holds()]).toEqual(['', false]);
  });
});
