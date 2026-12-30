// A file the person attached in the chat, inside the input of a write: the model says which one with
// `{"$attachment": …}`, and the page, which has the file, puts it there.
import type { PageCall } from '@erplora/ui/components';

import { formatSize } from './files';

type Attached = PageCall['files'][number];
type Write = (file: Attached) => string;

const MARK = '$attachment';

/** The file `asked` by its number, from 1, or by its name: of two with the same one, the last attached. */
function fileOf(asked: unknown, files: readonly Attached[]): Attached {
  const found = typeof asked === 'number' ? files[asked - 1] : files.findLast(({ name }) => name === asked);
  if (!found) throw new Error(`There is no attachment ${JSON.stringify(asked)} in this conversation: nothing was done. Ask the person to attach the file again.`);
  return found;
}

function written(value: unknown, files: readonly Attached[], write: Write): unknown {
  if (Array.isArray(value)) return value.map((item) => written(item, files, write));
  if (value === null || typeof value !== 'object') return value;
  if (Object.hasOwn(value, MARK)) return write(fileOf((value as Record<string, unknown>)[MARK], files));
  return withAttachments(value as Record<string, unknown>, files, write);
}

/** `input` with each `{"$attachment": …}` as `write` says its file of `files`; throws when there is no such file. */
export function withAttachments(input: Record<string, unknown>, files: readonly Attached[], write: Write): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).map(([name, value]) => [name, written(value, files, write)]));
}

/** What the API takes of a file: its base64, as an upload of a screen sends it. */
export const attachedContent = ({ data }: Attached): string => data;

/** What the person reads of a file: `invoice.pdf (12 KB)`. */
export const attachedName = ({ name, data }: Attached): string => `${name} (${formatSize(atob(data).length, document.documentElement.lang || 'en')})`;
