// A whole file an operation answers with (the CSV of an export, an invoice's PDF, the list of a screen) is for the person,
// not for the model: the panel offers it to download under the answer, as the screen's button saves it, and the model hears
// the rest of the answer and that the file is there. It is told by its shape, the one every such answer of the Hub has: its
// `filename`, its `content_type` and its content, in base64 under `content_base64` or as a text under `content` or `csv`.
import type { HandedFile } from '@erplora/ui/components';

import { bytesToBase64 } from './data';

/** What the model hears in place of the file, as the server's assistant tells it (base/assistant/handed_files.py). */
export const HANDED =
  'The file is under your answer, for the person to download with its button: say so, by its name. Never write its content in the answer.';

const IN_BASE64 = 'content_base64';
const FILE_DATA = [IN_BASE64, 'content', 'csv'];
const CSV = 'text/csv';
/** Excel reads a CSV as UTF-8 only with it, and every export button of the Hub saves a CSV so. */
const BOM = '﻿';

/** What the model hears of an answer with a file, and the file. */
export interface ReadFile {
  told: Record<string, unknown>;
  handed: HandedFile;
}

/** The file as the panel takes it, in base64: as it came if it came so; a text in UTF-8, a CSV with the mark Excel needs. */
function inBase64(datum: string, contentType: string, content: string): string {
  if (datum === IN_BASE64) return content;
  const text = contentType === CSV && !content.startsWith(BOM) ? BOM + content : content;
  return bytesToBase64(new TextEncoder().encode(text));
}

/** The file `result` brings and the rest of it; none when it brings no file. */
export function readFile(result: unknown): ReadFile | null {
  if (typeof result !== 'object' || result === null) return null;
  const answer = result as Record<string, unknown>;
  const { filename, content_type: contentType } = answer;
  const datum = FILE_DATA.find((name) => typeof answer[name] === 'string');
  if (typeof filename !== 'string' || typeof contentType !== 'string' || !datum) return null;
  const { [datum]: content, ...rest } = answer;
  return {
    told: { ...rest, handed: HANDED },
    handed: { filename, content_type: contentType, content: inBase64(datum, contentType, content as string) },
  };
}
