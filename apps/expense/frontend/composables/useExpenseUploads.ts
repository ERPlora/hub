import { useCommand, type UseCommand } from '@erplora/ui/sdk';
import { toast } from '@erplora/ui/shell';
import { computed, readonly, ref, watch, type Ref } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { bytesToBase64 } from '../../../../base/frontend/lib/data';
import type { ExpenseRow } from '../operations/expense';

export interface UploadFailure {
  id: string;
  file: File;
  message: string;
}

/** `open` follows the notice of a file already uploaded; `review` opens the expense of a file uploaded alone. */
export interface UploadLinks {
  open: (id: string) => void;
  review: (id: string) => void;
}

interface UploadState {
  command: UseCommand<'expense.expense.upload'>;
  source: Ref<readonly ExpenseRow[]>;
  links: UploadLinks;
  t: (key: string) => string;
  drafts: Ref<ExpenseRow[]>;
  failures: Ref<UploadFailure[]>;
  actual: Map<string, string>;
  tracked: Ref<string[]>;
  finished: Ref<string[]>;
  total: Ref<number>;
  queue: Promise<void>;
}

/** One file on its way: its provisional row, and whether it was uploaded alone. */
interface UploadJob {
  file: File;
  temporary: string;
  alone: boolean;
}

function provisional(file: File): ExpenseRow {
  const now = new Date().toISOString();
  return {
    id: `upload-${crypto.randomUUID()}`, title: file.name, status: 'reading', kind: 'invoice', supplier_name: '', supplier_tax_id: '',
    number: '', issue_date: null, base: 0, vat: 0, total: 0, category: '', paid: false, due_date: null, registry_year: null,
    registry_number: null, registry: '', reading_failure: '', possible_duplicate: false, no_data: false, file_name: file.name,
    created_at: now, updated_at: now,
  };
}

function removeDraft(state: UploadState, id: string): void {
  state.drafts.value = state.drafts.value.filter((row) => row.id !== id);
  state.actual.delete(id);
}

function syncBatch(state: UploadState, rows: readonly ExpenseRow[]): void {
  for (const [temporary, id] of state.actual) {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row) continue;
    state.drafts.value = state.drafts.value.filter((candidate) => candidate.id !== temporary);
    if (row.status !== 'reading' && !state.finished.value.includes(id)) {
      state.finished.value.push(id);
      state.actual.delete(temporary);
    }
  }
  if (state.tracked.value.length && state.tracked.value.every((id) => state.finished.value.includes(id))) {
    state.tracked.value = [];
    state.finished.value = [];
    state.total.value = 0;
  }
}

function existing(state: UploadState, id: string, job: UploadJob): void {
  removeDraft(state, job.temporary);
  state.total.value = Math.max(0, state.total.value - 1);
  if (job.alone) state.links.review(id);
  toast({
    message: state.t('expense.upload.existing'),
    tone: 'warning',
    action: job.alone ? undefined : { label: state.t('expense.upload.openExisting'), run: () => state.links.open(id) },
  });
}

async function sendFile(state: UploadState, job: UploadJob): Promise<void> {
  const { file, temporary } = job;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const answer = await state.command.run({ name: file.name, content_base64: bytesToBase64(bytes) });
    if (answer.existing) return existing(state, answer.expense.id, job);
    state.actual.set(temporary, answer.expense.id);
    state.tracked.value.push(answer.expense.id);
    syncBatch(state, state.source.value);
    if (job.alone) state.links.review(answer.expense.id);
  } catch (error) {
    removeDraft(state, temporary);
    state.total.value = Math.max(0, state.total.value - 1);
    state.failures.value.push({ id: crypto.randomUUID(), file, message: error instanceof Error ? error.message : String(error) });
  }
}

async function addFiles(state: UploadState, files: File[]): Promise<void> {
  if (!files.length) return;
  state.total.value += files.length;
  const alone = files.length === 1;
  for (const file of files) {
    const row = provisional(file);
    state.drafts.value.push(row);
    // One upload at a time, also across drops, so a batch never trips the server's request limit.
    state.queue = state.queue.then(() => sendFile(state, { file, temporary: row.id, alone }));
  }
  await state.queue;
}

export function useExpenseUploads(source: Ref<readonly ExpenseRow[]>, links: UploadLinks) {
  const { t } = useBaseI18n();
  const state: UploadState = {
    command: useCommand('expense.expense.upload'), source, links, t, drafts: ref([]), failures: ref([]),
    actual: new Map(), tracked: ref([]), finished: ref([]), total: ref(0), queue: Promise.resolve(),
  };
  const progress = computed(() => {
    const remaining = state.tracked.value.filter((id) => !state.finished.value.includes(id));
    return remaining.length ? { done: Math.min(state.finished.value.length + 1, state.total.value), total: state.total.value } : null;
  });
  watch(source, (rows) => syncBatch(state, rows), { immediate: true });
  async function retry(failure: UploadFailure): Promise<void> {
    state.failures.value = state.failures.value.filter((candidate) => candidate.id !== failure.id);
    await addFiles(state, [failure.file]);
  }
  return {
    rows: readonly(state.drafts), failures: readonly(state.failures), progress,
    upload: (files: File[]) => addFiles(state, files), retry,
  };
}
