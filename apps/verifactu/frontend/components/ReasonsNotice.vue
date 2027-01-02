<script setup lang="ts">
// A notice that says why something cannot happen yet, one bullet per reason. It is a running text: the theme's reset
// takes the bullet off every list, and `ep-prose` gives this one back its bullet and indent.
import { InlineFeedback, type InlineFeedbackTone } from '@erplora/ui/components';

import type { WaitOut } from '../../../../frontend/generated/operation-types/verifactu';

defineProps<{
  tone: InlineFeedbackTone;
  /** The line the reasons follow («It cannot go live yet:»). */
  intro: string;
  reasons: WaitOut[];
}>();
</script>

<template>
  <InlineFeedback
    :tone="tone"
    class="ep-prose"
  >
    {{ intro }}
    <ul>
      <li
        v-for="reason in reasons"
        :key="reason.code"
      >
        {{ reason.message }}
      </li>
    </ul>
  </InlineFeedback>
</template>
