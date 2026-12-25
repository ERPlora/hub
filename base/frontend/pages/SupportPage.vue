<script setup lang="ts">
// Support (BASE-F135): the person's conversation with ERPlora's support, the same on erplora.com and in all their
// businesses, for whoever entered with their account.
import { InlineFeedback, SupportChat, type SupportChatAttachment } from '@erplora/ui/components';
import { AppPage, nativeBridge, toastError } from '@erplora/ui/shell';

import { saveFile } from '../lib/download';
import { type HubHome, readJsonBlock } from '../lib/embedded';
import { useBaseI18n } from '../lib/i18n';
import { attachmentBlob, attachmentUrl, useSupportChat } from '../lib/support-chat';
import { useBusinessZone } from '../lib/zone';

const { t } = useBaseI18n();
const supportEmail = readJsonBlock<HubHome>('hub-home')?.support_email ?? '';
const { thread, loading, failed, refusal, send, loadEarlier, retry } = useSupportChat();
const zone = useBusinessZone();

/** A browser opens or downloads the file by itself; the installed app's webview does neither, so it is saved. */
async function saveInTheApp(attachment: SupportChatAttachment, event: MouseEvent): Promise<void> {
  if (!nativeBridge()) return;
  event.preventDefault();
  try {
    await saveFile(attachment.name, await attachmentBlob(attachment), t);
  } catch (error) {
    toastError(t('base.files.downloadFailed', { name: attachment.name, reason: (error as Error).message }));
  }
}
</script>

<template>
  <AppPage
    :title="t('base.support.title')"
    content-layout="detail-fill"
  >
    <InlineFeedback
      v-if="refusal"
      tone="info"
      data-testid="support-needs-account"
    >
      {{ refusal }}
    </InlineFeedback>
    <SupportChat
      v-else
      :messages="thread.messages"
      :loading="loading"
      :failed="failed"
      :has-more="thread.hasMore"
      :support-email="supportEmail"
      :time-zone="zone"
      :attachment-url="attachmentUrl"
      :send="send"
      @retry="retry"
      @load-more="loadEarlier"
      @open-attachment="saveInTheApp"
    />
  </AppPage>
</template>
