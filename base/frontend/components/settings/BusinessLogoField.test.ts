import { afterEach, describe, expect, it } from 'vitest';

import { business, EMPLOYEE, flush, mountBase, OWNER } from '../../__tests__/mount-base';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import BusinessLogoField from './BusinessLogoField.vue';

const LOGO = { id: '0123456789abcdef.png', url: '/p/media/hub/logo/0123456789abcdef.png', print_url: '/p/media/hub/logo/0123456789abcdef.print.png' };
const WITH_LOGO: Partial<BusinessOut> = { logo_url: LOGO.url, logo_print_url: LOGO.print_url };

type Answer = { status: number; body: unknown };

async function field(options: { shown?: Partial<BusinessOut>; session?: typeof OWNER; answer?: Answer; locale?: 'en' | 'es' } = {}) {
  const answer = options.answer ?? { status: 200, body: LOGO };
  const m = await mountBase(BusinessLogoField, {
    props: { business: business(options.shown) },
    session: options.session ?? OWNER,
    locale: options.locale ?? 'en',
    onApi: () => Response.json(answer.body, { status: answer.status }),
  });
  const posted = () =>
    m.net.api.filter((call) => call.init?.method === 'POST').map((call) => [new URL(call.url, 'http://a.localhost').pathname, JSON.parse(String(call.init?.body ?? '{}'))]);
  return { ...m, posted };
}

type Field = Awaited<ReturnType<typeof field>>;
const hook = (m: Field, name: string) => m.wrapper.find(`[data-testid="business-logo-${name}"]`);

async function choose(m: Field, file: File): Promise<void> {
  const input = hook(m, 'file').element as HTMLInputElement;
  let value = `C:\\fakepath\\${file.name}`;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  Object.defineProperty(input, 'value', { get: () => value, set: (next: string) => (value = next), configurable: true });
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
  await flush();
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('BusinessLogoField', () => {
  it('without a logo: the empty picture, and no print preview', async () => {
    const m = await field();
    expect(hook(m, 'label').text()).toBe('Logo');
    expect(hook(m, 'empty').exists()).toBe(true);
    expect(hook(m, 'print').exists()).toBe(false);
    expect(hook(m, 'use').text()).toBe('It shows on the booking page and prints on the receipt, the bill and the invoice.');
  });

  it('with a logo: the logo and, beside it, how the receipt printer prints it', async () => {
    const m = await field({ shown: WITH_LOGO, locale: 'es' });
    expect(hook(m, 'image').attributes('src')).toBe(LOGO.url);
    expect(hook(m, 'print-label').text()).toBe('Así sale en el papel');
    const printed = hook(m, 'print-image');
    expect([printed.attributes('src'), printed.attributes('alt')]).toEqual([
      LOGO.print_url,
      'El logo en blanco y negro, como lo imprime la impresora de tiques',
    ]);
  });

  it('a chosen image is uploaded at once and both pictures show, with no other button', async () => {
    const m = await field();
    await choose(m, new File([new Uint8Array([1, 2, 3])], 'logo.png', { type: 'image/png' }));
    expect(m.posted()).toEqual([['/api/business/logo', { filename: 'logo.png', content_type: 'image/png', data_base64: 'AQID' }]]);
    expect(hook(m, 'image').attributes('src')).toBe(LOGO.url);
    expect(hook(m, 'print-image').attributes('src')).toBe(LOGO.print_url);
  });

  it('the server’s reason for refusing a file shows under the picture, and the logo stays', async () => {
    const refusal = { error: { code: 'invalid_payload', message: 'This file is not a PNG image.', fields: { data_base64: 'This file is not a PNG image.' } } };
    const m = await field({ shown: WITH_LOGO, answer: { status: 422, body: refusal } });
    await choose(m, new File(['text'], 'logo.png', { type: 'image/png' }));
    expect(hook(m, 'error').text()).toContain('This file is not a PNG image.');
    expect(hook(m, 'image').attributes('src')).toBe(LOGO.url);
  });

  it('«Remove» takes the logo away at once', async () => {
    const m = await field({ shown: WITH_LOGO, answer: { status: 200, body: { id: '', url: '', print_url: '' } } });
    await hook(m, 'remove').trigger('click');
    await flush();
    await flush();
    expect(m.posted()).toEqual([['/api/business/logo/remove', {}]]);
    expect(hook(m, 'empty').exists()).toBe(true);
    expect(hook(m, 'print').exists()).toBe(false);
  });

  it('a removal that fails says so and keeps the logo', async () => {
    const m = await field({ shown: WITH_LOGO, locale: 'es', answer: { status: 500, body: { error: { code: 'internal_error', message: 'x' } } } });
    await hook(m, 'remove').trigger('click');
    await flush();
    await flush();
    expect(hook(m, 'remove-error').text()).toContain('No se pudo quitar el logo.');
    expect(hook(m, 'image').attributes('src')).toBe(LOGO.url);
  });

  it('a new logo saved elsewhere shows when the business is read again', async () => {
    const m = await field();
    await m.wrapper.setProps({ business: business(WITH_LOGO) });
    expect(hook(m, 'image').attributes('src')).toBe(LOGO.url);
  });

  it('whoever does not run the business sees the logo without changing it, and is told who does', async () => {
    const m = await field({ shown: WITH_LOGO, session: EMPLOYEE, locale: 'es' });
    expect(hook(m, 'image').attributes('src')).toBe(LOGO.url);
    expect(hook(m, 'choose').attributes('disabled')).toBeDefined();
    expect(hook(m, 'others').text()).toBe('Solo el propietario o un administrador cambian el logo.');
  });
});
