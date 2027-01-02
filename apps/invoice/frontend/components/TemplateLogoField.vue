<script lang="ts">
import type { TemplateLogoIn } from '../../../../frontend/generated/operation-types/invoice';

/** A template's own logo in its window: what it shows (empty: the business's) and the file to upload when it is saved. */
export interface LogoDraft {
  url: string;
  upload: Omit<TemplateLogoIn, 'template_id'> | null;
}
</script>

<script setup lang="ts">
// The logo of a template in its window (INVOICE-F39): its own, chosen, replaced or removed, which goes up when the
// template is saved; while it has none, the business's, which its documents show.
import { ImageUpload, type ImageUploadValue } from '@erplora/ui/components';

import { readAsBase64 } from '../../../../base/frontend/lib/upload';
import './template-form.css';

defineProps<{
  businessLogo: string;
  /** What the server refused of it. */
  error: string;
}>();
const logo = defineModel<LogoDraft>({ required: true });

let picked: LogoDraft['upload'] = null;

/** The file waits in the window until the template is saved. */
async function read(file: File): Promise<ImageUploadValue> {
  const data = await readAsBase64(file);
  picked = { filename: file.name, content_type: file.type as TemplateLogoIn['content_type'], data_base64: data };
  return { id: file.name, url: `data:${file.type};base64,${data}` };
}

function change(next: ImageUploadValue | null): void {
  logo.value = next ? { url: next.url, upload: picked } : { url: '', upload: null };
}
</script>

<template>
  <div class="template-form__logo">
    <ImageUpload
      :model-value="logo.url ? { id: logo.url, url: logo.url } : null"
      :label="$t('invoice.templates.form.logo')"
      :upload="read"
      testid="template-logo"
      @update:model-value="change"
    />
    <p
      v-if="error"
      class="template-form__refused"
      role="alert"
      data-testid="template-logo-refused"
    >
      {{ error }}
    </p>
    <figure
      v-if="!logo.url && businessLogo"
      class="template-form__business-logo"
      data-testid="template-logo-business"
    >
      <figcaption>{{ $t('invoice.templates.form.businessLogo') }}</figcaption>
      <img
        :src="businessLogo"
        alt=""
      >
    </figure>
  </div>
</template>
