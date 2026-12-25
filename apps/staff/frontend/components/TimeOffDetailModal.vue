<script setup lang="ts">
// A time-off request opened from its row, read only, followed live: who, its type, its days, its status, its reason,
// its notes and who approved it. The server gives a person their own and everyone's only to whoever may see them;
// what it refuses is said instead of the fields. «Close» is its only button, beside «Copy link»: it is always open at
// its own address.
import { FormModal, InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { computed } from 'vue';

import { useLocale, useT } from '../composables/useT';
import { dailyHours, dayOfTimeOff } from '../lib/format';
import RecordFields from './RecordFields.vue';

const props = defineProps<{ timeOffId: string }>();
const open = defineModel<boolean>('open', { required: true });

const t = useT();
const locale = useLocale();
const { data: request, error } = useLive('staff.time_off.detail', () => ({ id: props.timeOffId }));

const dash = (value: string | null | undefined): string => (value && value.trim() ? value : '—');

const title = computed(() =>
  request.value ? t('staff.timeOff.detail.titleOf', { name: request.value.member_name }) : t('staff.timeOff.detail.title'),
);

const fields = computed<Array<[string, string]>>(() => {
  const r = request.value;
  if (!r) return [];
  const hours = dailyHours(r, locale.value);
  return [
    [t('staff.timeOff.columns.member'), r.member_name],
    [t('staff.timeOff.columns.type'), t(`staff.leaveType.${r.leave_type}`)],
    [t('staff.timeOff.columns.from'), dayOfTimeOff(r, 'start', locale.value)],
    [t('staff.timeOff.columns.to'), dayOfTimeOff(r, 'end', locale.value)],
    ...(hours ? [[t('staff.timeOff.columns.hours'), t('staff.timeOff.eachDay', { hours })] as [string, string]] : []),
    [t('staff.timeOff.columns.status'), t(`staff.requestStatus.${r.status}`)],
    [t('staff.timeOff.columns.reason'), dash(r.reason)],
    [t('staff.timeOff.detail.notes'), dash(r.notes)],
    [t('staff.timeOff.detail.approvedBy'), dash(r.approved_by_name)],
  ];
});
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="staff-time-off-detail"
    :title="title"
    readonly
    copy-link
    phone-layout="fullscreen"
  >
    <InlineFeedback
      v-if="error"
      tone="danger"
      data-testid="staff-time-off-detail-error"
    >
      {{ error.message }}
    </InlineFeedback>
    <RecordFields
      v-else-if="request"
      testid="staff-time-off-detail"
      :fields="fields"
    />
    <p
      v-else
      role="status"
      data-testid="staff-time-off-detail-loading"
    >
      {{ $t('staff.loading') }}
    </p>
  </FormModal>
</template>
