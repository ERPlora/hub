// The image of a product, a service or a set menu: the initials over the name's colour that stand in for a missing photo, what a form keeps while the person
// chooses (a library image, a photo of their own read on the device, or none), the one step it sends once the record is
// saved, and that step's failure kept for «Retry» (the record saved, the photo not), with the saved record the window
// edits from then on, so that saving again does not create it twice.
import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';

import {
  draftOf,
  imageStep,
  initials,
  MAX_PHOTO_BYTES,
  readPhoto,
  tileGradient,
  useImageSave,
  type ImageDraft,
} from './item-image';

const NONE: ImageDraft = { reference: '', url: '', data: null };

/** A file of `size` bytes and `type`, named `name`. */
function file(size: number, type: string, name = 'photo.png'): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe('initials and tileGradient', () => {
  it('takes the first letter of the first two words, upper-cased', () => {
    expect(initials('café con leche')).toBe('CC');
    expect(initials('  Tostada ')).toBe('T');
    expect(initials('')).toBe('');
  });

  it('gives the same name the same colour and another name another', () => {
    expect(tileGradient('Coffee')).toBe(tileGradient('Coffee'));
    expect(tileGradient('Coffee')).toMatch(/^linear-gradient\(135deg, hsl\(\d+ 42% 38%\), hsl\(\d+ 44% 26%\)\)$/);
    expect(tileGradient('Coffee')).not.toBe(tileGradient('Tea'));
  });
});

describe('draftOf', () => {
  it('starts from what the record has: its reference and where it is served', () => {
    expect(draftOf({ image: 'catalog:hospitality/americano', image_url: '/p/catalog/hospitality/americano.webp' })).toEqual({
      reference: 'catalog:hospitality/americano',
      url: '/p/catalog/hospitality/americano.webp',
      data: null,
    });
  });

  it('a new record, or one from before the photos, has none', () => {
    expect(draftOf(null)).toEqual(NONE);
    expect(draftOf({})).toEqual(NONE);
  });
});

describe('imageStep', () => {
  it('sends nothing when the image did not change (its own photo included)', () => {
    expect(imageStep('', NONE)).toEqual({ kind: 'none' });
    expect(imageStep('file:inventory/products/a.webp', { reference: 'file:inventory/products/a.webp', url: '/p/media/a', data: null })).toEqual({
      kind: 'none',
    });
  });

  it('sets the library image chosen, or clears the one it had', () => {
    expect(imageStep('', { reference: 'catalog:hospitality/americano', url: '/x', data: null })).toEqual({
      kind: 'set',
      image: 'catalog:hospitality/americano',
    });
    expect(imageStep('catalog:hospitality/americano', NONE)).toEqual({ kind: 'set', image: '' });
  });

  it('uploads a photo of its own chosen on the device, whatever it had', () => {
    expect(imageStep('catalog:hospitality/americano', { reference: '', url: 'data:image/png;base64,QUJD', data: 'QUJD' })).toEqual({
      kind: 'upload',
      data: 'QUJD',
    });
  });
});

describe('readPhoto', () => {
  it('reads a JPG, PNG or WebP of up to 2 MB: the preview and its base64', async () => {
    const read = await readPhoto(new File(['ABC'], 'a.png', { type: 'image/png' }));
    expect(read).toEqual({ ok: true, url: 'data:image/png;base64,QUJD', data: 'QUJD' });
    expect((await readPhoto(file(MAX_PHOTO_BYTES, 'image/webp'))).ok).toBe(true);
    expect((await readPhoto(file(10, 'image/jpeg'))).ok).toBe(true);
  });

  it('refuses a photo past 2 MB without reading it', async () => {
    expect(MAX_PHOTO_BYTES).toBe(2 * 1024 * 1024);
    expect(await readPhoto(file(MAX_PHOTO_BYTES + 1, 'image/png'))).toEqual({ ok: false, reason: 'too_big' });
  });

  it('refuses what is not a JPG, PNG or WebP; a file with no type goes by its extension', async () => {
    expect(await readPhoto(file(10, 'application/pdf', 'menu.pdf'))).toEqual({ ok: false, reason: 'not_a_photo' });
    expect(await readPhoto(file(10, 'image/gif', 'a.gif'))).toEqual({ ok: false, reason: 'not_a_photo' });
    expect(await readPhoto(file(10, '', 'notes.txt'))).toEqual({ ok: false, reason: 'not_a_photo' });
    expect((await readPhoto(file(10, '', 'IMG_0001.JPG'))).ok).toBe(true);
  });
});

describe('useImageSave', () => {
  type Saved = { id: string; image: string };
  const OWN: ImageDraft = { reference: '', url: 'data:,', data: 'QUJD' };

  /** A window opened on `record` (`null`: a new one) with `draft` in «Photo». */
  function opened(record: Saved | null, draft: ImageDraft = NONE) {
    const steps = { set: vi.fn(async () => ({})), upload: vi.fn(async () => ({})) };
    const shown = ref<ImageDraft>(draft);
    const photo = useImageSave<Saved>(steps, shown);
    photo.reset(record);
    return { steps, shown, photo };
  }

  it('does nothing when the image did not change', async () => {
    const { steps, photo } = opened({ id: 'p1', image: '' });
    expect(await photo.save({ id: 'p1', image: '' })).toBe(true);
    expect(steps.set).not.toHaveBeenCalled();
    expect(steps.upload).not.toHaveBeenCalled();
  });

  it('sets or uploads for the saved record, saying «uploading» only while a photo goes up', async () => {
    const { steps, photo } = opened(null, OWN);
    let release: () => void = () => undefined;
    steps.upload.mockImplementation(() => new Promise((resolve) => (release = () => resolve({}))));
    const going = photo.save({ id: 'p1', image: '' });
    expect([photo.pending.value, photo.uploading.value]).toEqual([true, true]);
    release();
    expect(await going).toBe(true);
    expect(steps.upload).toHaveBeenCalledWith('p1', 'QUJD');
    expect([photo.pending.value, photo.uploading.value]).toEqual([false, false]);

    const cleared = opened({ id: 'p2', image: 'catalog:a/b' });
    expect(await cleared.photo.save({ id: 'p2', image: 'catalog:a/b' })).toBe(true);
    expect(cleared.steps.set).toHaveBeenCalledWith('p2', '');
  });

  it('judges the step against the image the form opened with: a photo changed meanwhile elsewhere stays', async () => {
    const { steps, photo } = opened({ id: 'p1', image: 'catalog:a/b' }, { reference: 'catalog:a/b', url: '/x', data: null });
    expect(await photo.save({ id: 'p1', image: 'catalog:c/d' })).toBe(true);
    expect(steps.set).not.toHaveBeenCalled();
  });

  it('keeps a refusal with its record and its message, and a new try clears it', async () => {
    const { steps, photo } = opened({ id: 'p1', image: '' }, OWN);
    steps.upload.mockRejectedValueOnce(new ApiError(503, 'base.photo_not_saved', 'The photo could not be saved. Try again.'));
    expect(await photo.save({ id: 'p1', image: '' })).toBe(false);
    expect(photo.failure.value).toEqual({ id: 'p1', reason: 'The photo could not be saved. Try again.' });
    expect(photo.pending.value).toBe(false);
    expect(await photo.save({ id: 'p1', image: '' })).toBe(true);
    expect(photo.failure.value).toBeNull();
  });

  it('a failure with no message keeps an empty reason (the form says its own)', async () => {
    const { steps, photo } = opened({ id: 'p1', image: '' }, { reference: 'catalog:a/b', url: '/x', data: null });
    steps.set.mockRejectedValueOnce('offline');
    expect(await photo.save({ id: 'p1', image: '' })).toBe(false);
    expect(photo.failure.value).toEqual({ id: 'p1', reason: '' });
  });

  // The window closes on that answer, and Ionic paints it while it leaves: on the record it opened on, a new one is still
  // «New product» with «Save», never «Editing product — …» with «Save changes» (hub#4973).
  it('a save whose image went, or had none to send, leaves the window on the record it opened on, as it closes', async () => {
    const fresh = opened(null, OWN);
    expect(await fresh.photo.save({ id: 'p9', image: '' })).toBe(true);
    const plain = opened(null);
    expect(await plain.photo.save({ id: 'p8', image: '' })).toBe(true);
    const edited = opened({ id: 'p1', image: '' });
    expect(await edited.photo.save({ id: 'p1', image: 'catalog:a/b' })).toBe(true);
    expect([fresh.photo.record.value, plain.photo.record.value, edited.photo.record.value]).toEqual([null, null, { id: 'p1', image: '' }]);
  });

  it('while a photo goes up the window is still on the record it opened on', async () => {
    const { steps, photo } = opened(null, OWN);
    let release: () => void = () => undefined;
    steps.upload.mockImplementation(() => new Promise((resolve) => (release = () => resolve({}))));
    const going = photo.save({ id: 'p9', image: '' });
    expect(photo.record.value).toBeNull();
    release();
    await going;
  });

  it('the record a save answered is the one the window edits from then on, also when its photo was refused', async () => {
    const { steps, photo } = opened(null, OWN);
    expect(photo.record.value).toBeNull();
    steps.upload.mockRejectedValueOnce(new ApiError(503, 'base.photo_not_saved', 'The photo could not be saved. Try again.'));
    expect(await photo.save({ id: 'p9', image: '' })).toBe(false);
    expect(photo.record.value).toEqual({ id: 'p9', image: '' });
  });

  it('another photo chosen after a refusal takes the refused one’s reason away; the record stays the saved one', async () => {
    const { steps, shown, photo } = opened(null, OWN);
    steps.upload.mockRejectedValueOnce(new ApiError(422, 'base.photo_invalid', 'That file is not a photo.'));
    await photo.save({ id: 'p9', image: '' });
    expect(photo.failure.value).not.toBeNull();
    shown.value = { reference: '', url: 'data:,', data: 'R09PRA==' };
    await nextTick();
    expect(photo.failure.value).toBeNull();
    expect(photo.record.value).toEqual({ id: 'p9', image: '' });
  });

  it('opening again starts from the record it opens on, with no refusal', async () => {
    const { steps, photo } = opened(null, OWN);
    steps.upload.mockRejectedValueOnce('offline');
    await photo.save({ id: 'p9', image: '' });
    photo.reset({ id: 'p2', image: 'catalog:a/b' });
    expect(photo.failure.value).toBeNull();
    expect(photo.record.value).toEqual({ id: 'p2', image: 'catalog:a/b' });
    photo.reset(null);
    expect(photo.record.value).toBeNull();
  });
});
