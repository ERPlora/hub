<script setup lang="ts">
// TAX-F14 (teach a category alias by hand): the Alias (an outside text the inventory importer will
// meet), the Category in a Combo searching the server among all the business's and the Origin («Learned» to
// begin with), in a dialog (the old table's create panel). The server keeps the alias lowercase with
// single spaces and refuses a repeated one under Alias; the dialog closes when it is saved.
import { Combo, type ComboOption, FormModal, missingOf } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { IonInput, IonSelect, IonSelectOption } from '@ionic/vue';
import { ref, watch } from 'vue';

import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { categoryCombo } from '../lib/pickers';
import type { AliasOut } from '../../../../frontend/generated/operation-types/tax';

const open = defineModel<boolean>('open', { default: false });

const SOURCES: readonly AliasOut['source'][] = ['learned', 'shipped'];

const blank = () => ({ alias: '', category: '', source: 'learned' as AliasOut['source'] });
const form = ref(blank());
const { run, error, pending } = useCommand('tax.alias.create');

/** The category picker searches the server: all the business's categories, not a first page. */
const category = ref<ComboOption | null>(null);
const searchCategories = categoryCombo(useLiveClient());

const invalid = (message: string | undefined) => ({ 'ion-invalid': !!message, 'ion-touched': !!message });

function set<K extends keyof ReturnType<typeof blank>>(field: K, value: unknown): void {
  form.value = { ...form.value, [field]: value == null ? '' : String(value) };
}

function chooseCategory(option: ComboOption | null): void {
  category.value = option;
  set('category', option?.id);
}

function reset(): void {
  form.value = blank();
  category.value = null;
  error.value = null;
}

async function save(): Promise<void> {
  try {
    await run({ alias: form.value.alias.trim(), tax_category_key: form.value.category, source: form.value.source });
  } catch {
    return; // `error` holds it and the dialog paints it.
  }
  open.value = false;
}

// A new one opens blank: emptied as it closed, Ionic would paint the empty fields while it leaves.
watch(open, (isOpen) => {
  if (isOpen) reset();
});

const canDismiss = useUnsavedFormOnOpen('tax-alias-form', form, open);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="tax-alias-form"
    :title="$t('tax.aliases.form.title')"
    :submit-label="$t('tax.add')"
    :pending="pending"
    :error="error"
    :missing="missingOf({ alias: form.alias, tax_category_key: form.category })"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="tax-form">
        <ion-input
          data-testid="tax-alias-form-alias"
          name="alias"
          :value="form.alias"
          :label="$t('tax.aliases.columns.alias')"
          :placeholder="$t('tax.aliases.form.aliasPlaceholder')"
          label-placement="floating"
          fill="outline"
          mode="md"
          :maxlength="200"
          :error-text="fieldErrors.alias"
          :class="invalid(fieldErrors.alias)"
          @ion-input="set('alias', $event.detail.value)"
        />
        <Combo
          testid="tax-alias-form-category"
          name="tax_category_key"
          :model-value="category"
          :search="searchCategories"
          :label="$t('tax.aliases.columns.category')"
          :placeholder="$t('tax.aliases.form.categoryPlaceholder')"
          :error-text="fieldErrors.tax_category_key"
          @update:model-value="chooseCategory"
        />
        <ion-select
          data-testid="tax-alias-form-source"
          name="source"
          :value="form.source"
          :label="$t('tax.aliases.columns.source')"
          label-placement="floating"
          fill="outline"
          mode="md"
          interface="popover"
          :error-text="fieldErrors.source"
          :class="invalid(fieldErrors.source)"
          @ion-change="set('source', $event.detail.value)"
        >
          <ion-select-option
            v-for="source in SOURCES"
            :key="source"
            :value="source"
          >
            {{ $t(`tax.aliases.source.${source}`) }}
          </ion-select-option>
        </ion-select>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.tax-form {
  display: grid;
  gap: 14px;
}
</style>
