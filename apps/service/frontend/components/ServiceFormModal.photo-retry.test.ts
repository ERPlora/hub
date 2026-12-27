// SERVICE-F35: a service saved whose photo was refused is the one the form edits from then on. «Create service» does not
// make it again: what is changed after goes on that service, with the photo. Another photo chosen takes the refused one's
// reason away. A new service that saves closes as it was: Ionic paints it while it leaves, still «New service» (hub#4973).
import { describe, expect, it, vi } from 'vitest';

import { leaveOf } from '../../../../base/frontend/__tests__/leaving-window';
import type { ServiceOut } from '../operations/catalog';
import type { SettingsOut } from '../operations/settings';
import { click, ionValue, mountOpen } from '../__tests__/mount-service';
import { service } from '../__tests__/service';
import ServiceFormModal from './ServiceFormModal.vue';

const CREATE = '/api/service/services';
const UPDATE = '/api/service/services/update';
const UPLOAD = '/api/service/services/image/upload';
const SETTINGS: Partial<SettingsOut> = {
  default_duration: 60,
  default_tax_category_id: 't1',
  default_tax_category_key: 'service.generic',
  default_tax_category_name: 'Service — generic',
};
const REFUSED: [number, unknown] = [503, { error: { code: 'base.photo_not_saved', message: 'The photo could not be saved. Try again.' } }];
const NOT_A_PHOTO: [number, unknown] = [422, { error: { code: 'base.photo_invalid', message: 'That file is not a photo.' } }];

async function setup(opened: ServiceOut | null) {
  const m = await mountOpen(ServiceFormModal, { props: { open: false, service: opened, canChange: true } });
  await m.live();
  await m.result('service.settings.get', SETTINGS);
  const field = (name: string) => m.inDoc(`service-form-${name}`) as HTMLElement & { disabled?: boolean };
  async function chooseFile(file: File) {
    const input = m.inDoc('service-form-image-file') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
  }
  const writes = () => m.sent().filter((call) => call.method === 'POST').map((call) => [call.path, call.body]);
  const failed = () => m.inDoc('service-form-photo-failed');
  const closed = () => expect(m.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  return { ...m, field, chooseFile, writes, failed, closed };
}

describe('ServiceFormModal: a service saved whose photo was refused', () => {
  it('a new one is not created again: «Save changes» edits the service it made, its photo included', async () => {
    const s = await setup(null);
    await ionValue(s.field('name'), 'Beard', 'ionInput');
    await ionValue(s.field('price'), '12', 'ionInput');
    await s.chooseFile(new File(['ABC'], 'mine.png', { type: 'image/png' }));
    await vi.waitFor(() => expect(s.field('image-preview')?.querySelector('img')?.getAttribute('src')).toMatch(/^data:/));
    s.answerBy({ [CREATE]: [201, service('s9', { name: 'Beard', price: 1200, duration_minutes: 60 })], [UPLOAD]: REFUSED });
    await click(s.field('submit'));
    await vi.waitFor(() => expect(s.failed()).not.toBeNull());
    expect(s.field('submit').textContent?.trim()).toBe('Save changes');
    expect(s.inDoc('service-form')?.getAttribute('aria-label')).toBe('Editing service — Beard');
    await ionValue(s.field('price'), '13', 'ionInput');
    s.answerBy({ [UPDATE]: [200, service('s9', { name: 'Beard', price: 1300, duration_minutes: 60 })], [UPLOAD]: [200, service('s9')] });
    await click(s.field('submit'));
    await vi.waitFor(s.closed);
    expect(s.writes()).toEqual([
      [CREATE, expect.objectContaining({ name: 'Beard', price: 1200 })],
      [UPLOAD, { id: 's9', data_base64: 'QUJD' }],
      [UPDATE, { id: 's9', price: 1300 }],
      [UPLOAD, { id: 's9', data_base64: 'QUJD' }],
    ]);
  });

  it('another photo chosen takes the refused one’s reason away, and «Save changes» uploads it', async () => {
    const s = await setup(service('s1', { name: 'Cut', price: 12100 }));
    s.answerBy({ [UPDATE]: [200, service('s1', { name: 'Cut', price: 12100 })], [UPLOAD]: NOT_A_PHOTO });
    await s.chooseFile(new File(['ABC'], 'broken.jpg', { type: 'image/jpeg' }));
    await vi.waitFor(() => expect(s.field('image-preview')?.querySelector('img')?.getAttribute('src')).toMatch(/^data:/));
    await click(s.field('submit'));
    await vi.waitFor(() => expect(s.failed()).not.toBeNull());
    await s.chooseFile(new File(['GOOD'], 'good.png', { type: 'image/png' }));
    await vi.waitFor(() => expect(s.failed()).toBeNull());
    s.answerBy({ [UPDATE]: [200, service('s1', { name: 'Cut', price: 12100 })], [UPLOAD]: [200, service('s1')] });
    await click(s.field('submit'));
    await vi.waitFor(s.closed);
    expect(s.writes().at(-1)).toEqual([UPLOAD, { id: 's1', data_base64: 'R09PRA==' }]);
  });
});

describe('ServiceFormModal: a new service that saves', () => {
  it.each([
    ['no photo', false],
    ['a photo of its own', true],
  ])('with %s, closes showing what it showed when «Create service» was pressed', async (_, photo) => {
    const s = await setup(null);
    await ionValue(s.field('name'), 'Beard', 'ionInput');
    await ionValue(s.field('price'), '12', 'ionInput');
    if (photo) {
      await s.chooseFile(new File(['ABC'], 'mine.png', { type: 'image/png' }));
      await vi.waitFor(() => expect(s.field('image-preview')?.querySelector('img')?.getAttribute('src')).toMatch(/^data:/));
    }
    s.answerBy({ [CREATE]: [201, service('s9', { name: 'Beard', price: 1200, duration_minutes: 60 })], [UPLOAD]: [200, service('s9')] });
    await click(s.field('submit'));
    await vi.waitFor(s.closed);
    const leave = leaveOf('service-form');
    expect([leave?.leaving.title, leave?.leaving.buttons.at(-1)]).toEqual([['New service'], 'Create service']);
    expect(leave?.leaving).toEqual(leave?.pressed);
  });
});
