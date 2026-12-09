// The uploads of Files go up one at a time. What is chosen or dropped while others are going up waits behind them in
// the same run, as in Google Drive: the count grows («Uploading 2 of 3…») and the run ends with a single notice.
import { computed, ref } from 'vue';

import { tooLarge } from './files';
import { readAsBase64 } from './upload';

/** The file going up now is `done + 1` of `total`. */
export interface UploadProgress {
  done: number;
  total: number;
}

/** What a run left, from its first file to the last one that joined it. */
export interface UploadOutcome {
  saved: number;
  /** The names the server kept a file under because the folder already had one with its name. */
  renamed: string[];
  /** One sentence for each file that was not kept. */
  failures: string[];
}

export interface FileUploadsOptions {
  send: (body: { folder: string; name: string; content_base64: string }) => Promise<{ name: string }>;
  /** The sentence for a file that was not kept, refused here or by the server (`failure` carries its `code`). */
  refused: (file: File, failure: unknown) => string;
  /** Once per run, when nothing is left waiting. */
  finished: (outcome: UploadOutcome) => void;
}

const TOO_LARGE = { code: 'base.file_too_large' };

export function useFileUploads(options: FileUploadsOptions) {
  const waiting: { file: File; folder: string }[] = [];
  const done = ref(0);
  const total = ref(0);

  async function keep(file: File, folder: string, outcome: UploadOutcome): Promise<void> {
    if (tooLarge(file.size)) {
      outcome.failures.push(options.refused(file, TOO_LARGE));
      return;
    }
    try {
      const answer = await options.send({ folder, name: file.name, content_base64: await readAsBase64(file) });
      outcome.saved += 1;
      if (answer.name !== file.name.trim().normalize('NFC')) outcome.renamed.push(answer.name);
    } catch (failure) {
      outcome.failures.push(options.refused(file, failure));
    }
  }

  async function run(): Promise<void> {
    const outcome: UploadOutcome = { saved: 0, renamed: [], failures: [] };
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      await keep(next.file, next.folder, outcome);
      done.value += 1;
    }
    done.value = 0;
    total.value = 0;
    options.finished(outcome);
  }

  /** Uploads the files into the folder: now, or behind the ones already going up. */
  function add(files: readonly File[], folder: string): void {
    if (!files.length) return;
    waiting.push(...files.map((file) => ({ file, folder })));
    const idle = !total.value;
    total.value += files.length;
    if (idle) void run();
  }

  const progress = computed<UploadProgress | null>(() => (total.value ? { done: done.value, total: total.value } : null));
  return { progress, add };
}
