<script setup lang="ts">
// A scheduled email, at the end of its thread or on a new email's page: who scheduled it, to whom, its text and when it
// leaves on the business clock, with a dashed border. Its author has «Send now», «Change the time» and «Cancel the
// send»; one that could not leave says «Not sent» with why, «Retry» and «Change the time». One whose author is gone or
// lost the account offers «Take the draft» to whoever may answer; others only read it.
import { SendLaterDialog, StatusPill, UserAvatar } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, ref } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { scheduledFor, threadTime } from '../lib/time';
import type { DraftOut } from '../operations/drafts';

const props = withDefaults(
  defineProps<{
    draft: DraftOut;
    /** The business's time zone. */
    zone: string | undefined;
    /** Whom it goes to as the conversation names them: said when its addresses are not shown. */
    contact?: string;
    /** What was asked of it is on its way. */
    busy?: boolean;
    /** Whoever reads it may answer, and so take one without its author. */
    canTake?: boolean;
  }>(),
  { contact: undefined, busy: false, canTake: true },
);
const emit = defineEmits<{ 'send-now': []; reschedule: [at: string]; cancel: []; take: [] }>();

const t = useT();
const locale = useLocale();
const failed = computed(() => props.draft.status === 'failed');
const picking = ref(false);
const openedAt = ref(new Date());

const to = computed(() => {
  const names = (props.draft.to ?? []).map((one) => one.name || one.address).join(', ');
  return names || props.contact || '';
});
const saved = computed(() => threadTime(props.draft.saved_at, { locale: locale.value, timeZone: props.zone }));
const leaves = computed(() => t('email_inbox.scheduled.at', scheduledFor(props.draft.send_at ?? '', { locale: locale.value, timeZone: props.zone })));
const actions = computed(() =>
  [
    { id: 'send-now', icon: 'ion:send', label: t('email_inbox.scheduled.sendNow'), run: () => emit('send-now') },
    { id: 'reschedule', icon: 'ion:time-outline', label: t('email_inbox.scheduled.reschedule'), run: pick },
    { id: 'cancel', icon: 'ion:close-circle-outline', label: t('email_inbox.scheduled.cancel'), run: () => emit('cancel') },
  ].filter((action) => !failed.value || action.id === 'reschedule'),
);

function pick(): void {
  openedAt.value = new Date();
  picking.value = true;
}
</script>

<template>
  <article
    class="ei-scheduled"
    :class="{ 'ei-scheduled--failed': failed }"
    data-testid="email-inbox-scheduled"
    :data-scheduled-id="draft.id"
  >
    <header class="ei-scheduled__head">
      <UserAvatar
        size="md"
        decorative
        :name="draft.author_name"
      />
      <div class="ei-scheduled__people">
        <p data-testid="email-inbox-scheduled-from">
          <strong>{{ draft.author_name }}</strong>
        </p>
        <p
          v-if="to"
          class="ei-scheduled__line"
          data-testid="email-inbox-scheduled-to"
        >
          {{ t('email_inbox.thread.to', { addresses: to }) }}
        </p>
      </div>
      <small class="ei-scheduled__line">{{ saved }}</small>
      <span
        v-if="draft.mine && !failed"
        class="ei-scheduled__actions"
      >
        <ion-button
          v-for="action in actions"
          :key="action.id"
          fill="clear"
          size="small"
          :data-testid="`email-inbox-scheduled-${action.id}`"
          :aria-label="action.label"
          :title="action.label"
          :disabled="busy || (action.id === 'reschedule' && !zone)"
          @click="action.run"
        >
          <HubIcon
            slot="icon-only"
            :name="action.icon"
          />
        </ion-button>
      </span>
    </header>
    <p
      class="ei-scheduled__text"
      data-testid="email-inbox-scheduled-text"
    >
      {{ draft.text }}
    </p>
    <footer
      class="ei-scheduled__state"
      data-testid="email-inbox-scheduled-state"
    >
      <StatusPill
        size="sm"
        :tone="failed ? 'danger' : 'info'"
        :label="failed ? t('email_inbox.scheduled.notSent') : leaves"
      />
      <ion-button
        v-if="!draft.mine && draft.orphan && canTake"
        size="small"
        fill="outline"
        data-testid="email-inbox-scheduled-take"
        :disabled="busy"
        @click="emit('take')"
      >
        {{ t('email_inbox.scheduled.take') }}
      </ion-button>
      <template v-if="failed">
        <span class="ei-scheduled__error">{{ draft.error }}</span>
        <template v-if="draft.mine">
          <ion-button
            size="small"
            fill="outline"
            data-testid="email-inbox-scheduled-retry"
            :disabled="busy"
            @click="emit('send-now')"
          >
            {{ t('email_inbox.scheduled.retry') }}
          </ion-button>
          <ion-button
            v-for="action in actions"
            :key="action.id"
            fill="clear"
            size="small"
            :data-testid="`email-inbox-scheduled-${action.id}`"
            :aria-label="action.label"
            :title="action.label"
            :disabled="busy || !zone"
            @click="action.run"
          >
            <HubIcon
              slot="icon-only"
              :name="action.icon"
            />
          </ion-button>
        </template>
      </template>
    </footer>
    <SendLaterDialog
      v-model:open="picking"
      :time-zone="zone ?? 'UTC'"
      :now="openedAt"
      :testid="`email-inbox-scheduled-${draft.id}-later`"
      @schedule="(at: string) => emit('reschedule', at)"
    />
  </article>
</template>

<style scoped>
.ei-scheduled {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px dashed var(--ep-primary-text);
  border-radius: var(--ep-radius-lg);
  background: var(--ep-surface-muted);
}
.ei-scheduled--failed {
  border-color: var(--ep-danger-text);
}
.ei-scheduled__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.ei-scheduled__people {
  flex: 1;
  min-width: 0;
}
.ei-scheduled__people p,
.ei-scheduled__text {
  margin: 0;
  overflow-wrap: anywhere;
}
.ei-scheduled__line {
  flex: none;
  color: var(--ep-text-muted);
  font-size: 0.8125rem;
}
.ei-scheduled__actions {
  display: inline-flex;
  flex: none;
}
.ei-scheduled__text {
  white-space: pre-wrap;
}
.ei-scheduled__state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ei-scheduled__error {
  color: var(--ep-danger-text);
  font-size: 0.875rem;
}
</style>
