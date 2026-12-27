// The hub's IonModal of the tests looks at a window its page closes right after Save: as Ionic paints it while it leaves,
// it must show what it showed when Save was pressed (its title, the buttons of its header and footer, its fields).
import { FormModal } from '@erplora/ui/components';
import { IonInput } from '@ionic/vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { ionModalStubOf } from '../../../packages/ui/src/components/FormModal/__tests__/ionModalStub';
import { createShellI18n } from '../../../packages/ui/src/shell/i18n';
import { changedLeaves, leaveOf, shownIn } from './leaving-window';

type Saving = 'as-it-was' | 'renamed' | 'emptied' | 'refused';

/** A «New thing» window whose Save does what `saving` says before its page closes it (`refused`: it stays open). */
async function windowThat(saving: Saving) {
  const open = ref(true);
  const made = ref<string | null>(null);
  const name = ref('Cola');
  const Window = defineComponent({
    setup: () => {
      async function save(): Promise<void> {
        await Promise.resolve();
        if (saving === 'refused') return;
        // Renamed and painted before the close, as a record set while a photo step goes; emptied with the close.
        if (saving === 'renamed') {
          made.value = name.value;
          await nextTick();
        }
        if (saving === 'emptied') name.value = '';
        open.value = false;
      }
      return () =>
        h(
          FormModal,
          {
            open: open.value,
            'onUpdate:open': (now: boolean) => (open.value = now),
            title: made.value ? `Editing thing — ${made.value}` : 'New thing',
            submitLabel: made.value ? 'Save changes' : 'Save',
            testid: 'thing-form',
            onSubmit: save,
          },
          { default: () => h(IonInput, { label: 'Name', modelValue: name.value, 'data-testid': 'thing-name' }) },
        );
    },
  });
  const wrapper = mount(Window, { attachTo: document.body, global: { plugins: [createShellI18n({ locale: 'en' })] } });
  await flushPromises();
  return { open, name, wrapper };
}

const press = (testid: string) => (document.querySelector(`[data-testid="${testid}"]`) as HTMLElement).click();
const content = () => document.querySelector('[data-testid="thing-form"] .ion-delegate-host');

afterEach(() => {
  changedLeaves();
});

describe('a window its page closes right after Save', () => {
  it('closed as it was, leaves showing what it showed when Save was pressed, and nothing is said of it', async () => {
    await windowThat('as-it-was');
    press('thing-form-submit');
    await flushPromises();
    const leave = leaveOf('thing-form');
    expect(leave?.pressed).toEqual({ title: ['New thing'], buttons: ['Close', 'Cancel', 'Save'], fields: ['thing-name Name=Cola'] });
    expect(leave?.leaving).toEqual(leave?.pressed);
    expect(changedLeaves()).toEqual([]);
  });

  it('that took another title and buttons before its page closed it, is said with what it showed and as it left', async () => {
    await windowThat('renamed');
    press('thing-form-submit');
    await flushPromises();
    expect(changedLeaves()).toEqual([
      {
        window: 'thing-form',
        pressed: { title: ['New thing'], buttons: ['Close', 'Cancel', 'Save'], fields: ['thing-name Name=Cola'] },
        leaving: { title: ['Editing thing — Cola'], buttons: ['Close', 'Cancel', 'Save changes'], fields: ['thing-name Name=Cola'] },
      },
    ]);
  });

  it('emptied in the same tick as its close, is said too: Ionic paints the emptied fields while it leaves', async () => {
    await windowThat('emptied');
    press('thing-form-submit');
    await flushPromises();
    expect(changedLeaves().map((leave) => leave.leaving.fields)).toEqual([['thing-name Name=']]);
  });

  it('still closes by the end of the same tick: its content leaves and didDismiss is said once', async () => {
    const { wrapper } = await windowThat('emptied');
    press('thing-form-submit');
    await flushPromises();
    expect(content()).toBeNull();
    expect(wrapper.findComponent({ name: 'IonModal' }).emitted('didDismiss')).toHaveLength(1);
  });
});

describe('a window watched as it leaves', () => {
  // Through Vue, the first listener of a click marks it with the time, and Vue skips the listeners attached at that same
  // time: with the clock frozen, a listener of the double would have taken the window's own Save away.
  it('still answers its own Save with the clock frozen', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 14, 13, 7));
    try {
      await windowThat('as-it-was');
      press('thing-form-submit');
      await flushPromises();
      expect(content()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a window closed otherwise is not looked at', () => {
  it('its page closing it with no Save pressed', async () => {
    const { open } = await windowThat('renamed');
    open.value = false;
    await flushPromises();
    expect([leaveOf('thing-form'), changedLeaves()]).toEqual([undefined, []]);
  });

  it('Cancel after a refused Save', async () => {
    const { name } = await windowThat('refused');
    press('thing-form-submit');
    await flushPromises();
    name.value = '';
    press('thing-form-cancel');
    await flushPromises();
    expect(content()).toBeNull();
    expect([leaveOf('thing-form'), changedLeaves()]).toEqual([undefined, []]);
  });

  it('its own dismissal after a refused Save (a tap outside, Escape)', async () => {
    const { name } = await windowThat('refused');
    press('thing-form-submit');
    await flushPromises();
    name.value = '';
    await ionModalStubOf(document.querySelector('[data-testid="thing-form"]')).tapBackdrop();
    await flushPromises();
    expect(content()).toBeNull();
    expect([leaveOf('thing-form'), changedLeaves()]).toEqual([undefined, []]);
  });
});

describe('shownIn', () => {
  it('reads a field of its own once, not the native input Ionic puts inside it', () => {
    const root = document.createElement('div');
    root.innerHTML = '<ion-title>T</ion-title><ion-input label="Price" data-testid="p"><input value="2"></ion-input><textarea aria-label="Note">x</textarea>';
    const price = root.querySelector('ion-input');
    if (price) price.value = '2,50';
    expect(shownIn(root)).toEqual({ title: ['T'], buttons: [], fields: ['p Price=2,50', 'Note=x'] });
  });
});
