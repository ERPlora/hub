import { FilePicker } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { click, flush, settle } from '../__tests__/mount-inbox';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { approved, setup } from '../__tests__/template-form';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const photo = (name = 'carta.jpg', bytes: BlobPart = JPEG, type = 'image/jpeg') => new File([bytes], name, { type });
const MEDIA = '/p/media/0193a5b2c3d47e8f9a0b1c2d3e4f5a6b/whatsapp_inbox/samples';
const SAMPLE = { id: 's1', header_format: 'IMAGE', content_type: 'image/jpeg', size: 6, name: 'carta.jpg', url: `${MEDIA}/0123456789abcdef.jpg` } as const;
const VIDEO = { id: 's2', header_format: 'VIDEO', content_type: 'video/mp4', size: 6, name: 'otono.mp4', url: `${MEDIA}/fedcba9876543210.mp4` } as const;

type Setup = Awaited<ReturnType<typeof setup>>;

/** Picks `file` in the header's file input, as the browser's picker does. */
async function pick(s: Setup, file: File): Promise<void> {
  const input = s.field('header-file-input') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await flush();
  await settle();
}

describe('TemplateFormModal: a header with a file (WHATSAPP_INBOX-F29)', () => {
  it('«Photo» asks for its file, keeps it in the business’s files and sends the template with it', async () => {
    const s = await setup();
    expect(s.field('header-format').value).toBe('TEXT');
    await s.choose('header-format', 'IMAGE');
    expect(s.field('header')).toBeNull();
    expect(s.field('header-file-rules').textContent).toContain('JPEG or PNG, up to 5 MB');
    expect(s.field('header-file-input').getAttribute('accept')).toBe('image/jpeg,image/png');
    await s.type('name', 'promo_otono');
    await s.type('body', '¡Oferta de otoño!');
    expect(await markedOnPress(s.submit())).toEqual([]); // no file yet
    expect(s.field('header-file-error').textContent).toContain('Choose the file of the header.');
    s.answer(201, SAMPLE);
    await pick(s, photo());
    expect(s.field('header-file-name').textContent).toContain('carta.jpg');
    expect(s.submit().disabled).toBe(false);
    s.answer(201, approved({ id: 't9', name: 'promo_otono', status: 'DRAFT', header_format: 'IMAGE', header: '', header_sample: SAMPLE }));
    await click(s.submit());
    await flush();
    const [upload, creation] = s.sent();
    expect(upload).toEqual({
      method: 'POST',
      path: '/api/whatsapp_inbox/templates/samples',
      query: {},
      body: { header_format: 'IMAGE', name: 'carta.jpg', content_base64: '/9j/4AAQ' },
    });
    expect(creation.path).toBe('/api/whatsapp_inbox/templates');
    expect(creation.body).toMatchObject({ header_format: 'IMAGE', header: '', header_sample: 's1' });
  });

  it('a video or a document asks for its own type', async () => {
    const s = await setup();
    await s.choose('header-format', 'VIDEO');
    expect(s.field('header-file-rules').textContent).toContain('MP4, up to 16 MB');
    await s.choose('header-format', 'DOCUMENT');
    expect(s.field('header-file-rules').textContent).toContain('PDF, up to 25 MB');
    expect(s.field('header-file-input').getAttribute('accept')).toBe('application/pdf');
  });

  it('its button opens a file picker titled like the button, for one file of the header’s type', async () => {
    const s = await setup();
    await s.choose('header-format', 'IMAGE');
    const picker = s.wrapper.findComponent(FilePicker);
    expect([picker.props('title'), picker.props('accept'), picker.props('multiple')]).toEqual(['Choose file', 'image/jpeg,image/png', false]);
    const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      await click(s.field('header-file-choose'));
      expect(opened.mock.contexts).toEqual([s.field('header-file-input')]);
    } finally {
      opened.mockRestore();
    }
  });

  it('a file of another type, or too heavy, is said under the field and never uploaded', async () => {
    const s = await setup();
    await s.choose('header-format', 'IMAGE');
    await pick(s, photo('anim.gif', new Uint8Array([0x47, 0x49, 0x46]), 'image/gif'));
    expect(s.field('header-file-error').textContent).toContain('Choose a JPEG or PNG photo.');
    await pick(s, photo('enorme.jpg', new Uint8Array(5 * 1024 * 1024 + 1)));
    expect(s.field('header-file-error').textContent).toContain('This file weighs more than 5 MB: choose a lighter one.');
    expect(s.sent()).toEqual([]);
    expect(s.field('header-file-name')).toBeNull();
  });

  it('the Hub refusing the file says its reason under the field', async () => {
    const s = await setup();
    await s.choose('header-format', 'IMAGE');
    const message = 'Choose a JPEG or PNG photo.';
    s.answer(422, { error: { code: 'invalid_payload', message, fields: { content_base64: message } } });
    await pick(s, photo());
    expect(s.field('header-file-error').textContent).toContain(message);
    expect(s.field('header-file-name')).toBeNull();
  });

  it('no space left in the plan for files is said under the field, as Files says it', async () => {
    const s = await setup(null, 'es');
    await s.choose('header-format', 'IMAGE');
    const message = 'No queda espacio para ese archivo: tu plan incluye 1 GB.';
    s.answer(409, { error: { code: 'base.file_no_space', message } });
    await pick(s, photo());
    expect(s.field('header-file-error').textContent).toContain(message);
    expect(s.field('header-file-name')).toBeNull();
  });

  // A refusal of the file goes as soon as another file is kept, before sending again: no field of the form is typed in,
  // the window takes it away itself (hub#1448).
  it('a refusal of the template’s file on saving is said under it, and goes once another file is kept', async () => {
    const s = await setup();
    await s.choose('header-format', 'IMAGE');
    await s.type('name', 'promo_otono');
    await s.type('body', 'Hola');
    s.answer(201, SAMPLE);
    await pick(s, photo());
    const message = "Choose the header's file: Meta reviews the template with it.";
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the fields.', fields: { header_sample: message } } });
    await click(s.submit());
    await flush();
    await settle();
    expect(s.field('header-file-error').textContent).toContain(message);
    s.answer(201, { ...SAMPLE, id: 's2' });
    await pick(s, photo());
    expect(s.field('header-file-error')).toBeNull();
    expect(s.sent().filter((call) => call.path === '/api/whatsapp_inbox/templates')).toHaveLength(1);
  });

  it('the photo just kept shows its thumbnail next to its name', async () => {
    const s = await setup();
    await s.choose('header-format', 'IMAGE');
    expect(s.field('header-file-preview')).toBeNull();
    s.answer(201, SAMPLE);
    await pick(s, photo());
    const thumbnail = s.field('header-file-preview-image');
    expect([thumbnail?.tagName, thumbnail?.getAttribute('src'), thumbnail?.getAttribute('alt')]).toEqual(['IMG', SAMPLE.url, 'carta.jpg']);
    expect(s.field('header-file-preview').contains(s.field('header-file-name'))).toBe(true);
    expect(s.field('header-file-preview-loading')).not.toBeNull();
    thumbnail.dispatchEvent(new Event('load'));
    await settle();
    expect(s.field('header-file-preview-loading')).toBeNull();
    expect(s.field('header-file-preview-error')).toBeNull();
  });

  it('a video shows its first frame; one that cannot be shown says so and keeps its name', async () => {
    const s = await setup();
    await s.choose('header-format', 'VIDEO');
    s.answer(201, VIDEO);
    await pick(s, new File([new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70])], 'otono.mp4', { type: 'video/mp4' }));
    const video = s.field('header-file-preview-video') as HTMLVideoElement;
    expect([video.tagName, video.getAttribute('src'), video.getAttribute('preload')]).toEqual(['VIDEO', `${VIDEO.url}#t=0.1`, 'metadata']);
    video.dispatchEvent(new Event('error'));
    await settle();
    expect(s.field('header-file-preview-error').textContent).toContain('The video could not be shown.');
    expect(s.field('header-file-name').textContent).toContain('otono.mp4');
  });

  it('editing a template with a photo shows its file and keeps it without uploading it again', async () => {
    const s = await setup(approved({ header_format: 'IMAGE', header: '', header_sample: SAMPLE, supported: false, sendable: false }));
    expect(s.field('header-format').value).toBe('IMAGE');
    expect(s.field('header-file-name').textContent).toContain('carta.jpg');
    expect(s.field('header-file-preview-image').getAttribute('src')).toBe(SAMPLE.url);
    expect([s.field('header-file-choose').textContent?.trim(), s.field('header-file-choose').title]).toEqual(['', 'Change file']);
    expect(s.wrapper.findComponent(FilePicker).props('title')).toBe('Change file');
    s.answer(200, approved());
    await click(s.submit());
    await flush();
    const [update] = s.sent();
    expect(update.path).toBe('/api/whatsapp_inbox/templates/update');
    expect(update.body).toMatchObject({ id: 't1', header_format: 'IMAGE', header: '', header_sample: 's1' });
  });

  it('a text header sends what it always sent', async () => {
    const s = await setup(approved());
    s.answer(200, approved());
    await click(s.submit());
    await flush();
    const [update] = s.sent();
    expect(update.body).not.toHaveProperty('header_format');
    expect(update.body).not.toHaveProperty('header_sample');
    expect(update.body).toMatchObject({ header: 'Tu cita' });
  });

  it('speaks Spanish', async () => {
    const s = await setup(null, 'es');
    await s.choose('header-format', 'IMAGE');
    s.answer(201, SAMPLE);
    await pick(s, photo());
    s.field('header-file-preview-image').dispatchEvent(new Event('error'));
    await settle();
    expect(s.field('header-file-preview-error').textContent).toContain('No se ha podido mostrar la foto.');
    await s.choose('header-format', 'DOCUMENT');
    expect(s.field('header-format').label).toBe('Tipo de cabecera');
    expect(s.field('header-file-rules').textContent).toContain('PDF, hasta 25 MB');
    expect([s.field('header-file-choose').textContent?.trim(), s.field('header-file-choose').title]).toEqual(['', 'Elegir archivo']);
    expect(s.field('header-file-empty').textContent).toContain('Ningún archivo elegido');
  });
});
