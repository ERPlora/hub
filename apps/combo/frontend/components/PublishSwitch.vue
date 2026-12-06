<script setup lang="ts">
// «Publish online» of the menu builder (COMBO-F16): saved the moment it moves. On, the address of the menus' public
// page, opened in another tab, and, while the till does not offer the menu, that the page does not show it. A refusal
// puts the switch back and says why; whoever may not manage menus sees it and cannot move it.
import { InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { IonToggle } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import type { ComboViewOut } from '../operations-public';

const props = defineProps<{ menu: ComboViewOut }>();

const session = useSession();
const canManage = computed(() => session.can('combo.manage'));
const publish = useCommand('combo.combo.set_published');
const checked = ref(props.menu.is_published);

watch(
  () => props.menu.is_published,
  (now) => {
    checked.value = now;
  },
);

async function change(on: boolean): Promise<void> {
  if (on === props.menu.is_published) return;
  checked.value = on;
  try {
    await publish.run({ id: props.menu.id, is_published: on });
  } catch {
    checked.value = props.menu.is_published; // Said under the switch.
  }
}
</script>

<template>
  <div
    class="combo-publish"
    data-testid="combo-publish"
  >
    <ion-toggle
      data-testid="combo-publish-toggle"
      :checked="checked"
      :disabled="!canManage || publish.pending.value"
      label-placement="end"
      justify="start"
      @ion-change="change($event.detail.checked)"
    >
      {{ $t('combo.publish.label') }}
    </ion-toggle>
    <a
      v-if="menu.is_published"
      class="combo-publish__url"
      data-testid="combo-publish-url"
      :href="menu.page_url"
      target="_blank"
      rel="noopener"
    >{{ menu.page_url }}</a>
    <p
      v-if="menu.is_published && !menu.sellable"
      class="combo-publish__note"
      data-testid="combo-publish-hidden"
    >
      {{ $t('combo.publish.hidden') }}
    </p>
    <InlineFeedback
      v-if="publish.error.value"
      tone="danger"
      data-testid="combo-publish-error"
    >
      {{ publish.error.value.message }}
    </InlineFeedback>
  </div>
</template>

<style scoped>
.combo-publish {
  display: grid;
  gap: 0.375rem;
  min-width: 0;
}
.combo-publish__url {
  overflow-wrap: anywhere;
  font-size: 0.875rem;
}
.combo-publish__note {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ep-text-muted);
}
</style>
