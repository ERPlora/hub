<script setup lang="ts">
// The thread of a conversation (WHATSAPP_INBOX-F05, F06, F08, F34, F36), as the product's panel painted
// it: oldest first, the customer's messages on the left, the business's on the right with their
// delivery status (Sending…, Sent, Delivered, Read, Not delivered and Meta's reason, or the Hub's words for it; «Not sent» with
// «Retry» when erplora.com gave no final answer; refused for WhatsApp's expired permission, «Needs reconnecting» with
// «Reconnect» to Settings for whoever configures while the number still needs it, and only what happened once it is
// back), the owner's replies from the phone marked «From the
// phone», a message without text nor attachment named by its type in the reader's language, reactions on
// the message they answer, the option the customer tapped marked as her button or menu reply over the business's
// message it answers, quoted as WhatsApp quotes a reply (F38), and the team's internal notes in their own
// colour. An attachment is kept by
// erplora.com, over https only (WORKBOOK F06): a photo or a sticker is painted in its bubble (opening full size
// in a new tab) and a voice note gets a player — the Hub's CSP lets `img-src` and `media-src` reach erplora.com's
// origin —; one that does not load says so and, like a video or a document, offers «Open the attachment» there. Both
// links leave the Hub by `openExternalLink` (the installed app opens nothing on a `_blank` link).
// «View earlier» asks the page for the previous page; the page owns the data.
import { InboxNote, InlineFeedback, useThreadScroll } from '@erplora/ui/components';
import { openExternalLink, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, reactive, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';

import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { useThreadInView } from '../composables/useThreadInView';
import { formatMessageTime, headerFileKind, mediaKind, safeMediaUrl } from '../lib/format';
import { kindLabel, quotedMessages, quoteText, reactionsByMessage, timeline } from '../lib/thread';
import type { MessageOut } from '../operations/messages';
import type { NoteOut } from '../operations/notes';

const props = withDefaults(
  defineProps<{
    messages: readonly MessageOut[];
    notes: readonly NoteOut[];
    loading?: boolean;
    error?: string;
    hasMore?: boolean;
    /** «Now» for «today» and «yesterday»; the device's clock unless a test pins it. */
    now?: Date;
    /** The business's number still needs reconnecting (its live state, not the message's). */
    reconnectNeeded?: boolean;
  }>(),
  { loading: false, error: undefined, hasMore: false, now: undefined, reconnectNeeded: false },
);

const emit = defineEmits<{ earlier: []; deleteNote: [note: NoteOut]; retry: [message: MessageOut] }>();

const SETTINGS = '/whatsapp_inbox/settings';

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const router = useRouter();
const session = useSession();
const items = computed(() => timeline(props.messages, props.notes));
const reactions = computed(() => reactionsByMessage(props.messages));
const quoted = computed(() => quotedMessages(props.messages));
const log = useTemplateRef<HTMLElement>('log');
const content = useTemplateRef<HTMLElement>('content');
const { stick } = useThreadScroll(log, content, () => items.value.map((item) => item.id));
useThreadInView(log, () => items.value.length > 0);
/** Goes to the end and follows it: the person just wrote. */
defineExpose({ stick });

function when(value: string): string {
  return formatMessageTime(value, { locale: locale.value, yesterday: t('whatsapp_inbox.yesterday'), withTime: true, now: props.now ?? new Date(), timeZone: zone.value });
}

/** What the customer taps (a button or a menu option): marked as her answer, also with the option's text. */
const OPTION_REPLIES = new Set(['button', 'interactive']);

/** Meta's type when there is nothing else to show (a location), and always on an option she tapped. */
function kindShown(message: MessageOut): boolean {
  if (OPTION_REPLIES.has(message.kind)) return true;
  return !message.body && !mediaKind(message) && message.kind !== 'text' && message.kind !== 'template';
}

/** The business's message this one answers, as its quote says it; empty when it answers nothing of ours in the thread. */
function quoteOf(message: MessageOut): string {
  const of = quoted.value.get(message.id);
  return of ? quoteText(of, t) : '';
}

/** The attachments the browser could not load (by message and address): they fall back to the link. */
const unloaded = reactive(new Set<string>());
const mediaKey = (message: MessageOut) => `${message.id}|${message.media_url}`;

/** How an attachment is shown in the thread: a picture, a player, or only its link. */
function inline(message: MessageOut): 'image' | 'audio' | null {
  if (!safeMediaUrl(message.media_url) || unloaded.has(mediaKey(message))) return null;
  const kind = mediaKind(message);
  return kind === 'image' || kind === 'sticker' ? 'image' : kind === 'audio' ? 'audio' : null;
}

/** An attachment's link: in the installed app, to the system browser (`openExternalLink`). */
function openMedia(message: MessageOut, event: Event): void {
  const url = safeMediaUrl(message.media_url);
  if (url) openExternalLink(url, event);
}

/** Why an attachment that should have been shown is only a link. */
function unloadedText(message: MessageOut): string {
  return t(mediaKind(message) === 'audio' ? 'whatsapp_inbox.thread.audioError' : 'whatsapp_inbox.thread.imageError');
}

/** Handed to erplora.com and no final answer: «Not sent», to retry with the same key. */
function notSent(message: MessageOut): boolean {
  return message.status === 'sending' && !!message.error_code;
}

const EXPIRED = 'whatsapp_inbox.reconnect_needed';
/** Meta's code for a business with no payment method on its Meta account: the server already says it in the Hub's
 *  words, in the reader's language. */
const PAYMENT_MISSING = '131042';

/** Why a message was not delivered: erplora.com's refusal for having no number of the business, in the Hub's words
 *  (it is not Meta's, and erplora.com says it in English); Meta's want of a payment method as the server words it;
 *  WhatsApp's expired permission as «Your number» says it while the number still needs reconnecting, and as what
 *  happened once it is back; any other with Meta's reason. */
function failedText(message: MessageOut): string {
  if (message.error_code === PAYMENT_MISSING) return message.error_message;
  if (message.error_code === 'whatsapp_inbox.channel_not_connected') return t('whatsapp_inbox.composer.blocked.not_connected');
  if (message.error_code === EXPIRED) {
    return t(props.reconnectNeeded ? 'whatsapp_inbox.settings.reconnectNeeded' : 'whatsapp_inbox.thread.permissionExpired');
  }
  return t('whatsapp_inbox.thread.failedReason', { reason: message.error_message });
}

/** «Reconnect» on a message refused for the expired permission: only while it still is, for whoever configures. */
function offersReconnect(message: MessageOut): boolean {
  return message.error_code === EXPIRED && props.reconnectNeeded && session.can('whatsapp_inbox.configure');
}

function statusLabel(message: MessageOut): string {
  return notSent(message) ? t('whatsapp_inbox.thread.messageStatus.notSent') : t(`whatsapp_inbox.thread.messageStatus.${message.status}`);
}
</script>

<template>
  <section
    ref="log"
    class="wa-thread"
    role="log"
    aria-live="polite"
    :aria-label="$t('whatsapp_inbox.thread.label')"
    data-testid="whatsapp-inbox-thread"
  >
    <div
      ref="content"
      class="wa-thread__content"
    >
      <ion-button
        v-if="hasMore"
        class="wa-thread__earlier"
        size="small"
        fill="clear"
        data-testid="whatsapp-inbox-thread-earlier"
        @click="emit('earlier')"
      >
        {{ $t('whatsapp_inbox.thread.earlier') }}
      </ion-button>
      <InlineFeedback
        v-if="error"
        tone="danger"
        data-testid="whatsapp-inbox-thread-error"
      >
        {{ error }}
      </InlineFeedback>
      <p
        v-if="loading && !items.length"
        class="wa-thread__quiet"
        data-testid="whatsapp-inbox-thread-loading"
      >
        {{ $t('whatsapp_inbox.loading') }}
      </p>
      <p
        v-else-if="!items.length && !error"
        class="wa-thread__quiet"
        data-testid="whatsapp-inbox-thread-empty"
      >
        {{ $t('whatsapp_inbox.thread.empty') }}
      </p>
      <template
        v-for="item in items"
        :key="`${item.type}-${item.id}`"
      >
        <article
          v-if="item.type === 'message'"
          class="wa-bubble"
          :class="`wa-bubble--${item.message.direction}`"
          :data-side="item.message.direction"
          data-testid="whatsapp-inbox-message"
        >
          <span
            v-if="item.message.kind === 'template'"
            class="wa-bubble__kind"
          >{{ $t('whatsapp_inbox.thread.template', { name: item.message.template_name }) }}</span>
          <span
            v-if="item.message.kind === 'template' && item.message.media_filename && !item.message.media_url"
            class="wa-bubble__kind"
            data-testid="whatsapp-inbox-message-header-file"
          >{{ $t(`whatsapp_inbox.thread.kinds.${headerFileKind(item.message.media_mime_type)}`) }} · {{ item.message.media_filename }}</span>
          <div
            v-if="mediaKind(item.message)"
            class="wa-bubble__media"
            data-testid="whatsapp-inbox-message-media"
          >
            <span class="wa-bubble__kind">
              {{ $t(`whatsapp_inbox.thread.kinds.${mediaKind(item.message)}`) }}<template v-if="item.message.media_filename"> · {{ item.message.media_filename }}</template>
            </span>
            <a
              v-if="inline(item.message) === 'image'"
              class="wa-bubble__photo"
              :href="safeMediaUrl(item.message.media_url) ?? undefined"
              target="_blank"
              rel="noopener noreferrer"
              @click="openMedia(item.message, $event)"
            >
              <img
                data-testid="whatsapp-inbox-message-image"
                :src="safeMediaUrl(item.message.media_url) ?? undefined"
                :alt="item.message.media_caption || $t(`whatsapp_inbox.thread.kinds.${mediaKind(item.message)}`)"
                loading="lazy"
                decoding="async"
                @error="unloaded.add(mediaKey(item.message))"
              >
            </a>
            <audio
              v-else-if="inline(item.message) === 'audio'"
              class="wa-bubble__audio"
              data-testid="whatsapp-inbox-message-audio"
              :src="safeMediaUrl(item.message.media_url) ?? undefined"
              :aria-label="$t('whatsapp_inbox.thread.kinds.audio')"
              controls
              preload="metadata"
              @error="unloaded.add(mediaKey(item.message))"
            />
            <template v-else-if="safeMediaUrl(item.message.media_url)">
              <span
                v-if="unloaded.has(mediaKey(item.message))"
                class="wa-bubble__error"
                role="status"
                data-testid="whatsapp-inbox-message-media-error"
              >{{ unloadedText(item.message) }}</span>
              <a
                :href="safeMediaUrl(item.message.media_url) ?? undefined"
                target="_blank"
                rel="noopener noreferrer"
                @click="openMedia(item.message, $event)"
              >{{ $t('whatsapp_inbox.thread.openAttachment') }}</a>
            </template>
            <p
              v-if="item.message.media_caption && item.message.media_caption !== item.message.body"
              class="wa-bubble__body"
            >
              {{ item.message.media_caption }}
            </p>
          </div>
          <span
            v-if="kindShown(item.message)"
            class="wa-bubble__kind"
            data-testid="whatsapp-inbox-message-kind"
          >{{ kindLabel(item.message.kind, t) }}</span>
          <blockquote
            v-if="quoteOf(item.message)"
            class="wa-bubble__quote"
            :title="quoteOf(item.message)"
            data-testid="whatsapp-inbox-message-quote"
          >
            {{ quoteOf(item.message) }}
          </blockquote>
          <p
            v-if="item.message.body"
            class="wa-bubble__body"
          >
            {{ item.message.body }}
          </p>
          <span class="wa-bubble__meta">
            <span
              v-if="item.message.origin === 'phone_app'"
              data-testid="whatsapp-inbox-message-from-phone"
            >{{ $t('whatsapp_inbox.thread.fromPhone') }}</span>
            <span v-if="item.message.sent_by_name">{{ item.message.sent_by_name }}</span>
            <time :datetime="item.message.sent_at">{{ when(item.message.sent_at) }}</time>
            <span
              v-if="item.message.direction === 'outbound'"
              class="wa-bubble__status"
              :class="`wa-bubble__status--${notSent(item.message) ? 'failed' : item.message.status}`"
              data-testid="whatsapp-inbox-message-status"
            >{{ statusLabel(item.message) }}</span>
            <span
              v-if="item.message.wa_message_id && reactions.get(item.message.wa_message_id)"
              class="wa-bubble__reaction"
              data-testid="whatsapp-inbox-message-reaction"
            >{{ reactions.get(item.message.wa_message_id)?.join(' ') }}</span>
          </span>
          <span
            v-if="item.message.status === 'failed' && item.message.error_message"
            class="wa-bubble__error"
            data-testid="whatsapp-inbox-message-error"
            :data-code="item.message.error_code"
          >
            {{ failedText(item.message) }}
            <ion-button
              v-if="offersReconnect(item.message)"
              size="small"
              fill="clear"
              class="wa-bubble__retry"
              data-testid="whatsapp-inbox-message-reconnect"
              @click="router.push(SETTINGS)"
            >
              {{ $t('whatsapp_inbox.settings.connection.reconnect') }}
            </ion-button>
          </span>
          <span
            v-if="notSent(item.message)"
            class="wa-bubble__error"
          >
            {{ item.message.error_message }}
            <ion-button
              size="small"
              fill="clear"
              class="wa-bubble__retry"
              data-testid="whatsapp-inbox-message-retry"
              @click="emit('retry', item.message)"
            >
              {{ $t('whatsapp_inbox.thread.retry') }}
            </ion-button>
          </span>
        </article>
        <InboxNote
          v-else
          testid="whatsapp-inbox-note"
          :text="item.note.text"
          :author="item.note.author_name"
          :at="item.note.created_at"
          :time="when(item.note.created_at)"
          :can-delete="item.note.can_delete"
          @delete="emit('deleteNote', item.note)"
        />
      </template>
    </div>
  </section>
</template>

<style scoped>
.wa-thread {
  margin: 0.6rem 0;
  scroll-margin-block: 0.6rem;
  /* A share of the page's content (AppPage's ion-content), never of the screen: in Chrome on a tablet `vh` also counts
     the address bar. */
  max-height: min(55cqh, 34rem);
  overflow-y: auto;
  padding: 0.25rem;
}
.wa-thread__content {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.wa-thread__earlier {
  align-self: center;
}
.wa-thread__quiet {
  color: var(--ion-color-medium);
  margin: 0;
}
.wa-bubble {
  max-width: min(38rem, 85%);
  padding: 0.45rem 0.7rem;
  border-radius: 12px;
  background: var(--ep-surface-muted);
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.wa-bubble--inbound {
  align-self: flex-start;
}
/* The business's own: a light wash of the primary colour, so its time, status and reason stay legible. */
.wa-bubble--outbound {
  align-self: flex-end;
  background: rgba(var(--ion-color-primary-rgb, 0, 145, 206), 0.1);
}
.wa-bubble__body {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  margin: 0;
}
.wa-bubble__kind {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
/* The message it answers, as WhatsApp quotes a reply: three lines at most, so two reminders of the same template still
   show their day on a phone (the whole text in its title). */
.wa-bubble__quote {
  margin: 0;
  padding-inline-start: 0.5rem;
  border-inline-start: 3px solid var(--ep-border);
  color: var(--ep-text-muted);
  font-size: 0.8rem;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
}
.wa-bubble__media {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.wa-bubble__media a {
  color: var(--ion-color-primary);
  font-weight: 600;
  word-break: break-all;
}
/* A photo never wider than its bubble nor taller than a few lines of the thread. */
.wa-bubble__photo {
  display: block;
  line-height: 0;
}
.wa-bubble__photo img {
  display: block;
  max-width: 100%;
  max-height: 18rem;
  width: auto;
  height: auto;
  border-radius: 8px;
  object-fit: contain;
}
.wa-bubble__audio {
  display: block;
  width: 16rem;
  max-width: 100%;
  height: 2.5rem;
}
.wa-bubble__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.wa-bubble__status--failed,
.wa-bubble__error {
  color: var(--ep-danger-text, var(--ion-color-danger-shade));
  font-size: 0.75rem;
  font-weight: 600;
}
.wa-bubble__reaction {
  font-size: 1rem;
}
.wa-bubble__retry {
  margin: 0;
}
</style>
