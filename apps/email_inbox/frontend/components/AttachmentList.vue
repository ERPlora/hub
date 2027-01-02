<script setup lang="ts">
// The files of an email: each with its name and its size, brought from the mailbox when it is opened. What the Hub's
// viewer shows opens in it, under its name and saved from there under that name; anything else is saved.
import { InlineFeedback } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonSpinner } from '@ionic/vue';
import { ref, shallowRef } from 'vue';

import FilePreview from '../../../../base/frontend/components/FilePreview.vue';
import { openAttachment, type ViewedFile } from '../../../../base/frontend/lib/attachments';
import { saveFile } from '../../../../base/frontend/lib/download';
import { formatSize } from '../../../../base/frontend/lib/files';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import type { MessageFileOut } from '../../../../frontend/generated/operation-types/email_inbox';

const props = defineProps<{ conversationId: string; files: readonly MessageFileOut[] }>();

const t = useT();
const locale = useLocale();
const fetchFile = useCommand('email_inbox.attachment.fetch');
const opening = ref('');
const failure = ref<ApiError | null>(null);
/** The file in the viewer, which keeps it while it closes. */
const viewed = shallowRef<ViewedFile | null>(null);
const viewing = ref(false);

function show(file: ViewedFile): void {
  viewed.value = file;
  viewing.value = true;
}

function saveViewed(): void {
  if (viewed.value) void saveFile(viewed.value.file.name, viewed.value.blob, t);
}

async function open(file: MessageFileOut): Promise<void> {
  if (opening.value) return;
  opening.value = file.id;
  failure.value = null;
  try {
    await openAttachment(file, () => fetchFile.run({ conversation_id: props.conversationId, attachment_id: file.id }), { t, show });
  } catch (error) {
    failure.value = error as ApiError;
  } finally {
    opening.value = '';
  }
}
</script>

<template>
  <div class="ei-files">
    <ul class="ei-files__list">
      <li
        v-for="file in files"
        :key="file.id"
        class="ei-files__file"
      >
        <ion-spinner
          v-if="opening === file.id"
          name="crescent"
          class="ei-files__icon"
        />
        <HubIcon
          v-else
          class="ei-files__icon"
          name="ion:document-outline"
        />
        <!-- The file's own name opens it: it is the datum, as a link to a file is. -->
        <button
          type="button"
          class="ei-files__open"
          :data-testid="`email-inbox-file-${file.id}`"
          :aria-label="t('email_inbox.thread.openAttachment', { name: file.name })"
          :title="t('email_inbox.thread.openAttachment', { name: file.name })"
          :aria-busy="opening === file.id ? 'true' : undefined"
          @click="open(file)"
        >
          <span class="ei-files__name">{{ file.name }}</span>
          <small class="ei-files__size">{{ formatSize(file.size, locale) }}</small>
        </button>
      </li>
    </ul>
    <InlineFeedback
      v-if="failure"
      tone="danger"
      answers
      dismissible
      data-testid="email-inbox-file-error"
      :heading="t('email_inbox.thread.attachmentError')"
      @dismiss="failure = null"
    >
      {{ failure.message }}
    </InlineFeedback>
    <FilePreview
      :file="viewed?.file ?? null"
      :blob="viewed?.blob"
      :open="viewing"
      @close="viewing = false"
      @download="saveViewed"
    />
  </div>
</template>

<style scoped>
.ei-files {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ei-files__list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ei-files__file {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding-inline-start: 12px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-md);
  background: var(--ion-card-background);
}
.ei-files__file:hover {
  background: var(--ep-surface-muted);
}
.ei-files__open {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: var(--ep-touch-min);
  padding: 6px 12px 6px 0;
  border: 0;
  background: transparent;
  color: var(--ion-text-color);
  font: inherit;
  cursor: pointer;
}
.ei-files__icon {
  flex: none;
  width: 1.125rem;
  height: 1.125rem;
  color: var(--ion-color-primary);
}
.ei-files__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}
.ei-files__size {
  flex: none;
  color: var(--ep-text-muted);
}
</style>
