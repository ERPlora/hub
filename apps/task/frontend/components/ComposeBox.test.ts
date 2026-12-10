// The box where a task's sheet writes a new subtask or comment, and the button that adds it: off while empty, while not
// allowed or while the sheet is busy, with a spinner while its own order is on its way. Enter adds from a one-line box;
// a comment, which can take several lines, only with the button.
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountTask, settle } from '../__tests__/mount-task';
import ComposeBox from './ComposeBox.vue';

type Control = HTMLElement & { value?: unknown; disabled?: boolean; label?: string; placeholder?: string; maxlength?: number };

async function setup(props: Record<string, unknown> = {}) {
  const m = await mountTask(ComposeBox, {
    props: { modelValue: '', testid: 'box', buttonTestid: 'box-add', label: 'Add subtask', placeholder: 'New subtask…', maxlength: 255, ...props },
  });
  await m.wrapper.setProps({ 'onUpdate:modelValue': (value: string) => m.wrapper.setProps({ modelValue: value }) });
  const el = (id: string) => m.inDoc(id) as Control;
  const enter = async () => {
    el('box').dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true }));
    await settle();
  };
  return { ...m, el, enter, added: () => m.wrapper.emitted('add')?.length ?? 0 };
}

describe('ComposeBox', () => {
  it('names the box and the button alike, and the button adds what is typed', async () => {
    const s = await setup();
    expect([s.el('box').tagName, s.el('box').label, s.el('box').placeholder, s.el('box').maxlength]).toEqual(['ION-INPUT', 'Add subtask', 'New subtask…', 255]);
    expect(s.el('box-add').textContent?.trim()).toBe('Add subtask');
    expect(s.el('box-add').disabled).toBe(true);
    await ionValue(s.el('box'), 'Buy bleach', 'ionInput');
    expect(s.wrapper.props('modelValue')).toBe('Buy bleach');
    expect(s.el('box-add').disabled).toBe(false);
    await click(s.el('box-add'));
    await s.enter();
    expect(s.added()).toBe(2);
  });

  it('adds nothing while empty, not allowed or on its way', async () => {
    for (const props of [{ modelValue: '   ' }, { modelValue: 'Buy bleach', disabled: true }, { modelValue: 'Buy bleach', pending: true }]) {
      const s = await setup(props);
      expect(s.el('box-add').disabled, JSON.stringify(props)).toBe(true);
      await click(s.el('box-add'));
      await s.enter();
      expect(s.added(), JSON.stringify(props)).toBe(0);
    }
  });

  it('waits with a spinner only while its own order is on its way', async () => {
    const s = await setup({ modelValue: 'Buy bleach', disabled: true });
    expect(s.el('box-add').querySelector('ion-spinner')).toBeNull();
    await s.wrapper.setProps({ pending: true });
    expect(s.el('box-add').querySelector('ion-spinner')?.getAttribute('slot')).toBe('start');
  });

  it('a comment grows with its lines, and Enter starts a new one instead of adding it', async () => {
    const s = await setup({ modelValue: 'First line', multiline: true, label: 'Comment', maxlength: 5000 });
    expect([s.el('box').tagName, s.el('box').maxlength]).toEqual(['ION-TEXTAREA', 5000]);
    await s.enter();
    expect(s.added()).toBe(0);
    await click(s.el('box-add'));
    expect(s.added()).toBe(1);
  });
});
