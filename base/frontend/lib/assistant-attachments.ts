// A file the person attached in the chat, inside the input of a write: the model says which one with
// `{"$attachment": …}`, and the page, which has the file, puts it there.
import { type ChatMessage, useAssistant } from '@erplora/ui/components';

import { formatSize } from './files';

interface Attached {
  name: string;
  /** Base64. */
  data: string;
}

const MARK = '$attachment';

/** The files of the conversation in the order they were attached; those from before a reload are kept without data. */
function attachedIn(conversation: ChatMessage[]): Attached[] {
  return conversation.flatMap(({ content }) => (Array.isArray(content) ? content : [])).flatMap((part) => {
    if (part.type === 'input_file') return [{ name: part.filename, data: part.data }];
    if (part.type === 'image_url') return [{ name: part.filename ?? 'image', data: part.image_url.url.split(',')[1] }];
    return [];
  });
}

/** The file `asked` by its number, from 1, or by its name: of two with the same one, the last attached. */
function fileOf(asked: unknown): Attached {
  const files = attachedIn(useAssistant().state.thread.conversation);
  const found = typeof asked === 'number' ? files[asked - 1] : files.findLast(({ name }) => name === asked);
  if (!found) throw new Error(`There is no attachment ${JSON.stringify(asked)} in this conversation: nothing was done. Ask the person to attach the file again.`);
  return found;
}

function written(value: unknown, write: (file: Attached) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => written(item, write));
  if (value === null || typeof value !== 'object') return value;
  if (Object.hasOwn(value, MARK)) return write(fileOf((value as Record<string, unknown>)[MARK]));
  return withAttachments(value as Record<string, unknown>, write);
}

/** `input` with each `{"$attachment": …}` as `write` says its file; throws when there is no such file. */
export function withAttachments(input: Record<string, unknown>, write: (file: Attached) => string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).map(([name, value]) => [name, written(value, write)]));
}

/** What the API takes of a file. */
export const attachedContent = ({ data }: Attached): string => data;

/** What the person reads of a file: `invoice.pdf (12 KB)`. */
export const attachedName = ({ name, data }: Attached): string =>
  `${name} (${formatSize(Math.floor((data.length * 3) / 4), document.documentElement.lang || 'en')})`;
