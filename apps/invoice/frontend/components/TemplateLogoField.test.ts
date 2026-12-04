import { describe, expect, it } from 'vitest';
import { defineComponent, h, shallowRef } from 'vue';

import { flush, mountInvoice } from '../__tests__/mount-invoice';
import TemplateLogoField, { type LogoDraft } from './TemplateLogoField.vue';

const NONE: LogoDraft = { url: '', upload: null };

async function setup(start: LogoDraft = NONE, extra: { businessLogo?: string; error?: string } = {}) {
  const value = shallowRef<LogoDraft>(start);
  const Host = defineComponent(
    () => () => h(TemplateLogoField, { modelValue: value.value, 'onUpdate:modelValue': (now: LogoDraft) => (value.value = now), businessLogo: '', error: '', ...extra }),
  );
  const m = await mountInvoice(Host);
  async function choose(file: File): Promise<void> {
    const input = m.find('template-logo-file').element as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    Object.defineProperty(input, 'value', { get: () => '', set: () => undefined, configurable: true });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    await flush();
  }
  return { ...m, value, choose };
}

const picture = (type = 'image/png') => new File([new Uint8Array([1, 2, 3])], 'logo.png', { type });

describe('TemplateLogoField', () => {
  it('without a logo of its own shows the business’s, named as such', async () => {
    const s = await setup(NONE, { businessLogo: '/p/media/hub/logo/a.png' });
    expect(s.find('template-logo-empty').exists()).toBe(true);
    expect(s.find('template-logo-remove').exists()).toBe(false);
    expect(s.find('template-logo-business').text()).toBe('The business’s');
    expect(s.find('template-logo-business').find('img').attributes('src')).toBe('/p/media/hub/logo/a.png');
    expect((await setup()).find('template-logo-business').exists()).toBe(false);
  });

  it('a chosen image shows at once and is kept to upload with the template', async () => {
    const s = await setup(NONE, { businessLogo: '/a.png' });
    await s.choose(picture());
    expect(s.value.value).toEqual({ url: 'data:image/png;base64,AQID', upload: { filename: 'logo.png', content_type: 'image/png', data_base64: 'AQID' } });
    expect(s.find('template-logo-image').attributes('src')).toBe('data:image/png;base64,AQID');
    expect(s.find('template-logo-business').exists()).toBe(false);
    expect(s.sent()).toEqual([]);
  });

  it('a file that is no image, or too large, is refused under it before anything is kept', async () => {
    const s = await setup();
    await s.choose(picture('application/pdf'));
    expect(s.find('template-logo-error').exists()).toBe(true);
    expect(s.value.value).toEqual(NONE);
    const heavy = picture();
    Object.defineProperty(heavy, 'size', { value: 6 * 1024 * 1024 });
    await s.choose(heavy);
    expect(s.find('template-logo-error').text()).toContain('5');
    expect(s.value.value).toEqual(NONE);
  });

  it('removing its own gives it back the business’s', async () => {
    const s = await setup({ url: '/own.png', upload: null }, { businessLogo: '/a.png' });
    await s.find('template-logo-remove').trigger('click');
    expect(s.value.value).toEqual(NONE);
    expect(s.find('template-logo-business').exists()).toBe(true);
  });

  it('says under it what the server refused of it', async () => {
    const s = await setup(NONE, { error: 'This file is not a PNG image.' });
    expect(s.find('template-logo-refused').text()).toBe('This file is not a PNG image.');
    expect(s.find('template-logo-refused').attributes('role')).toBe('alert');
  });
});
