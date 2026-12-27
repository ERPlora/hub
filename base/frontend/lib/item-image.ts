// The image of a product, a service or a set menu. A form keeps a draft while the person chooses (an image of the shared library, a photo of their own read
// on the device, or none) and sends one step once the record is saved: `set_image` for a library image or none,
// `upload_image` for a photo of its own (the server makes it a 512 × 512 WebP). The step's refusal is kept for «Retry»:
// the record saved, the photo not, and it keeps the one it had. The record saved is then the one the form edits, so
// saving again changes it with what was typed since, instead of making another. A save whose step went (or had none)
// closes the form on the record it opened on: Ionic paints it while it leaves, and a new one stays «New …» (hub#4973).
import { type Ref, shallowRef, watch } from 'vue';

/** The largest photo the Hub takes (`base/images.py` `MAX_UPLOAD_BYTES`). */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
/** The photos the Hub takes; a file the device hands over with no type goes by its extension. */
export const PHOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_EXTENSION = /\.(jpe?g|png|webp)$/i;

/** The first letter of the first two words, upper-cased: what stands in for a missing photo. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();
}

function hue(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return Math.abs(hash) % 360;
}

/** The stable colour behind the initials, derived from the name (the same item always looks the same). */
export function tileGradient(name: string): string {
  const h = hue(name);
  return `linear-gradient(135deg, hsl(${h} 42% 38%), hsl(${(h + 38) % 360} 44% 26%))`;
}

/** What a form shows in «Photo» and will save. */
export interface ImageDraft {
  /** `catalog:<folder>/<name>`, the record's own `file:…` (untouched), or `''`: none. */
  reference: string;
  /** What `<img>` shows: where the Hub serves it, the chosen photo as a data URL, or `''` (the initials). */
  url: string;
  /** A photo of its own chosen on the device, in base64, to upload after the save; `null` otherwise. */
  data: string | null;
}

/** The draft a form opens with: what the record has (nothing for a new one). */
export function draftOf(record: { image?: string; image_url?: string } | null | undefined): ImageDraft {
  return { reference: record?.image ?? '', url: record?.image_url ?? '', data: null };
}

export type ImageStep = { kind: 'none' } | { kind: 'set'; image: string } | { kind: 'upload'; data: string };

/** What to send once the record is saved, from the image it had (`original`) and the draft. */
export function imageStep(original: string, draft: ImageDraft): ImageStep {
  if (draft.data) return { kind: 'upload', data: draft.data };
  if (draft.reference === original) return { kind: 'none' };
  return { kind: 'set', image: draft.reference };
}

export type PhotoRead = { ok: true; url: string; data: string } | { ok: false; reason: 'too_big' | 'not_a_photo' };

function isPhoto(file: File): boolean {
  return file.type ? PHOTO_TYPES.includes(file.type) : PHOTO_EXTENSION.test(file.name);
}

function dataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(file);
  });
}

/** A photo chosen on the device, checked as the Hub checks it (type and 2 MB) before it is read: its preview and its
 *  base64. A file the device cannot read is not a photo either. */
export async function readPhoto(file: File): Promise<PhotoRead> {
  if (!isPhoto(file)) return { ok: false, reason: 'not_a_photo' };
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, reason: 'too_big' };
  let url: string;
  try {
    url = await dataUrl(file);
  } catch {
    return { ok: false, reason: 'not_a_photo' };
  }
  const comma = url.indexOf(',');
  return { ok: true, url, data: comma >= 0 ? url.slice(comma + 1) : '' };
}

/** The two operations of the record's image, bound to its app (`<app>.<entity>.set_image`, `.upload_image`). */
export interface ImageSteps {
  set(id: string, image: string): Promise<unknown>;
  upload(id: string, data: string): Promise<unknown>;
}

/** What a form saves with its image: the record as the server answers it. */
export interface ImageRecord {
  id: string;
  image?: string;
}

export interface ImageSave<R extends ImageRecord> {
  /** The record the form edits: the one it opened on (`null`: a new one, not made yet) and, once its photo was refused,
   *  the record that save answered, which saving again edits. */
  record: Ref<R | null>;
  /** The last step refused: the record it was for and the server's message (`''`: none, the form says its own). */
  failure: Ref<{ id: string; reason: string } | null>;
  /** A step is on its way. */
  pending: Ref<boolean>;
  /** A photo of its own is going up («Uploading photo…»). */
  uploading: Ref<boolean>;
  /** The record's write answered `saved`: the draft's step goes for it, and if refused the form edits it from now on.
   *  Whether the image is now as the draft says. */
  save(saved: R): Promise<boolean>;
  /** The form opens on `record` (`null`: a new one). */
  reset(record: R | null): void;
}

/** The image step of the form whose «Photo» is `draft`. Another photo chosen takes a refused one's reason away. */
export function useImageSave<R extends ImageRecord>(steps: ImageSteps, draft: Ref<ImageDraft>): ImageSave<R> {
  const record: Ref<R | null> = shallowRef(null);
  const failure = shallowRef<{ id: string; reason: string } | null>(null);
  const pending = shallowRef(false);
  const uploading = shallowRef(false);
  /** The image the record had when the form opened: the step is what the person changed since, so a photo changed
   *  meanwhile elsewhere is not overwritten, and a refused photo leaves it as it was. */
  let opening = '';

  watch(draft, () => {
    failure.value = null;
  });

  async function save(saved: R): Promise<boolean> {
    const step = imageStep(opening, draft.value);
    failure.value = null;
    if (step.kind === 'none') return true;
    pending.value = true;
    uploading.value = step.kind === 'upload';
    try {
      if (step.kind === 'set') await steps.set(saved.id, step.image);
      else await steps.upload(saved.id, step.data);
      return true;
    } catch (reason) {
      record.value = saved;
      failure.value = { id: saved.id, reason: reason instanceof Error ? reason.message.trim() : '' };
      return false;
    } finally {
      pending.value = false;
      uploading.value = false;
    }
  }

  return {
    record,
    failure,
    pending,
    uploading,
    save,
    reset: (opened) => {
      record.value = opened;
      opening = opened?.image ?? '';
      failure.value = null;
    },
  };
}
