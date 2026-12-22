<script setup lang="ts">
// The top of what the inbox has open: its title and its own way out, Back to the list before the title when it takes
// the whole page, «Close» at the end of its line when it sits beside the list. While it is open, Android's Back on the
// installed app takes the same way out; the browser's own undoes its step of the address. While what is open is sending (`held`), there is no way out: the screen stays.
// As it opens, the focus goes to its title, where a screen reader starts reading what opened. What is open at an address
// of its own (`copyLink`) carries «Copy link» after its title.
import { CopyLinkButton } from '@erplora/ui/components';
import { HubIcon, useSystemBack } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, onMounted, useTemplateRef } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';

const props = defineProps<{ title: string; wide: boolean; testid: string; held?: boolean; copyLink?: boolean }>();
const emit = defineEmits<{ close: [] }>();

const t = useT();
const heading = useTemplateRef<HTMLElement>('heading');
onMounted(() => heading.value?.focus({ preventScroll: true }));

function leave(): void {
  if (!props.held) emit('close');
}
useSystemBack(() => true, leave, { browser: false });
const way = computed(() =>
  props.wide ? { icon: 'ion:close', label: t('email_inbox.close') } : { icon: 'ion:arrow-back-outline', label: t('email_inbox.backToList') },
);
</script>

<template>
  <header
    class="ei-pane-top"
    :class="{ 'ei-pane-top--beside': wide }"
  >
    <ion-button
      fill="clear"
      class="ei-pane-top__way"
      :data-testid="`${testid}-close`"
      :aria-label="way.label"
      :title="way.label"
      :disabled="held"
      @click="leave"
    >
      <HubIcon
        slot="icon-only"
        :name="way.icon"
      />
    </ion-button>
    <h2
      ref="heading"
      tabindex="-1"
      class="ei-pane-top__title"
      :data-testid="`${testid}-title`"
    >
      {{ title }}
    </h2>
    <CopyLinkButton
      v-if="copyLink"
      fill="clear"
      class="ei-pane-top__link"
      :data-testid="`${testid}-copy-link`"
    />
  </header>
</template>

<style scoped>
.ei-pane-top {
  display: flex;
  align-items: center;
  gap: 4px;
}
.ei-pane-top__title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  overflow-wrap: break-word;
}
/* It takes the focus only for a screen reader to start there: no ring around a heading. */
.ei-pane-top__title:focus {
  outline: none;
}
.ei-pane-top__way,
.ei-pane-top__link {
  flex: none;
  min-height: var(--ep-touch-min);
  margin: 0;
}
/* Beside the list, «Close» sits at the end of the line, where a closing cross is looked for. */
.ei-pane-top--beside .ei-pane-top__way {
  order: 1;
}
</style>
