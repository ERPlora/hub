<script setup lang="ts">
// Why the editor's last save was refused, above the form. A refusal by fields only points at them, so it goes with the
// first change the person makes (`showsError` of `useFormRefusal`, the page's); any other stays until the next save.
import { type FormModalError, InlineFeedback } from '@erplora/ui/components';

import { useT } from '../composables/useT';

defineProps<{
  error: FormModalError | null;
  /** Whether the refusal still has something to say. */
  shown: boolean;
}>();

const t = useT();
</script>

<template>
  <InlineFeedback
    v-if="error && shown"
    tone="danger"
    data-testid="website-save-error"
    :heading="t('website.saveError')"
  >
    {{ error.message }}
  </InlineFeedback>
</template>
