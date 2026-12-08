<script setup lang="ts">
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { type RouteLocationRaw, useRouter } from 'vue-router';

const props = defineProps<{ title: string; aside?: string; to?: RouteLocationRaw; linkLabel?: string; testid?: string }>();
const router = useRouter();

function open(): void {
  if (props.to) void router.push(props.to);
}
</script>

<template>
  <section
    class="ep-surface expense-report-section"
    :data-testid="testid"
  >
    <header class="expense-report-section__head">
      <h2>{{ title }}</h2>
      <span v-if="aside">{{ aside }}</span>
      <ion-button
        v-if="to"
        fill="clear"
        :aria-label="linkLabel"
        :title="linkLabel"
        :data-testid="testid && `${testid}-open`"
        @click="open"
      >
        <HubIcon
          slot="icon-only"
          name="ion:chevron-forward-outline"
        />
      </ion-button>
    </header>
    <slot />
  </section>
</template>

<style scoped>
.expense-report-section {
  min-width: 0;
  margin-top: 0.875rem;
  padding: 1rem;
  container-type: inline-size;
}
.expense-report-section__head {
  display: flex;
  align-items: center;
  gap: 0.25rem 0.75rem;
  min-height: 44px;
  margin: -0.375rem 0 0.5rem;
}
.expense-report-section__head h2 {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 650;
}
.expense-report-section__head span {
  margin-inline-start: auto;
  color: var(--ep-text-muted);
  font-size: 0.75rem;
  text-align: end;
}
.expense-report-section__head ion-button {
  flex: none;
  min-width: 44px;
  min-height: 44px;
  margin: 0 -0.5rem 0 auto;
  --color: var(--ep-primary-text);
}
.expense-report-section__head span + ion-button {
  margin-inline-start: 0;
}
</style>
