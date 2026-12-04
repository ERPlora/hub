<script setup lang="ts">
// «Save as template» (INVOICE-F39): the sheet's free blocks and footnote, with a name, a logo and a colour, as a new template
// or over the one the sheet uses, which may be removed here too. Each refusal stays under its field (`useTemplateForm`).
import { ColorInput, FormModal } from '@erplora/ui/components';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonItem, IonSelect, IonSelectOption, IonToggle } from '@ionic/vue';

import FieldGroup from '../../../../base/frontend/components/FieldGroup.vue';
import { useGroupChange } from '../../../../base/frontend/lib/group-change';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';
import type { SheetTemplates } from '../composables/useSheetTemplates';
import type { TextsPayload } from '../composables/useSheetTexts';
import { isColor, useTemplateForm } from '../composables/useTemplateForm';
import { invalidMarks } from '../lib/refusal';
import TemplateLogoField from './TemplateLogoField.vue';
import './template-form.css';

const props = defineProps<{ templates: SheetTemplates; texts: () => TextsPayload }>();
const open = defineModel<boolean>('open', { required: true });

const { form, edited, editing, targets, error, pending, set, choose, save, remove } = useTemplateForm(open, props.templates, () => props.texts());

const colorChanged = useGroupChange('colorGroup');

function setColor(color: string): void {
  set('color', color);
  colorChanged();
}

/** A text that is no colour reaches the form as it is, so it is never saved as the colour before it. */
function typedColor(event: Event): void {
  const input = event.target as HTMLInputElement;
  if (input.type !== 'color' && !isColor(input.value)) setColor(input.value);
}

/** The colour says under itself why it is not one once it is left. */
function submit(): void {
  if (!isColor(form.value.color)) (document.activeElement as HTMLElement | null)?.blur();
  void save();
}

const canDismiss = useUnsavedFormOnOpen('invoice-template-form', edited, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="invoice-template-form"
    :title="$t('invoice.templates.keep')"
    :cancel-label="$t('invoice.cancel')"
    :pending="pending"
    :error="error"
    @submit="submit"
  >
    <template #default="{ fieldErrors }">
      <div class="template-form">
        <div
          v-if="targets.length"
          class="template-form__target"
        >
          <ion-select
            data-testid="invoice-template-target"
            name="target"
            :label="$t('invoice.templates.form.target')"
            label-placement="floating"
            fill="outline"
            mode="md"
            interface="popover"
            :value="form.target"
            :error-text="fieldErrors.target"
            :class="invalidMarks(fieldErrors.target)"
            @ion-change="choose(String($event.detail.value))"
          >
            <ion-select-option
              v-for="target in targets"
              :key="target.id"
              :value="target.id"
            >
              {{ target.label }}
            </ion-select-option>
          </ion-select>
          <ion-button
            v-if="editing"
            fill="clear"
            color="danger"
            :disabled="pending"
            :aria-label="$t('invoice.templates.remove.button')"
            :title="$t('invoice.templates.remove.button')"
            data-testid="invoice-template-remove"
            @click="remove()"
          >
            <HubIcon
              slot="icon-only"
              name="ion:trash-outline"
            />
          </ion-button>
        </div>
        <ion-input
          data-testid="invoice-template-name"
          data-autofocus
          name="name"
          :label="$t('invoice.templates.form.name')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="80"
          :value="form.name"
          :error-text="fieldErrors.name"
          :class="invalidMarks(fieldErrors.name)"
          @ion-input="set('name', String($event.detail.value ?? ''))"
        />
        <TemplateLogoField
          :model-value="form.logo"
          :business-logo="templates.businessLogo()"
          :error="fieldErrors.logo ?? ''"
          @update:model-value="set('logo', $event)"
        />
        <FieldGroup
          ref="colorGroup"
          name="color"
        >
          <div @input="typedColor">
            <ColorInput
              :model-value="form.color"
              :label="$t('invoice.templates.form.color')"
              testid="invoice-template-color"
              @update:model-value="setColor"
            />
          </div>
          <p
            v-if="fieldErrors.color"
            class="template-form__refused"
            role="alert"
            data-testid="invoice-template-color-refused"
          >
            {{ fieldErrors.color }}
          </p>
        </FieldGroup>
        <ion-item lines="none">
          <ion-toggle
            data-testid="invoice-template-default"
            :checked="form.isDefault"
            @ion-change="set('isDefault', !!$event.detail.checked)"
          >
            {{ $t('invoice.templates.form.isDefault') }}
          </ion-toggle>
        </ion-item>
      </div>
    </template>
  </FormModal>
</template>
