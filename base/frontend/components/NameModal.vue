<script setup lang="ts">
// A window that only asks for a name: a new folder, a file or a report renamed. Without one, its button marks the field.
import { FormModal, type FormModalError, missingOf } from '@erplora/ui/components';
import { IonInput } from '@ionic/vue';

withDefaults(
  defineProps<{
    title: string;
    submitLabel: string;
    label: string;
    maxlength: number;
    testid: string;
    /** `data-testid` of the field (default `<testid>-name`). */
    fieldTestid?: string;
    counter?: boolean;
    pending?: boolean;
    error?: FormModalError | null;
    /** Asks before a name typed is lost: whoever opens it knows what it held. */
    canDismiss: () => boolean | Promise<boolean>;
  }>(),
  { fieldTestid: undefined, counter: false, pending: false, error: null },
);
const open = defineModel<boolean>('open', { default: false });
const name = defineModel<string>('name', { required: true });
defineEmits<{ submit: []; cancel: [] }>();
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    :testid="testid"
    :title="title"
    :submit-label="submitLabel"
    :pending="pending"
    :error="error"
    :missing="missingOf({ name })"
    @submit="$emit('submit')"
    @cancel="$emit('cancel')"
  >
    <template #default="{ fieldErrors }">
      <ion-input
        name="name"
        :data-testid="fieldTestid ?? `${testid}-name`"
        data-autofocus
        mode="md"
        fill="outline"
        label-placement="floating"
        :label="label"
        :value="name"
        :maxlength="maxlength"
        :counter="counter"
        :error-text="fieldErrors.name"
        :class="{ 'ion-invalid': !!fieldErrors.name, 'ion-touched': !!fieldErrors.name }"
        @ion-input="name = String($event.detail.value ?? '')"
      />
    </template>
  </FormModal>
</template>
