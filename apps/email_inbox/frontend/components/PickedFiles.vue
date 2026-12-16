<script setup lang="ts">
// The files of an email before it is sent (kept with its draft, or just picked), each with the cross that removes it.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

import { formatSize } from '../../../../base/frontend/lib/files';
import { useLocale } from '../../../../base/frontend/lib/translate';
import type { ShownFile } from '../composables/useDraftFiles';

defineProps<{ files: readonly ShownFile[]; testid: string }>();
const emit = defineEmits<{ remove: [key: string] }>();

const locale = useLocale();
</script>

<template>
  <ul
    v-if="files.length"
    class="ei-picked"
    :data-testid="`${testid}-files`"
  >
    <li
      v-for="(file, index) in files"
      :key="file.key"
      class="ei-picked__file"
      :data-testid="`${testid}-file-${index}`"
    >
      <HubIcon
        class="ei-picked__icon"
        name="ion:document-outline"
      />
      <strong class="ei-picked__name">{{ file.name }}</strong>
      <small class="ei-picked__size">{{ formatSize(file.size, locale) }}</small>
      <ion-button
        fill="clear"
        size="small"
        class="ei-picked__remove"
        :data-testid="`${testid}-file-${index}-remove`"
        :aria-label="$t('email_inbox.composer.removeFile', { name: file.name })"
        :title="$t('email_inbox.composer.removeFile', { name: file.name })"
        @click="emit('remove', file.key)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:close-outline"
        />
      </ion-button>
    </li>
  </ul>
</template>

<style scoped>
.ei-picked {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.ei-picked__file {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  padding: 0 4px 0 12px;
  border: 1px solid var(--ep-border);
  border-radius: var(--ep-radius-md);
  background: var(--ion-card-background);
}
.ei-picked__icon {
  flex: none;
  color: var(--ion-color-primary);
}
.ei-picked__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ei-picked__size {
  flex: none;
  color: var(--ep-text-muted);
}
.ei-picked__remove {
  min-width: var(--ep-touch-min);
  min-height: var(--ep-touch-min);
}
</style>
