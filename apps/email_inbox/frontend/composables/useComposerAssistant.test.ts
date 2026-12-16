// The composer's side of the assistant (EMAIL_INBOX-F19): what it writes replaces the text, marked as the assistant's
// with what is new highlighted, unfolds the composer onto the reply and is kept like any draft; «Undo» goes back one
// version at a time, down to what the person wrote; typing by hand makes the text the person's again; and the inbox's
// page reaches the composer only while it is ready.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { computed, defineComponent, h, nextTick, ref, shallowRef } from 'vue';

import type { DraftForm } from '../lib/draftForm';
import { COMPOSER_SLOT, type ComposerHandle, useComposerAssistant } from './useComposerAssistant';

const LUCIA = { address: 'lucia@ferrer.example', name: 'Lucía' };

function fakeDraft(text = '') {
  const form = ref<DraftForm>({ to: [LUCIA], cc: [], subject: '', text });
  const other = shallowRef<{ author_name: string } | null>(null);
  const onItsWay = shallowRef<{ author_name: string; mine: boolean } | null>(null);
  return {
    form,
    other,
    onItsWay,
    ready: ref(true),
    hidden: ref(false),
    locked: computed(() => !!other.value || !!onItsWay.value),
  };
}

type Draft = ReturnType<typeof fakeDraft>;
const mounted: { unmount: () => void }[] = [];
afterEach(() => mounted.splice(0).forEach((one) => one.unmount()));

function setup(options: { reply?: boolean; draft?: Draft; mode?: string; open?: boolean } = {}) {
  const draft = options.draft ?? fakeDraft();
  const open = ref(options.open ?? false);
  const mode = ref(options.mode ?? (options.reply === false ? 'new' : 'reply'));
  const attached = shallowRef<ComposerHandle | null>(null);
  let it!: ReturnType<typeof useComposerAssistant>;
  const Host = defineComponent({
    setup() {
      it = useComposerAssistant({
        draft: draft as never,
        open,
        mode,
        reply: options.reply ?? true,
        conversationId: options.reply === false ? null : 'conv-1',
        about: () => ({ subject: 'Cena de empresa', contact: 'Lucía Ferrer', account: 'reservas@casalumbre.example' }),
        shown: () => undefined,
      });
      return () => h('div');
    },
  });
  const wrapper = mount(Host, {
    global: {
      provide: {
        [COMPOSER_SLOT as symbol]: {
          attach: (handle: ComposerHandle) => {
            attached.value = handle;
            return () => {
              if (attached.value === handle) attached.value = null;
            };
          },
        },
      },
    },
  });
  mounted.push(wrapper);
  return { it, draft, open, mode, attached, wrapper };
}

describe('useComposerAssistant', () => {
  it('reaches the page while ready, and leaves it when the composer goes', async () => {
    const draft = fakeDraft();
    draft.ready.value = false;
    const s = setup({ draft });
    expect(s.attached.value).toBeNull();
    draft.ready.value = true;
    await nextTick();
    expect(s.attached.value?.state()).toMatchObject({ kind: 'reply', conversationId: 'conv-1', subject: 'Cena de empresa', contact: 'Lucía Ferrer' });
    s.wrapper.unmount();
    expect(s.attached.value).toBeNull();
  });

  it('writes in place of the text, unfolds onto the reply, marks it and highlights what is new', async () => {
    const s = setup({ draft: fakeDraft('Hola Lucía,'), mode: 'note' });
    const before = s.attached.value!.state().version;
    s.attached.value!.write({ text: 'Hola Lucía,\nel jueves a las 10 nos va bien.', kept: [] });
    await nextTick();
    expect([s.open.value, s.mode.value, s.draft.form.value.text]).toEqual([true, 'reply', 'Hola Lucía,\nel jueves a las 10 nos va bien.']);
    expect([s.it.marked.value, s.it.changed.value]).toEqual([true, { start: 12, end: 43 }]);
    expect(s.draft.form.value.to).toEqual([LUCIA]);
    expect(s.attached.value!.state().version).toBe(before + 1);
  });

  it('fills To and Subject of a new email', async () => {
    const s = setup({ reply: false, draft: fakeDraft() });
    s.attached.value!.write({ text: 'Necesito dos cajas.', to: ['pedidos@proveedor.example'], subject: 'Pedido', kept: [] });
    await nextTick();
    expect(s.draft.form.value).toEqual({ to: [{ address: 'pedidos@proveedor.example', name: '' }], cc: [], subject: 'Pedido', text: 'Necesito dos cajas.' });
    expect(s.mode.value).toBe('new');
  });

  it('undoes one version at a time, down to what the person wrote', async () => {
    const s = setup({ draft: fakeDraft('lo mío') });
    s.attached.value!.write({ text: 'primera', kept: [] });
    await nextTick();
    s.attached.value!.write({ text: 'segunda', kept: [] });
    await nextTick();
    s.it.undo();
    await nextTick();
    expect([s.draft.form.value.text, s.it.marked.value, s.it.changed.value]).toEqual(['primera', true, null]);
    s.it.undo();
    await nextTick();
    expect([s.draft.form.value.text, s.it.marked.value]).toEqual(['lo mío', false]);
  });

  it('undoes only what the assistant wrote: a Cc the person added stays', async () => {
    const s = setup({ draft: fakeDraft('lo mío') });
    s.attached.value!.write({ text: 'del asistente', kept: [] });
    await nextTick();
    s.draft.form.value = { ...s.draft.form.value, cc: [{ address: 'jefe@casalumbre.example', name: '' }] };
    await nextTick();
    s.it.undo();
    await nextTick();
    expect([s.draft.form.value.text, s.draft.form.value.cc.length]).toEqual(['lo mío', 1]);
  });

  it('makes the text the person’s once they type: no mark, no highlight, a new version', async () => {
    const s = setup();
    s.attached.value!.write({ text: 'del asistente', kept: [] });
    await nextTick();
    const written = s.attached.value!.state().version;
    s.draft.form.value = { ...s.draft.form.value, text: 'del asistente, retocado' };
    await nextTick();
    expect([s.it.marked.value, s.it.changed.value]).toEqual([false, null]);
    expect(s.attached.value!.state().version).toBe(written + 1);
    s.attached.value!.write({ text: 'ajustado', kept: [] });
    await nextTick();
    s.it.undo();
    await nextTick();
    expect(s.draft.form.value.text).toBe('del asistente, retocado');
  });

  it('says whose reply it is: somebody else’s, or one on its way', async () => {
    const s = setup();
    s.draft.other.value = { author_name: 'Marta' };
    await nextTick();
    expect(s.attached.value!.state().holder).toEqual({ kind: 'theirs', author: 'Marta' });
    s.draft.other.value = null;
    s.draft.onItsWay.value = { author_name: 'Luis', mine: true };
    await nextTick();
    expect(s.attached.value!.state().holder).toEqual({ kind: 'sending', author: 'Luis', mine: true });
  });
});
