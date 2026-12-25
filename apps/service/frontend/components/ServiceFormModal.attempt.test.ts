// SERVICE-F01: «Create service» whose answer is lost on its way (hub#4538: the service was created, the answer never
// came, and pressing «Create service» again created another one with the same name). The window says it could not be
// confirmed, and pressing again is the same attempt, which the server answers with the service it had made.
import { describe, expect, it } from 'vitest';

import type { SettingsOut } from '../operations/settings';
import { click, ionValue, mountOpen, settle } from '../__tests__/mount-service';
import { service } from '../__tests__/service';
import ServiceFormModal from './ServiceFormModal.vue';

const CREATE = '/api/service/services';
const SETTINGS: Partial<SettingsOut> = {
  default_duration: 60,
  default_tax_category_id: 't1',
  default_tax_category_key: 'service.generic',
  default_tax_category_name: 'Service — generic',
};

async function setup() {
  const m = await mountOpen(ServiceFormModal, { props: { open: false, service: null, canChange: true } });
  await m.live();
  await m.result('service.settings.get', SETTINGS);
  await ionValue(m.inDoc('service-form-name') as HTMLElement, 'Beard', 'ionInput');
  await ionValue(m.inDoc('service-form-price') as HTMLElement, '12', 'ionInput');
  const create = async () => {
    await click(m.inDoc('service-form-submit') as HTMLElement);
    await settle();
  };
  const keys = () =>
    m.sent()
      .filter((call) => call.path === CREATE)
      .map((call) => (call.body as { attempt_key: string }).attempt_key);
  return { ...m, create, keys };
}

describe('ServiceFormModal, an answer lost on its way', () => {
  it('says the service could not be confirmed, and «Create service» again is the same attempt', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: () => Promise.reject(new TypeError('Failed to fetch')) });
    await s.create();
    expect(s.inDoc('service-form-error')?.textContent?.trim()).toBe(
      'We couldn’t confirm whether the service was created. Creating it again won’t create it twice.',
    );
    s.answerBy({ [CREATE]: [201, service('s9', { name: 'Beard', price: 1200 })] });
    await s.create();
    const [lost, again] = s.keys();
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('says it in Spanish', async () => {
    const s = await setup();
    await s.setLocale('es');
    s.answerBy({ [CREATE]: () => Promise.reject(new TypeError('Failed to fetch')) });
    await s.create();
    expect(s.inDoc('service-form-error')?.textContent?.trim()).toBe(
      'No hemos podido confirmar si el servicio se creó. Si vuelves a crearlo no se duplicará.',
    );
  });

  it('opened again, it is another attempt', async () => {
    const s = await setup();
    s.answerBy({ [CREATE]: () => Promise.reject(new TypeError('Failed to fetch')) });
    await s.create();
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.inDoc('service-form-error')).toBeNull();
    await ionValue(s.inDoc('service-form-name') as HTMLElement, 'Beard', 'ionInput');
    await ionValue(s.inDoc('service-form-price') as HTMLElement, '12', 'ionInput');
    await s.create();
    const [lost, reopened] = s.keys();
    expect(reopened).not.toBe(lost);
  });
});
