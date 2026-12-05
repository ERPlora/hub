// The files a person adds to an email before sending it, sent in base64 as `email_inbox.message.send` takes them. How
// much they may weigh is the server's to say (and the account's server's after it).
import { type Ref, shallowRef } from 'vue';

import { readAsBase64 } from '../../../../base/frontend/lib/upload';
import type { AttachmentIn } from '../operations/messages';

export interface Attachments {
  files: Readonly<Ref<readonly File[]>>;
  add: (picked: Iterable<File>) => void;
  remove: (index: number) => void;
  clear: () => void;
  payload: () => Promise<AttachmentIn[]>;
}

export function useAttachments(): Attachments {
  const files = shallowRef<readonly File[]>([]);
  return {
    files,
    add: (picked) => {
      files.value = [...files.value, ...picked];
    },
    remove: (index) => {
      files.value = files.value.filter((_, at) => at !== index);
    },
    clear: () => {
      files.value = [];
    },
    payload: () =>
      Promise.all(
        files.value.map(async (file) => ({
          name: file.name,
          content_type: file.type || 'application/octet-stream',
          data: await readAsBase64(file),
        })),
      ),
  };
}
