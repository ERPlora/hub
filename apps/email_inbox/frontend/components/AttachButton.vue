<script setup lang="ts">
// «Attach»: the paper clip opens the device's file chooser; the files picked go to whoever holds the email.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { ref } from 'vue';

const props = withDefaults(defineProps<{ testid: string; disabled?: boolean }>(), { disabled: false });
const emit = defineEmits<{ pick: [files: File[]] }>();

const input = ref<HTMLInputElement | null>(null);

function picked(event: Event): void {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files ?? []);
  if (!files.length) return;
  emit('pick', files);
  // The same file picked again is a new pick.
  target.value = '';
}
</script>

<template>
  <ion-button
    fill="clear"
    class="ei-attach"
    :disabled="props.disabled"
    :data-testid="`${testid}-attach`"
    :aria-label="$t('email_inbox.composer.attach')"
    :title="$t('email_inbox.composer.attach')"
    @click="input?.click()"
  >
    <HubIcon
      slot="icon-only"
      name="ion:attach-outline"
    />
  </ion-button>
  <input
    ref="input"
    class="ei-attach__input"
    type="file"
    multiple
    tabindex="-1"
    aria-hidden="true"
    :data-testid="`${testid}-attach-input`"
    @change="picked"
  >
</template>

<style scoped>
.ei-attach {
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
}
.ei-attach__input {
  display: none;
}
</style>
