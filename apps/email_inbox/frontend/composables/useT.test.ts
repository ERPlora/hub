// `useT()`: the shell's translator from a component's script, the same `$t` its template uses, so a text built in
// script follows the language too; `useLocale()`: the app's language, live.
import { createShellI18n } from '@erplora/ui/shell';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { computed, defineComponent, h, type Ref } from 'vue';

import en from '../locale/en.json';
import es from '../locale/es.json';
import { useLocale, useT } from './useT';

/** A host whose setup builds what it paints, in the language of an i18n that the test can change. */
function host(paint: () => Ref<string>) {
  const i18n = createShellI18n({ locale: 'en', messages: { en, es } });
  const wrapper = mount(defineComponent({ setup: () => {
    const text = paint();
    return () => h('p', text.value);
  } }), { global: { plugins: [i18n] } });
  return { i18n, wrapper };
}

describe('useT', () => {
  it('translates in the app language, with named values, and follows a change of language', async () => {
    const { i18n, wrapper } = host(() => {
      const t = useT();
      return computed(() => `${t('email_inbox.title')} · ${t('email_inbox.thread.sentBy', { name: 'Lucía' })}`);
    });
    expect(wrapper.text()).toBe('Email inbox · Sent by Lucía');
    i18n.global.locale.value = 'es';
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe('Bandeja de correo · Enviado por Lucía');
  });

  it('only works inside a component, which is where the app’s translator lives', () => {
    expect(() => useT()).toThrow(/setup/);
  });

  it('useLocale: the app language, live', async () => {
    const { i18n, wrapper } = host(() => useLocale());
    expect(wrapper.text()).toBe('en');
    i18n.global.locale.value = 'es';
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toBe('es');
  });
});
