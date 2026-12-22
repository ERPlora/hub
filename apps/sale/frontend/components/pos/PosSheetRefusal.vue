<script setup lang="ts">
// The refusal a till sheet reads over its buttons, in the server's words. It is about what the sheet held when it was
// sent, so it goes as soon as that changes (`holds`), and the next refusal is read again.
import { useRefusal } from '@erplora/ui/components';
import { watch } from 'vue';

const props = defineProps<{
  error: string | null;
  testid: string;
  /** What the person typed or picked in the sheet; nothing in one of taps alone. */
  holds?: unknown;
}>();

const { showsError, changed } = useRefusal(() => (props.error ? { message: props.error } : null));
watch(() => JSON.stringify(props.holds), () => changed());
</script>

<template>
  <p
    v-if="showsError"
    class="pos-sheet-error"
    role="alert"
    :data-testid="testid"
  >
    {{ error }}
  </p>
</template>
