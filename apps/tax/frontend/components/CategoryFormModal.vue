<script setup lang="ts">
// TAX-F02 (create a category of the business's own) and TAX-F20 (correct one): Key, Name and Description in a dialog,
// «Add» for a new one and «Save» for one that exists, whose Key is shown but never changes. The server validates; the
// dialog closes only when it saved, and the live list paints the row by itself. A refusal stays in the dialog, under
// its field.
import { FormModal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { IonInput } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useT } from '../composables/useT';
import type { CategoryOut } from '../operations/categories';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

const props = withDefaults(defineProps<{ category?: CategoryOut | null }>(), { category: null });
const open = defineModel<boolean>('open', { default: false });

const t = useT();
const blank = () => ({ key: '', name: '', description: '' });
const form = ref(blank());
const creation = useCommand('tax.category.create');
const update = useCommand('tax.category.rename');
const editing = computed(() => props.category !== null);
const command = computed(() => (editing.value ? update : creation));
const pending = computed(() => command.value.pending.value);

const complete = computed(() => form.value.key.trim() !== '' && form.value.name.trim() !== '');
const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

watch(
  () => [open.value, props.category?.id] as const,
  ([isOpen]) => {
    if (!isOpen || !props.category) return;
    const { key, name, description } = props.category;
    form.value = { key, name, description };
  },
  { immediate: true },
);

function set(field: keyof ReturnType<typeof blank>, value: unknown): void {
  form.value = { ...form.value, [field]: value == null ? '' : String(value) };
}

async function save(): Promise<void> {
  const key = form.value.key.trim();
  const texts = { name: form.value.name.trim(), description: form.value.description.trim() };
  try {
    if (editing.value) await update.run({ tax_category_key: key, ...texts });
    else await creation.run({ key, ...texts });
  } catch {
    return; // `error` holds it and the dialog paints it.
  }
  cancel();
  open.value = false;
}

function cancel(): void {
  form.value = blank();
  creation.error.value = null;
  update.error.value = null;
}

const canDismiss = useUnsavedFormOnOpen('tax-category-form', form, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="tax-category-form"
    :title="editing ? t('tax.categories.form.titleEdit') : t('tax.categories.form.title')"
    :submit-label="editing ? t('tax.save') : t('tax.add')"
    :pending="pending"
    :error="command.error.value"
    :submit-disabled="!complete"
    @submit="save"
    @cancel="cancel"
  >
    <template #default="{ fieldErrors }">
      <ion-input
        data-testid="tax-category-form-key"
        name="key"
        :value="form.key"
        :label="$t('tax.categories.columns.key')"
        :placeholder="$t('tax.categories.form.keyPlaceholder')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="80"
        :disabled="editing"
        autocapitalize="off"
        :error-text="fieldErrors.key"
        :class="invalid(fieldErrors.key)"
        @ion-input="set('key', $event.detail.value)"
      />
      <ion-input
        data-testid="tax-category-form-name"
        name="name"
        :value="form.name"
        :label="$t('tax.categories.columns.name')"
        :placeholder="$t('tax.categories.form.namePlaceholder')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="255"
        :error-text="fieldErrors.name"
        :class="invalid(fieldErrors.name)"
        @ion-input="set('name', $event.detail.value)"
      />
      <ion-input
        data-testid="tax-category-form-description"
        name="description"
        :value="form.description"
        :label="$t('tax.categories.columns.description')"
        :placeholder="$t('tax.categories.form.descriptionPlaceholder')"
        label-placement="floating"
        fill="outline"
        mode="md"
        :maxlength="1000"
        :error-text="fieldErrors.description"
        :class="invalid(fieldErrors.description)"
        @ion-input="set('description', $event.detail.value)"
      />
    </template>
  </FormModal>
</template>
