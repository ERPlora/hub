<script setup lang="ts">
// «Tip-outs to another role» of a rule (TIP-F09): a line per tip-out — the role that gives, the one that receives, the
// % and whether it is of their sales without VAT or of their tips — with «Add a tip-out to another role» and a way to
// take one out. It edits a copy: every change gives the lines back whole (`update:lines`).
import { InlineFeedback } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonCol, IonGrid, IonInput, IonRow, IonSelect, IonSelectOption } from '@ionic/vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { withoutRow, withRow } from '../../../../base/frontend/lib/form-rows';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import '../../../../base/frontend/settings.css';
import { lineError, newTipOutLine, type RoleOption, type TipOutLine } from '../lib/split';
import type { TipOutOut } from '../../../../frontend/generated/operation-types/tip';
import './rule-lines.css';

const props = defineProps<{
  lines: TipOutLine[];
  /** The roles a line can take. */
  options: RoleOption[];
  /** The server's reasons, by field path (`tip_outs.0.percent`). */
  errors: Readonly<Record<string, string>>;
}>();

const emit = defineEmits<{ 'update:lines': [lines: TipOutLine[]] }>();

const ENDS = ['from', 'to'] as const;
const BASES: readonly TipOutOut['base'][] = ['sales', 'tips'];

/** The tip-outs are refused as one («A role cannot give and receive…»): any change to them takes that away. */
const tipOutsChanged = useGroupChange('tipOutsGroup');
function give(lines: TipOutLine[]): void {
  emit('update:lines', lines);
  tipOutsChanged();
}
const change = (index: number, next: Partial<TipOutLine>): void =>
  give(props.lines.map((line, at) => (at === index ? { ...line, ...next } : line)));
const add = (): void => give(withRow(props.lines, newTipOutLine()));
const remove = (index: number): void => give(withoutRow(props.lines, index));

const roleOf = (line: TipOutLine, end: (typeof ENDS)[number]): string => (end === 'from' ? line.fromRoleId : line.toRoleId);
const pickRole = (index: number, end: (typeof ENDS)[number], value: unknown): void =>
  change(index, end === 'from' ? { fromRoleId: String(value ?? '') } : { toRoleId: String(value ?? '') });
const reason = (index: number, field: string) => lineError(props.errors, `tip_outs.${index}`, field);
const invalid = (text: string | undefined) => ({ 'ion-invalid': !!text, 'ion-touched': !!text });
</script>

<template>
  <FieldGroup
    ref="tipOutsGroup"
    name="tip_outs"
    class="settings-card__field"
  >
    <legend class="settings-card__label">
      {{ $t('tip.split.form.tipOuts') }}
    </legend>
    <InlineFeedback
      v-if="errors.tip_outs"
      tone="danger"
      data-testid="tip-rule-form-tip-outs-error"
    >
      {{ errors.tip_outs }}
    </InlineFeedback>
    <ion-grid class="tip-rule-lines ion-no-padding ion-margin-top">
      <ion-row
        v-for="(line, index) in lines"
        :key="index"
        class="ion-align-items-center ion-margin-bottom"
      >
        <ion-col
          v-for="end in ENDS"
          :key="end"
          size="6"
          :class="['tip-rule-lines__role', { 'ion-padding-end': end === 'from' }]"
        >
          <ion-select
            :data-testid="`tip-rule-form-${end}-${index}`"
            :name="`tip_outs.${index}.${end}_role_id`"
            :label="end === 'from' ? $t('tip.split.form.gives') : $t('tip.split.form.receives')"
            label-placement="stacked"
            fill="outline"
            mode="md"
            interface="popover"
            :value="roleOf(line, end)"
            :error-text="reason(index, `${end}_role_id`)"
            :class="invalid(reason(index, `${end}_role_id`))"
            @ion-change="pickRole(index, end, $event.detail.value)"
          >
            <ion-select-option
              v-for="role in options"
              :key="role.id"
              :value="role.id"
            >
              {{ role.name }}
            </ion-select-option>
          </ion-select>
        </ion-col>
        <ion-col
          size="3"
          class="ion-padding-end ion-margin-top"
        >
          <ion-input
            :data-testid="`tip-rule-form-percent-${index}`"
            :name="`tip_outs.${index}.percent`"
            :label="$t('tip.split.form.percent')"
            label-placement="stacked"
            fill="outline"
            mode="md"
            inputmode="decimal"
            :value="line.percent"
            :error-text="reason(index, 'percent')"
            :class="invalid(reason(index, 'percent'))"
            @ion-input="change(index, { percent: String($event.detail.value ?? '') })"
          />
        </ion-col>
        <ion-col
          size="7"
          class="ion-padding-end ion-margin-top"
        >
          <ion-select
            :data-testid="`tip-rule-form-base-${index}`"
            :name="`tip_outs.${index}.base`"
            :label="$t('tip.split.form.base')"
            label-placement="stacked"
            fill="outline"
            mode="md"
            interface="popover"
            :value="line.base"
            @ion-change="change(index, { base: $event.detail.value === 'tips' ? 'tips' : 'sales' })"
          >
            <ion-select-option
              v-for="base in BASES"
              :key="base"
              :value="base"
            >
              {{ $t(`tip.split.form.bases.${base}`) }}
            </ion-select-option>
          </ion-select>
        </ion-col>
        <ion-col
          size="2"
          class="ion-text-end ion-margin-top"
        >
          <ion-button
            fill="clear"
            color="medium"
            :data-testid="`tip-rule-form-remove-tip-out-${index}`"
            :aria-label="$t('tip.split.form.removeTipOut')"
            :title="$t('tip.split.form.removeTipOut')"
            @click="remove(index)"
          >
            <HubIcon
              slot="icon-only"
              name="ion:trash-outline"
            />
          </ion-button>
        </ion-col>
      </ion-row>
    </ion-grid>
    <div>
      <ion-button
        fill="outline"
        size="small"
        data-testid="tip-rule-form-add-tip-out"
        :aria-label="$t('tip.split.form.addTipOut')"
        :title="$t('tip.split.form.addTipOut')"
        @click="add"
      >
        <HubIcon
          slot="icon-only"
          name="ion:add-outline"
        />
      </ion-button>
    </div>
  </FieldGroup>
</template>

