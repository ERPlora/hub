import { base64ToBlob } from '../../../../base/frontend/lib/data';

/** A file the server hands over in base64: an invoice's or a quote's PDF, a list in Excel. */
export interface ServerFile {
  filename: string;
  content_type: string;
  content_base64: string;
}

export function downloadable(file: ServerFile): { filename: string; blob: Blob } {
  return { filename: file.filename, blob: base64ToBlob(file.content_base64, file.content_type) };
}
