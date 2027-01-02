// The editor's draft: what `website.site.save` takes (template, theme, content), cut from what `website.site.get`
// answers. The form edits a deep copy, with the address padded to its four lines (one field each); what is sent
// drops the empty ones. The server's 422 (`fields`, keyed by the path of the field) is read back onto the fields.
import type { ImageRef, SiteOut } from '../../../../frontend/generated/operation-types/website';

/** The images of a part of the site as the draft holds them: without the name of their file. */
type Unnamed<T> = T extends ImageRef ? Omit<ImageRef, 'name'> : T extends object ? { [K in keyof T]: Unnamed<T[K]> } : T;

/** What the form edits: every section whole, as `website.site.get` answers them. */
export type Draft = Unnamed<Pick<SiteOut, 'template' | 'theme' | 'content'>>;

/** The address takes four lines at most (the server's bound too). */
export const ADDRESS_LINES = 4;

/** A deep copy of JSON data, also of Vue's reactive or readonly proxies (which `structuredClone` refuses). */
export function copyOf<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** An image as the draft holds it: without the name of its file, which the server writes on every read. */
function unnamed(image: Omit<ImageRef, 'name'>): Omit<ImageRef, 'name'> {
  return { id: image.id, url: image.url };
}

export function toDraft(site: SiteOut): Draft {
  const copy: Draft = copyOf({ template: site.template, theme: site.theme, content: site.content });
  const { topbar, hero, about, gallery } = copy.content;
  topbar.logo = topbar.logo && unnamed(topbar.logo);
  hero.cover = hero.cover && unnamed(hero.cover);
  about.image = about.image && unnamed(about.image);
  gallery.images = gallery.images.map(unnamed);
  const lines = copy.content.location.address_lines;
  copy.content.location.address_lines = [...lines, ...Array<string>(Math.max(0, ADDRESS_LINES - lines.length)).fill('')];
  return copy;
}

/** What goes to the server: the draft without its empty address lines. */
export function toSaveIn(draft: Draft): Draft {
  const copy = copyOf(draft);
  copy.content.location.address_lines = copy.content.location.address_lines.filter((line) => line.trim() !== '');
  return copy;
}

/** Whether two drafts say the same, as the server keeps them: every text without the spaces around it. */
export function sameDraft(a: Draft, b: Draft): boolean {
  const kept = (draft: Draft) => JSON.stringify(toSaveIn(draft), (_key, value: unknown) => (typeof value === 'string' ? value.trim() : value));
  return kept(a) === kept(b);
}

/** The server's message for `path` itself. */
export const errorAt = (fields: Readonly<Record<string, string>> | undefined, path: string): string | undefined => fields?.[path];

/** The server's message for `path`, or for the first field under it. */
export function errorUnder(fields: Readonly<Record<string, string>> | undefined, path: string): string | undefined {
  if (!fields) return undefined;
  if (fields[path]) return fields[path];
  const nested = Object.keys(fields).find((key) => key.startsWith(`${path}.`));
  return nested ? fields[nested] : undefined;
}
