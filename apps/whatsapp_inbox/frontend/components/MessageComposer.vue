<script setup lang="ts">
// The inboxes' shared composer under the thread (WHATSAPP_INBOX-F32, F33, F36): «Reply» writes to the customer,
// «Internal note» writes for the team. A reply is free text only within Meta's 24 hours from the customer's last
// message (the server is the judge; Send also turns off when the window runs out on screen) and «Template» opens the
// approved ones. WhatsApp sends only text or templates and the hub keeps no drafts of it: no «Attach», assistant,
// clock or draft state. With the number not connected (or to reconnect: WHATSAPP_INBOX-F02), the month spent (or a
// plan that includes none: WHATSAPP_INBOX-F13, with «Upgrade plan» for the owner) or no erplora.com, nothing is sent
// and the reason is said. A refusal keeps the text with its reason, and sending it again carries the same key: never
// sent twice. «Upgrade plan» sells, so only on the web (surface.ts), and goes with the pass (`PlanUpgradeLink`).
import { formatDateTime, InboxComposer, type InboxComposerMode, InlineFeedback, useConfirm } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonButton } from '@ionic/vue';
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';

import PlanUpgradeLink from '../../../../base/frontend/components/PlanUpgradeLink.vue';
import { useMayBuy } from '../../../../base/frontend/lib/plan-link';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { noAllowance } from '../lib/plan';
import type { ChannelOut } from '../operations/channel';
import type { ConversationDetailOut } from '../operations/conversations';
import TemplateSendModal from './TemplateSendModal.vue';

const props = withDefaults(
  defineProps<{
    conversation: ConversationDetailOut;
    /** The business's number and its month: says which cap stops a send and where the plan is upgraded. */
    channel?: ChannelOut | null;
    /** «Now» for the 24-hour window; the device's clock unless a test pins it. */
    now?: Date;
  }>(),
  { channel: null, now: undefined },
);

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const open = ref(true);
const mode = ref('reply');
const text = ref('');
const noteText = ref('');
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
/** The key of the message being written: kept until the hub takes it (a failed send may still have
 *  reached it, so a retry — even with the text retouched — goes with the same key and is never sent
 *  twice); a new one once it was taken, discarded or for another conversation. */
let key = crypto.randomUUID();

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
/** Why nothing can be sent, in words: a plan that includes none is not «spent until next month», and a number
 *  WhatsApp took the permission of is «to reconnect», as «Your number» says, not «not connected». */
const blockedText = computed(() => {
  if (blocked.value === 'cap_reached' && noAllowance(props.channel)) return t('whatsapp_inbox.composer.notIncluded');
  if (blocked.value === 'not_connected' && props.channel?.status === 'reconnect_needed') return t('whatsapp_inbox.composer.reconnectNeeded');
  return t(`whatsapp_inbox.composer.blocked.${blocked.value}`);
});
/** «Upgrade plan» at the cap, for the owner (who alone buys), with erplora.com to send them to, and only on the web. */
const mayBuy = useMayBuy();
const upgradeUrl = computed(() => (mayBuy.value && blocked.value === 'cap_reached' ? (props.channel?.plans_url ?? '') : ''));
const windowOpen = computed(() => {
  const end = props.conversation.window_expires_at;
  return props.conversation.window_open && !!end && new Date(end).getTime() > clock.value;
});
const writable = computed(() => !blocked.value && windowOpen.value);
const until = computed(() => formatDateTime(props.conversation.window_expires_at, locale.value, { timeZone: zone.value }));

// What a reply or a note answers belongs to its own conversation: one that answers after the person moved to another
// never empties, locks or refuses what is being written there.
const replying = reactive(new Set<string>());
const noting = reactive(new Set<string>());
const sending = computed(() => replying.has(props.conversation.id));
const sendError = ref('');
const noteError = ref('');

async function reply(): Promise<void> {
  const id = props.conversation.id;
  const body = text.value.trim();
  if (!body || !writable.value || replying.has(id)) return;
  replying.add(id);
  sendError.value = '';
  try {
    await send.run({ id, text: body, client_message_id: key });
    if (id !== props.conversation.id) return;
    text.value = '';
    key = crypto.randomUUID();
  } catch {
    // The text stays, with why.
    if (id === props.conversation.id) sendError.value = send.error.value?.message ?? '';
  } finally {
    replying.delete(id);
  }
}

async function note(body: string): Promise<void> {
  const id = props.conversation.id;
  noting.add(id);
  noteError.value = '';
  try {
    await addNote.run({ id, text: body });
    if (id === props.conversation.id) noteText.value = '';
  } catch {
    if (id === props.conversation.id) noteError.value = addNote.error.value?.message ?? '';
  } finally {
    noting.delete(id);
  }
}

function startAgain(): void {
  text.value = '';
  key = crypto.randomUUID();
  sendError.value = '';
}

// What was written is lost only once the person says so; with nothing written the composer just folds.
async function discard(): Promise<void> {
  if (text.value.trim()) {
    const yes = await confirm({
      title: t('whatsapp_inbox.composer.discardTitle'),
      message: t('whatsapp_inbox.composer.discardMessage'),
      tone: 'danger',
      confirmLabel: t('whatsapp_inbox.composer.discard'),
      cancelLabel: t('whatsapp_inbox.cancel'),
    });
    if (!yes) return;
  }
  startAgain();
  open.value = false;
}

// Another conversation, another draft, with the box ready to write in.
watch(
  () => props.conversation.id,
  () => {
    startAgain();
    open.value = true;
    noteText.value = '';
    noteError.value = '';
  },
);
</script>

<template>
  <div class="wa-composer">
    <InboxComposer
      v-model="text"
      v-model:open="open"
      v-model:mode="mode"
      v-model:note="noteText"
      testid="whatsapp-inbox-composer"
      :modes="modes"
      :invite="t('whatsapp_inbox.composer.invite')"
      :placeholder="writable ? t('whatsapp_inbox.composer.placeholder') : ''"
      :maxlength="4096"
      :disabled="!writable"
      :sending="sending"
      :error="sendError"
      :note-pending="noting.has(conversation.id)"
      :note-error="noteError"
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
          <template
            v-if="upgradeUrl"
            #actions
          >
            <PlanUpgradeLink
              class="wa-composer__link"
              data-testid="whatsapp-inbox-composer-upgrade"
              :url="upgradeUrl"
            >
              {{ $t('whatsapp_inbox.upgradePlan') }}
            </PlanUpgradeLink>
          </template>
        </InlineFeedback>
        <InlineFeedback
          v-else
          tone="info"
          data-testid="whatsapp-inbox-composer-closed"
        >
          {{ $t('whatsapp_inbox.conversation.windowClosed') }}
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
.wa-composer__link {
  color: var(--ion-color-primary);
  font-weight: 600;
}
.wa-composer ion-button {
  min-height: var(--ep-touch-min);
  margin: 0;
}
</style>
