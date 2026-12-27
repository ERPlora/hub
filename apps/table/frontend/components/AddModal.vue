<script setup lang="ts">
// The plan's «+» (WORKBOOK «Plano de sala»; TABLE-F01, F02): «Add», where each action owns its field —
// Zone («New zone…») with «Add zone» (the zone goes last and becomes the chosen one: `zone`), and «Table
// number» («Auto-numbered» when left empty: the first free number of the zone) with «Add table», which asks
// for a zone first while there is none. The new table lands on the first free spot of the plan. A refusal stays here, under its field.
import { FormModal, type FormModalError } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonButton, IonInput } from '@ionic/vue';
import { computed, ref, shallowRef, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { judged } from '../../../../base/frontend/lib/judged';
import { useT } from '../../../../base/frontend/lib/translate';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

const props = defineProps<{ zoneId: string | null }>();
const open = defineModel<boolean>('open', { default: false });
const t = useT();

const canDismiss = useUnsavedFormOnOpen('table-add', () => ({ zoneName: zoneName.value, number: number.value }), open);
const emit = defineEmits<{ zone: [id: string] }>();

const zoneName = ref('');
const number = ref('');
const createZone = useCommand('table.zone.create');
const createTable = useAttemptedWrite('table.table.create', 'table', () => t('table.add.tableUnknown'));
const last = ref<'zone' | 'table'>('table');
const pending = computed(() => createZone.pending.value || createTable.pending.value);
/** What the last press could not send for want of a field; each press judges it again. */
const missing = shallowRef<FormModalError | null>(null);
const error = computed(() => missing.value ?? (last.value === 'zone' ? createZone.error.value : createTable.error.value));

watch(open, (isOpen) => {
  if (!isOpen) return;
  zoneName.value = '';
  number.value = '';
  missing.value = null;
  createZone.error.value = null;
  createTable.start();
});

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

async function addZone(): Promise<void> {
  last.value = 'zone';
  const name = zoneName.value.trim();
  missing.value = judged({ name: name ? undefined : t('table.add.zoneMissing') });
  if (missing.value) return;
  try {
    const zone = await createZone.run({ name });
    emit('zone', zone.id);
  } catch {
    return;
  }
  open.value = false;
}

async function addTable(): Promise<void> {
  last.value = 'table';
  missing.value = judged({ name: props.zoneId ? undefined : t('table.add.zoneFirst') });
  if (!props.zoneId) return;
  try {
    await createTable.run({ zone_id: props.zoneId, ...(number.value.trim() ? { number: number.value.trim() } : {}) });
  } catch {
    return;
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="table-add"
    :title="$t('table.add.title')"
    :pending="pending"
    :error="error"
  >
    <template #default="{ fieldErrors }">
      <div class="table-add">
        <ion-input
          data-testid="table-add-zone-name"
          name="name"
          :value="zoneName"
          :label="$t('table.add.zone')"
          :placeholder="$t('table.add.zonePlaceholder')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="100"
          :error-text="fieldErrors.name"
          :class="{ 'ion-invalid': !!fieldErrors.name, 'ion-touched': !!fieldErrors.name }"
          @ion-input="zoneName = text($event.detail.value)"
        />
        <div class="table-add__row">
          <ion-button
            fill="outline"
            data-testid="table-add-zone-submit"
            :disabled="pending"
            @click="addZone"
          >
            {{ $t('table.add.addZone') }}
          </ion-button>
        </div>
        <ion-input
          data-testid="table-add-table-number"
          name="number"
          :value="number"
          :label="$t('table.add.number')"
          :placeholder="$t('table.add.numberPlaceholder')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="20"
          :error-text="fieldErrors.number"
          :class="{ 'ion-invalid': !!fieldErrors.number, 'ion-touched': !!fieldErrors.number }"
          @ion-input="number = text($event.detail.value)"
        />
        <div class="table-add__row">
          <ion-button
            data-testid="table-add-table-submit"
            :disabled="pending"
            @click="addTable"
          >
            {{ $t('table.add.addTable') }}
          </ion-button>
        </div>
      </div>
    </template>
    <template #footer="{ cancel }">
      <ion-button
        fill="clear"
        data-testid="table-add-close"
        @click="cancel"
      >
        {{ $t('table.close') }}
      </ion-button>
    </template>
  </FormModal>
</template>

<style scoped>
.table-add {
  display: grid;
  gap: 12px;
}
.table-add__row {
  display: flex;
  justify-content: flex-end;
}
</style>
