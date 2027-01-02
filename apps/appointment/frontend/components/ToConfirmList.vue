<script setup lang="ts">
// The bookings still waiting for confirmation, of every day and soonest first (APPOINTMENT-F03): the query that counts
// them for «N to confirm» and the bell lists them too, so the figure and the rows never disagree.
import { InlineFeedback, useLiveAllRows } from '@erplora/ui/components';
import { IonButton } from '@ionic/vue';
import { computed } from 'vue';

import { useT } from '../composables/useT';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import AppointmentList from './AppointmentList.vue';
import { readFailed } from '../../../../base/frontend/lib/live-read';

defineProps<{ canDelete: boolean }>();
const emit = defineEmits<{ action: [event: { actionId: string; row: AppointmentRow }]; back: [] }>();

const t = useT();
const list = useLiveAllRows('appointment.appointment.list_to_confirm');
const error = computed(() => (readFailed(list.status.value, list.error.value, list.complete.value) ? t('appointment.list.loadError') : undefined));
</script>

<template>
  <InlineFeedback
    tone="info"
    data-testid="appointment-to-confirm-notice"
  >
    {{ $t('appointment.toConfirm.notice') }}
    <template #actions>
      <ion-button
        size="small"
        fill="outline"
        data-testid="appointment-to-confirm-back"
        @click="emit('back')"
      >
        {{ $t('appointment.toConfirm.back') }}
      </ion-button>
    </template>
  </InlineFeedback>
  <AppointmentList
    :rows="list.rows.value"
    :can-add="false"
    :can-delete="canDelete"
    :loading="list.pending.value"
    :error="error"
    with-date
    :empty-message="$t('appointment.toConfirm.empty')"
    route-query="confirm"
    @action="emit('action', $event)"
    @retry="list.refresh()"
  />
</template>
