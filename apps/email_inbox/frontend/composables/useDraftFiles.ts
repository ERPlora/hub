// The files of a draft: those the Hub keeps for it, and those picked since, which go with the next save.
import { computed, shallowRef } from 'vue';

import { readAsBase64 } from '../../../../base/frontend/lib/upload';
import type { AttachmentIn } from '../operations/messages';
import type { DraftFileOut } from '../operations/drafts';

export interface ShownFile {
  key: string;
  name: string;
  size: number;
}

const keyOf = (file: File, at: number) => `new-${at}-${file.name}`;

export function useDraftFiles() {
  const kept = shallowRef<DraftFileOut[]>([]);
  const added = shallowRef<File[]>([]);
  const files = computed<ShownFile[]>(() => [
    ...kept.value.map((file) => ({ key: file.id, name: file.name, size: file.size })),
    ...added.value.map((file, at) => ({ key: keyOf(file, at), name: file.name, size: file.size })),
  ]);
  return {
    kept,
    added,
    files,
    count: computed(() => kept.value.length + added.value.length),
    add: (picked: readonly File[]) => (added.value = [...added.value, ...picked]),
    remove: (key: string) => {
      kept.value = kept.value.filter((file) => file.id !== key);
      added.value = added.value.filter((file, at) => keyOf(file, at) !== key);
    },
    /** The bytes a save with ``picked`` keeps: the files of its own kept and those picked. The forwarded email's are
     *  weighed when it is sent. */
    weight: (picked: readonly File[]): number =>
      [...kept.value.filter((file) => !file.forwarded), ...picked].reduce((sum, file) => sum + file.size, 0),
    payload: (picked: readonly File[]): Promise<AttachmentIn[]> =>
      Promise.all(
        picked.map(async (file) => ({ name: file.name, content_type: file.type || 'application/octet-stream', data: await readAsBase64(file) })),
      ),
  };
}

export type DraftFiles = ReturnType<typeof useDraftFiles>;
