<script setup lang="ts">
// Settings › Business › Logo (BASE-F134): the business's logo and, beside it, how the receipt printer prints it.
// Whoever runs the business uploads, replaces or removes it at once, with no «Save»; everyone else sees it.
import { ImageUpload, type ImageUploadValue, InlineFeedback } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';
import { computed, ref, watch } from 'vue';

import { useBaseI18n } from '../../lib/i18n';
import { readAsBase64 } from '../../lib/upload';
import type { Business, BusinessLogo, LogoUploadIn } from '../../operations/business';

const props = defineProps<{ business: Business }>();

const { t } = useBaseI18n();
const session = useSession();
const canChange = computed(() => session.can('base.administer_hub'));
const setLogo = useCommand('base.business.logo_set');
const removeLogo = useCommand('base.business.logo_remove');

/** What the last command answered, until the business is read again with it. */
const answered = ref<BusinessLogo | null>(null);
watch(
  () => [props.business.logo_url, props.business.logo_print_url],
  () => {
    answered.value = null;
  },
);
const shown = computed(() => answered.value ?? { id: props.business.logo_url, url: props.business.logo_url, print_url: props.business.logo_print_url });
const value = computed<ImageUploadValue | null>(() => (shown.value.url ? { id: shown.value.id, url: shown.value.url } : null));
const removeFailed = ref(false);

async function upload(file: File): Promise<ImageUploadValue> {
  const kept = await setLogo.run({
    filename: file.name,
    content_type: file.type as LogoUploadIn['content_type'],
    data_base64: await readAsBase64(file),
  });
  answered.value = kept;
  return { id: kept.id, url: kept.url };
}

async function onChange(next: ImageUploadValue | null): Promise<void> {
  removeFailed.value = false;
  if (next) return;
  try {
    answered.value = await removeLogo.run({});
  } catch {
    removeFailed.value = true;
  }
}
</script>

<template>
  <div class="business-logo">
    <div class="business-logo__pictures">
      <ImageUpload
        class="business-logo__upload"
        :model-value="value"
        :label="t('base.settingsBusiness.logo')"
        :upload="upload"
        :disabled="!canChange || removeLogo.pending.value"
        testid="business-logo"
        @update:model-value="onChange"
      />
      <figure
        v-if="shown.print_url"
        class="business-logo__print"
        data-testid="business-logo-print"
      >
        <figcaption data-testid="business-logo-print-label">
          {{ t('base.settingsBusiness.logoPrint') }}
        </figcaption>
        <img
          :src="shown.print_url"
          :alt="t('base.settingsBusiness.logoPrintAlt')"
          data-testid="business-logo-print-image"
        >
      </figure>
    </div>
    <InlineFeedback
      v-if="removeFailed"
      tone="danger"
      data-testid="business-logo-remove-error"
      :heading="t('base.settingsBusiness.logoRemoveError')"
    />
    <p
      class="business-logo__note"
      data-testid="business-logo-use"
    >
      {{ t('base.settingsBusiness.logoUse') }}
    </p>
    <p
      v-if="!canChange"
      class="business-logo__note"
      data-testid="business-logo-others"
    >
      {{ t('base.settingsBusiness.logoOthers') }}
    </p>
  </div>
</template>

<style scoped>
.business-logo {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.business-logo__pictures {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px 16px;
}

.business-logo__upload {
  flex: 1 1 260px;
  min-width: 0;
}

.business-logo__print {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0 12px;
}

.business-logo__print figcaption {
  color: var(--ion-color-medium);
  font-size: 0.875rem;
}

.business-logo__print img {
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  padding: 8px;
  border: 1px solid var(--ion-color-step-150, #e4e7ec);
  border-radius: var(--ep-radius-sm, 8px);
  background: #fff;
  image-rendering: pixelated;
}

.business-logo__note {
  margin: 0;
  padding: 0 12px;
  color: var(--ion-color-medium);
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}
</style>
