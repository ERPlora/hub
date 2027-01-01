<script setup lang="ts">
// «Seat again» a parked check (WORKBOOK «Sesiones»; TABLE-F24): the tables free right now — available or
// reserved, in service — read live, to pick one; «Seat» sits the check there (`table.session.restore`),
// where its check of Sales takes the table's title. At a table its reservations paint Reserved, whose party it is
// comes before seating (TABLE-F28). With none free, it says so; a refusal stays here.
import { FloorPartyChoice, FormModal, missingOf } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonSelect, IonSelectOption } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { usePartyLines, type Whose, whoseParty } from '../composables/usePartyLines';
import type { SessionOut } from '../../../../frontend/generated/operation-types/table';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

const props = defineProps<{ session: SessionOut | null; timeZone: string }>();
const open = defineModel<boolean>('open', { default: false });

const { data } = useLive('table.table.list', { in_service: true, sort: 'number', limit: 100 });
const free = computed(() => (data.value?.rows ?? []).filter((table) => table.status === 'available' || table.status === 'reserved'));
const tableId = ref('');
const mayClose = useUnsavedFormOnOpen('table-restore', tableId, open);
const restore = useCommand('table.session.restore');
const { partiesAt } = usePartyLines(() => props.timeZone);
const parties = computed(() => partiesAt(free.value.find((table) => table.id === tableId.value) ?? null));
const asking = ref(false);
/** The choice whose seat is on its way. */
const picking = ref<string>();

watch(open, (isOpen) => {
  if (!isOpen) return;
  tableId.value = '';
  asking.value = false;
  restore.error.value = null;
});

function submit(): void {
  if (parties.value.length) asking.value = true;
  else void seat();
}

async function pickParty(choice: string): Promise<void> {
  picking.value = choice;
  await seat(whoseParty(choice));
  picking.value = undefined;
  asking.value = false;
}

async function seat(whose?: Whose): Promise<void> {
  if (!props.session || !tableId.value) return;
  try {
    await restore.run({ id: props.session.id, table_id: tableId.value, ...whose });
  } catch {
    return; // The dialog says why.
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    testid="table-restore"
    :can-dismiss="mayClose"
    size="sm"
    :title="$t('table.sessions.restore.title')"
    :submit-label="$t('table.sessions.restore.confirm')"
    :cancel-label="$t('table.cancel')"
    :readonly="asking"
    :pending="restore.pending.value"
    :error="restore.error.value"
    :missing="missingOf({ table_id: tableId })"
    :submit-disabled="data !== undefined && free.length === 0"
    @submit="submit"
  >
    <template #default="{ fieldErrors }">
      <p
        v-if="data && free.length === 0"
        data-testid="table-restore-none"
      >
        {{ $t('table.sessions.restore.noFree') }}
      </p>
      <FloorPartyChoice
        v-else-if="asking"
        :question="$t('table.sheet.whoseParty')"
        :parties="parties"
        :walk-in="$t('table.sheet.walkIn')"
        testid="table-restore-party"
        :pending="picking"
        @pick="pickParty"
      />
      <ion-select
        v-else
        data-testid="table-restore-table"
        name="table_id"
        :value="tableId"
        :label="$t('table.sessions.restore.table')"
        label-placement="floating"
        fill="outline"
        mode="md"
        interface="popover"
        :error-text="fieldErrors.table_id"
        :class="{ 'ion-invalid': !!fieldErrors.table_id, 'ion-touched': !!fieldErrors.table_id }"
        @ion-change="tableId = $event.detail.value ?? ''"
      >
        <ion-select-option
          v-for="table in free"
          :key="table.id"
          :value="table.id"
        >
          {{ table.number }} · {{ table.zone_name ?? $t('table.form.noZone') }}
        </ion-select-option>
      </ion-select>
    </template>
  </FormModal>
</template>
