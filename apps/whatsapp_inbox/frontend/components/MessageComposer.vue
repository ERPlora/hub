<script setup lang="ts">
// The inboxes' shared composer under the thread (WHATSAPP_INBOX-F32, F33, F36): «Reply» writes to the customer,
// «Internal note» writes for the team. A reply is free text only within Meta's 24 hours from the customer's last
// message (the server is the judge; Send also turns off when the window runs out on screen) and «Template» opens the
// approved ones. WhatsApp sends only text or templates and the hub keeps no drafts of it: no «Attach», assistant,
// clock or draft state. With the number not connected (or to reconnect: WHATSAPP_INBOX-F02) or no erplora.com,
// nothing is sent and the reason is said. What is written stays in its conversation while the person is in the inbox
// (`unsent`, the page's). A refusal keeps the text with its reason, and sending it again, or adding again a note whose
// answer was lost, carries the same key: never twice.
import { formatDateTime, InboxComposer, type InboxComposerMode, InlineFeedback, useConfirm } from '@erplora/ui/components';
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { emptyNote, emptyReply, type UnsentWriting } from '../composables/useUnsentWriting';
import type { ChannelOut } from '../operations/channel';
import type { ConversationDetailOut } from '../operations/conversations';
import TemplateSendModal from './TemplateSendModal.vue';

const props = withDefaults(
  defineProps<{
    conversation: ConversationDetailOut;
    /** What is written and not sent in each conversation. */
    unsent: UnsentWriting;
    /** The business's number: says whether it is to reconnect when nothing can be sent. */
    channel?: ChannelOut | null;
    /** «Now» for the 24-hour window; the device's clock unless a test pins it. */
    now?: Date;
  }>(),
  { channel: null, now: undefined },
);

/** A reply, a template or a note was kept: the thread shows it. */
const emit = defineEmits<{ written: [] }>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const open = ref(true);
const writing = shallowRef(props.unsent.of(props.conversation.id));
const choosing = ref(false);
const modes = computed<InboxComposerMode[]>(() => [
  { value: 'reply', label: t('whatsapp_inbox.composer.reply'), icon: 'ion:arrow-undo-outline' },
  { value: 'note', label: t('whatsapp_inbox.composer.note'), icon: 'material-symbols:sticky-note-2-outline', note: true },
]);
/** «Send a template» (and its live list of templates) exists from the first «Template» on: opening a
 *  conversation never reopens the tab's stream a second time just for it. */
const templatesUsed = ref(false);
function chooseTemplate(): void {
  templatesUsed.value = true;
  choosing.value = true;
}

const send = useCommand('whatsapp_inbox.message.send');
const addNote = useCommand('whatsapp_inbox.note.add');

// The window runs out on screen too: a timer flips it at its end (the server still judges each send).
const clock = ref((props.now ?? new Date()).getTime());
let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => props.conversation.window_expires_at,
  (end) => {
    clearTimeout(timer);
    clock.value = (props.now ?? new Date()).getTime();
    const left = end ? new Date(end).getTime() - clock.value : 0;
    if (left > 0 && left < 2 ** 31) timer = setTimeout(() => (clock.value = Date.now()), left);
  },
  { immediate: true },
);
onBeforeUnmount(() => clearTimeout(timer));

const blocked = computed(() => props.conversation.send_blocked);
/** Why nothing can be sent, in words: a number WhatsApp took the permission of is «to reconnect», as «Your number»
 *  says, not «not connected». */
const blockedText = computed(() => {
  if (blocked.value === 'not_connected' && props.channel?.status === 'reconnect_needed') return t('whatsapp_inbox.composer.reconnectNeeded');
  return t(`whatsapp_inbox.composer.blocked.${blocked.value}`);
});
const windowOpen = computed(() => {
  const end = props.conversation.window_expires_at;
  return props.conversation.window_open && !!end && new Date(end).getTime() > clock.value;
});
/** Why only a template can be sent: a conversation the business started, from its phone or with a template, has no
 *  24 hours to have run out until the customer writes. */
const closedText = computed(() =>
  t(props.conversation.last_inbound_at ? 'whatsapp_inbox.conversation.windowClosed' : 'whatsapp_inbox.conversation.neverWrote'),
);
const writable = computed(() => !blocked.value && windowOpen.value);
const until = computed(() => formatDateTime(props.conversation.window_expires_at, locale.value, { timeZone: zone.value }));

// What is written, and what the Hub answers to it, belongs to its own conversation: one that answers after the person
// moved to another never empties, locks or refuses what is being written there.
async function reply(): Promise<void> {
  const id = props.conversation.id;
  const own = writing.value;
  const body = own.text.trim();
  if (!body || !writable.value || own.sending) return;
  own.sending = true;
  own.sendError = '';
  try {
    await send.run({ id, text: body, client_message_id: own.key });
    emptyReply(own);
    if (id === props.conversation.id) emit('written');
  } catch (error) {
    // The text stays, with why.
    own.sendError = (error as ApiError).message;
  } finally {
    own.sending = false;
  }
}

async function note(body: string): Promise<void> {
  const id = props.conversation.id;
  const own = writing.value;
  own.noting = true;
  own.noteError = '';
  try {
    await addNote.run({ id, text: body, attempt_key: own.noteAttempt.key() });
    emptyNote(own);
    if (id === props.conversation.id) emit('written');
  } catch (error) {
    own.noteError = own.noteAttempt.lost(error) ? t('whatsapp_inbox.composer.noteUnknown') : (error as ApiError).message;
  } finally {
    own.noting = false;
  }
}

// What was written is lost only once the person says so; with nothing written the composer just folds.
async function discard(): Promise<void> {
  const own = writing.value;
  if (own.text.trim()) {
    const yes = await confirm({
      title: t('whatsapp_inbox.composer.discardTitle'),
      message: t('whatsapp_inbox.composer.discardMessage'),
      tone: 'danger',
      confirmLabel: t('whatsapp_inbox.composer.discard'),
      cancelLabel: t('whatsapp_inbox.cancel'),
    });
    if (!yes) return;
  }
  emptyReply(own);
  open.value = false;
}

// Another conversation, with what was left written in it and the box ready to write in.
watch(
  () => props.conversation.id,
  (id) => {
    writing.value = props.unsent.of(id, writing.value.mode);
    open.value = true;
  },
);
</script>

<template>
  <div class="wa-composer">
    <InboxComposer
      v-model="writing.text"
      v-model:open="open"
      v-model:mode="writing.mode"
      v-model:note="writing.note"
      testid="whatsapp-inbox-composer"
      :modes="modes"
      :invite="t('whatsapp_inbox.composer.invite')"
      :placeholder="writable ? t('whatsapp_inbox.composer.placeholder') : ''"
      :maxlength="4096"
      :disabled="!writable"
      :sending="writing.sending"
      :error="writing.sendError"
      :note-pending="writing.noting"
      :note-error="writing.noteError"
      @send="reply"
      @discard="discard"
      @add-note="note"
    >
      <template
        v-if="blocked || !windowOpen"
        #banner
      >
        <InlineFeedback
          v-if="blocked"
          tone="warning"
          data-testid="whatsapp-inbox-composer-blocked"
          :data-code="blocked"
        >
          {{ blockedText }}
        </InlineFeedback>
        <InlineFeedback
          v-else
          tone="info"
          data-testid="whatsapp-inbox-composer-closed"
        >
          {{ closedText }}
        </InlineFeedback>
      </template>
      <template
        v-if="writable"
        #files
      >
        <small
          class="wa-composer__hint"
          data-testid="whatsapp-inbox-composer-window"
        >{{ $t('whatsapp_inbox.conversation.windowOpenUntil', { time: until }) }}</small>
      </template>
      <template #tools>
        <ion-button
          fill="clear"
          data-testid="whatsapp-inbox-composer-template"
          :disabled="!!blocked"
          @click="chooseTemplate"
        >
          {{ $t('whatsapp_inbox.composer.template') }}
        </ion-button>
      </template>
    </InboxComposer>

    <TemplateSendModal
      v-if="templatesUsed"
      v-model:open="choosing"
      :conversation-id="conversation.id"
      @sent="emit('written')"
    />
  </div>
</template>

<style scoped>
.wa-composer {
  margin-top: 0.75rem;
}
.wa-composer__hint {
  color: var(--ep-text-muted);
  font-size: 0.75rem;
}
.wa-composer ion-button {
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
