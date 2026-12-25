<script setup lang="ts">
// Tip pooling → «Preview», the day's state (TIP-F11). A day not approved offers «Approve», which asks first; an approved
// one says when and by whom and offers «Reopen». It never offers what the server would refuse: a day with a working day
// still open, or with tips already paid out, says why instead. Without rules, tips or Time clock there is no state to
// say: the preview's own notices say so. What the server refuses on pressing stays in the strip until another day.
import { formatDateTime, InlineFeedback, type InlineFeedbackTone, useConfirm } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { HubIcon, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, watch } from 'vue';

import { useLocale, useT } from '../../../sale/frontend/composables/useT';
import { refusal } from '../../../sale/frontend/lib/refusal';
import { byWhom } from '../../../../base/frontend/lib/who-acted';
import { useBusinessZone } from '../../../../base/frontend/lib/zone';
import type { PoolOut } from '../operations/pools';
import type { PreviewOut } from '../operations/split';

type Action = 'approve' | 'reopen';
interface DayState {
  tone: InlineFeedbackTone;
  text: string;
  action?: Action;
}

const props = defineProps<{ day: string; pool?: PoolOut; preview?: PreviewOut }>();

const t = useT();
const locale = useLocale();
const zone = useBusinessZone();
const { confirm } = useConfirm();
const settle = useCommand('tip.pool.settle');
const reopen = useCommand('tip.pool.reopen');

const ICONS: Record<Action, string> = { approve: 'ion:checkmark-done-outline', reopen: 'ion:arrow-undo-outline' };

function settledState(pool: PoolOut): DayState {
  const when = formatDateTime(pool.settled_at, locale.value, { timeZone: zone.value });
  const said = t('tip.split.day.settled', { when, who: byWhom(t, pool.settled_by, pool.settled_by_platform) });
  if (pool.paid) return { tone: 'success', text: `${said} ${t('tip.split.day.paid')}` };
  return { tone: 'success', text: said, action: 'reopen' };
}

function openState(pool: PoolOut, preview: PreviewOut | undefined): DayState | null {
  if (preview?.day !== props.day || !preview.has_rules) return null;
  if (pool.paid) return { tone: 'info', text: t('tip.split.day.paid') };
  if (preview.open_shifts) return { tone: 'warning', text: t('tip.split.day.openShifts') };
  return { tone: 'info', text: t('tip.split.day.open'), action: 'approve' };
}

const state = computed<DayState | null>(() => {
  const pool = props.pool;
  if (pool?.day !== props.day) return null;
  return pool.settled ? settledState(pool) : openState(pool, props.preview);
});

const busy = computed(() => settle.pending.value || reopen.pending.value);
const refused = computed(
  () =>
    refusal(settle.error.value, t('tip.split.day.approveFailed'))?.message ??
    refusal(reopen.error.value, t('tip.split.day.reopenFailed'))?.message,
);

watch(
  () => props.day,
  () => {
    settle.error.value = null;
    reopen.error.value = null;
  },
);

async function approve(): Promise<void> {
  const yes = await confirm({
    title: t('tip.split.day.approveTitle'),
    message: t('tip.split.day.approveMessage'),
    confirmLabel: t('tip.split.day.approve'),
    cancelLabel: t('tip.split.day.approveCancel'),
    confirmIcon: ICONS.approve,
    tone: 'primary',
  });
  if (!yes) return;
  reopen.error.value = null;
  await settle.run({ day: props.day }).then(
    () => toastSuccess(t('tip.split.day.approved')),
    () => undefined,
  );
}

async function reopenDay(): Promise<void> {
  settle.error.value = null;
  await reopen.run({ day: props.day }).then(
    () => toastSuccess(t('tip.split.day.reopened')),
    () => undefined,
  );
}

function press(action: Action): Promise<void> {
  return action === 'approve' ? approve() : reopenDay();
}
</script>

<template>
  <div
    v-if="state"
    class="ion-margin-bottom"
    data-testid="tip-split-day"
  >
    <InlineFeedback :tone="state.tone">
      {{ state.text }}
      <template
        v-if="state.action"
        #actions
      >
        <ion-button
          size="small"
          fill="outline"
          :data-testid="`tip-split-day-${state.action}`"
          :aria-label="$t(`tip.split.day.${state.action}`)"
          :title="$t(`tip.split.day.${state.action}`)"
          :disabled="busy"
          @click="press(state.action)"
        >
          <HubIcon
            slot="icon-only"
            :name="ICONS[state.action]"
          />
        </ion-button>
      </template>
    </InlineFeedback>
    <InlineFeedback
      v-if="refused"
      class="ion-margin-top"
      tone="danger"
      answers
      role="alert"
      data-testid="tip-split-day-refused"
    >
      {{ refused }}
    </InlineFeedback>
  </div>
</template>
