<script setup lang="ts">
// STAFF-F06 «Dar de baja a un profesional»: the old confirmation with its two inputs — «Last day
// (today if empty)» and «Reason (optional)» — as a consequential dialog (alertdialog, red action). It
// sends `staff.member.terminate`; the day only when given (the server takes today in the business's
// calendar). The termination is final and at once, so the calendar ends today on the business's clock;
// the person disappears from the list through the stream.
import { DateField, FormModal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonTextarea } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import { useBusinessToday } from '../../../../base/frontend/lib/zone';

import type { MemberDetailOut, MemberRowOut, TerminateIn } from '../../../../frontend/generated/operation-types/staff';

const props = defineProps<{
  /** Who leaves; `null` while no row asked. */
  member: MemberRowOut | MemberDetailOut | null;
}>();

const open = defineModel<boolean>('open', { default: false });

const canDismiss = useUnsavedFormOnOpen('staff-member-terminate', () => ({ lastDay: lastDay.value, reason: reason.value }), open);

const lastDay = ref('');
const reason = ref('');
const { run, error, pending } = useCommand('staff.member.terminate');
const today = useBusinessToday();

watch(open, (isOpen) => {
  if (!isOpen) return;
  lastDay.value = '';
  reason.value = '';
  error.value = null;
});

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

async function terminate(): Promise<void> {
  const member = props.member;
  if (!member) return;
  const input: TerminateIn = { id: member.id, reason: reason.value.trim() };
  if (lastDay.value) input.termination_date = lastDay.value;
  try {
    await run(input);
  } catch {
    return; // The dialog paints the error.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="staff-member-terminate"
    size="sm"
    role="alertdialog"
    submit-color="danger"
    submit-icon="ion:person-remove-outline"
    :title="$t('staff.members.terminate.title')"
    :submit-label="$t('staff.members.terminate.confirm')"
    :pending="pending"
    :error="error"
    @submit="terminate"
  >
    <template #default="{ fieldErrors }">
      <div
        class="staff-terminate"
      >
        <p
          class="staff-terminate__message"
          data-testid="staff-member-terminate-message"
        >
          {{ $t('staff.members.terminate.message', { name: member?.full_name ?? '' }) }}
        </p>
        <DateField
          v-model="lastDay"
          testid="staff-member-terminate-termination_date"
          name="termination_date"
          :max="today"
          :label="$t('staff.members.terminate.date')"
          :error-text="fieldErrors.termination_date"
        />
        <ion-textarea
          data-testid="staff-member-terminate-reason"
          name="reason"
          :value="reason"
          :label="$t('staff.members.terminate.reason')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="500"
          :auto-grow="true"
          :error-text="fieldErrors.reason"
          :class="invalid(fieldErrors.reason)"
          @ion-input="reason = text($event.detail.value)"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.staff-terminate {
  display: grid;
  gap: 14px;
}
.staff-terminate__message {
  margin: 0;
  line-height: 1.45;
}
</style>
