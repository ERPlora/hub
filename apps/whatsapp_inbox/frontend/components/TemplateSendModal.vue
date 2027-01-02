<script setup lang="ts">
// WHATSAPP_INBOX-F33 (send a template): the only way to write after Meta's 24-hour window, and the way
// to start a conversation. The templates Meta approved (the local copy erplora.com keeps in step) are
// offered (the ones the Hub can fill) with their language, category and text; the chosen one asks for its variables and previews
// the text as it will go out. A photo, video or document header goes with a file: the template's own (made here), which
// may be changed, or the one chosen now (made in WhatsApp Manager), kept at once in the business's files
// (`whatsapp_inbox.template_sample.upload`, checked here first by type and size), shown with its thumbnail (`HeaderFilePreview`). «Send» goes through erplora.com (`whatsapp_inbox.message.send`) with a key
// of its own, so pressing it again never sends twice, and another template or other values chosen since go with
// another key; the dialog closes only when it was sent, and a refusal (marketing without consent, erplora.com down)
// stays on top of it.
import { FilePicker, FormModal, missingOf } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { IonButton, IonInput, IonItem, IonLabel, IonRadio, IonRadioGroup, IonSpinner } from '@ionic/vue';
import { computed, ref, useTemplateRef, watch } from 'vue';

import { keyFor, type MessageKey, startAnother } from '../../../../base/frontend/lib/message-key';
import { useUnsavedFormOnOpen } from '../../../../base/frontend/lib/unsaved-changes';

import { renderTemplate } from '../../../../base/frontend/lib/template-blanks';
import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { acceptsSample, fileToBase64, formatSize, SAMPLE_RULES } from '../lib/files';
import type { TemplateOut, TemplateSampleOut } from '../../../../frontend/generated/operation-types/whatsapp_inbox';
import HeaderFilePreview from './HeaderFilePreview.vue';

const props = defineProps<{ conversationId: string }>();
const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ sent: [] }>();

const t = useT();
// What the inbox can send now: approved, not being deleted; a file header with the file chosen (WHATSAPP_INBOX-F33).
const { data: templates } = useLive('whatsapp_inbox.template.list', () => ({ fillable: true, limit: 100 }));
const { run, error, pending } = useCommand('whatsapp_inbox.message.send');
const sampleUpload = useCommand('whatsapp_inbox.template_sample.upload');
const uploading = computed(() => sampleUpload.pending.value);
const locale = useLocale();
const FILE_HEADERS: readonly string[] = ['IMAGE', 'VIDEO', 'DOCUMENT'];
const MB = 1024 * 1024;
const sample = ref<TemplateSampleOut | null>(null);
const fileError = ref('');
const picker = useTemplateRef<{ open: () => void }>('picker');

const chosenId = ref('');
const values = ref<string[]>([]);
/** The key of the template being sent: the same one sent again after a silence is never sent twice. */
const key: MessageKey = { key: crypto.randomUUID() };

const chosen = computed<TemplateOut | undefined>(() => templates.value?.rows.find((row) => row.id === chosenId.value));
const fileKind = computed<TemplateSampleOut['header_format'] | null>(() =>
  chosen.value && FILE_HEADERS.includes(chosen.value.header_format) ? (chosen.value.header_format as TemplateSampleOut['header_format']) : null,
);
const missing = computed(() =>
  missingOf(
    {
      template: chosen.value,
      header_sample: fileKind.value === null || sample.value,
      ...Object.fromEntries(values.value.map((value, index) => [`variables.${index}`, value])),
    },
    { template: t('whatsapp_inbox.templates.pickOne'), header_sample: t('whatsapp_inbox.templates.fileMissing') },
  ),
);
const preview = computed(() => (chosen.value ? renderTemplate(chosen.value.body, values.value.map((v) => v.trim())) : ''));

function reset(): void {
  chosenId.value = '';
  values.value = [];
  startAnother(key);
  error.value = null;
  sample.value = null;
  fileError.value = '';
}

function choose(id: unknown): void {
  chosenId.value = String(id ?? '');
  values.value = Array.from({ length: chosen.value?.variables ?? 0 }, () => '');
  sample.value = chosen.value?.header_sample ?? null; // one made here comes with its own file
  fileError.value = '';
}

async function onPick([file]: File[]): Promise<void> {
  const kind = fileKind.value;
  if (!file || !kind) return;
  fileError.value = '';
  const verdict = acceptsSample(file, kind);
  if (verdict !== 'ok') {
    fileError.value =
      verdict === 'type'
        ? t(`whatsapp_inbox.templates.editor.fileWrongType.${kind}`)
        : t('whatsapp_inbox.templates.editor.fileTooHeavy', { mb: SAMPLE_RULES[kind].maxBytes / MB });
    return;
  }
  try {
    sample.value = await sampleUpload.run({ header_format: kind, name: file.name, content_base64: await fileToBase64(file) });
  } catch {
    const refused = sampleUpload.error.value;
    fileError.value = refused?.fields?.content_base64 ?? refused?.message ?? t('whatsapp_inbox.templates.editor.fileUploadFailed');
  }
}

function setValue(index: number, value: unknown): void {
  const next = [...values.value];
  next[index] = value == null ? '' : String(value);
  values.value = next;
}

async function send(): Promise<void> {
  const template = chosen.value;
  if (!template) return;
  const sending = {
    name: template.name,
    language: template.language,
    variables: values.value.map((v) => v.trim()),
    ...(fileKind.value && sample.value ? { header_sample: sample.value.id } : {}),
  };
  try {
    await run({ id: props.conversationId, template: sending, client_message_id: keyFor(key, sending) });
  } catch {
    return; // `error` holds it and the dialog paints it.
  }
  open.value = false;
  emit('sent');
}

// Each opening starts over, with a new key: emptied as it closed, Ionic would paint the empty fields while it leaves.
watch(open, (isOpen) => {
  if (isOpen) reset();
});

const canDismiss = useUnsavedFormOnOpen(
  'whatsapp-inbox-template-form',
  () => ({ template: chosenId.value, values: values.value, sample: sample.value?.id ?? null }),
  open,
);
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="whatsapp-inbox-template-form"
    :title="t('whatsapp_inbox.templates.sendTitle')"
    :submit-label="t('whatsapp_inbox.templates.send')"
    :pending="pending"
    :error="error"
    :missing="missing"
    :submit-disabled="uploading"
    @submit="send"
  >
    <template #default="{ fieldErrors }">
      <div class="wa-template">
        <p
          v-if="templates && !templates.rows.length"
          class="wa-template__none"
          data-testid="whatsapp-inbox-template-none"
        >
          {{ $t('whatsapp_inbox.templates.none') }}
        </p>
        <ion-radio-group
          v-else
          :value="chosenId"
          :aria-label="$t('whatsapp_inbox.templates.pick')"
          data-testid="whatsapp-inbox-template-pick"
          @ion-change="choose($event.detail.value)"
        >
          <ion-item
            v-for="row in templates?.rows ?? []"
            :key="row.id"
            lines="full"
          >
            <ion-radio
              :value="row.id"
              justify="start"
              label-placement="end"
            >
              <ion-label class="ion-text-wrap">
                <div :data-testid="`whatsapp-inbox-template-option-${row.id}`">
                  <strong>{{ row.name }}</strong>
                  <span class="wa-template__meta"> · {{ row.language }} · {{ $t(`whatsapp_inbox.templates.categories.${row.category}`) }}</span>
                  <p>{{ row.body }}</p>
                </div>
              </ion-label>
            </ion-radio>
          </ion-item>
        </ion-radio-group>
        <template v-if="chosen">
          <div
            v-if="fileKind"
            class="wa-template__file"
            data-testid="whatsapp-inbox-template-file"
          >
            <div class="wa-template__file-row">
              <HeaderFilePreview
                v-if="sample"
                :sample="sample"
                testid="whatsapp-inbox-template-file-preview"
              >
                <p data-testid="whatsapp-inbox-template-file-name">
                  {{ t(`whatsapp_inbox.templates.editor.headerFormats.${fileKind}`) }}:
                  <strong>{{ sample.name }}</strong> · <span class="wa-template__size">{{ formatSize(sample.size, locale) }}</span>
                </p>
              </HeaderFilePreview>
              <p
                v-else
                class="wa-template__meta"
                data-testid="whatsapp-inbox-template-file-empty"
              >
                {{ $t('whatsapp_inbox.templates.editor.noFile') }}
              </p>
              <ion-button
                fill="outline"
                size="small"
                :disabled="uploading"
                data-testid="whatsapp-inbox-template-file-choose"
                @click="picker?.open()"
              >
                <ion-spinner
                  v-if="uploading"
                  slot="start"
                  name="crescent"
                />
                {{ uploading ? $t('whatsapp_inbox.templates.editor.uploading') : sample ? $t('whatsapp_inbox.templates.editor.changeFile') : $t('whatsapp_inbox.templates.editor.chooseFile') }}
              </ion-button>
            </div>
            <p
              class="wa-template__meta"
              data-testid="whatsapp-inbox-template-file-rules"
            >
              {{ t(`whatsapp_inbox.templates.editor.fileRules.${fileKind}`) }}
              {{ $t('whatsapp_inbox.templates.sendFile') }}
            </p>
            <p
              v-if="fileError"
              class="wa-template__error"
              role="alert"
              data-testid="whatsapp-inbox-template-file-error"
            >
              {{ fileError }}
            </p>
            <FilePicker
              ref="picker"
              :title="sample ? $t('whatsapp_inbox.templates.editor.changeFile') : $t('whatsapp_inbox.templates.editor.chooseFile')"
              :accept="SAMPLE_RULES[fileKind].accept"
              testid="whatsapp-inbox-template-file-input"
              @files="onPick"
            />
          </div>
          <ion-input
            v-for="(value, index) in values"
            :key="`${chosen.id}-${index}`"
            :data-testid="`whatsapp-inbox-template-variable-${index + 1}`"
            :value="value"
            :name="`variables.${index}`"
            :error-text="fieldErrors[`variables.${index}`]"
            :class="{ 'ion-invalid': !!fieldErrors[`variables.${index}`], 'ion-touched': !!fieldErrors[`variables.${index}`] }"
            :label="t('whatsapp_inbox.templates.variable', { n: index + 1 })"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="1024"
            @ion-input="setValue(index, $event.detail.value)"
          />
          <section
            class="wa-template__preview"
            data-testid="whatsapp-inbox-template-preview"
          >
            <span class="wa-template__preview-label">{{ $t('whatsapp_inbox.templates.preview') }}</span>
            <p>{{ preview }}</p>
          </section>
        </template>
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
/* «6.2 KB» never splits across two lines. */
.wa-template__size {
  white-space: nowrap;
}
.wa-template {
  display: grid;
  gap: 12px;
}
.wa-template__none {
  margin: 0;
  color: var(--ion-color-medium-shade);
}
.wa-template__meta {
  font-size: 0.8rem;
  color: var(--ion-color-medium-shade);
}
.wa-template__file {
  display: grid;
  gap: 6px;
}
.wa-template__file-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wa-template__error {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ion-color-danger);
}
/* As the business's own messages in the conversation. */
.wa-template__preview {
  border-radius: 12px;
  padding: 0.5rem 0.75rem;
  background: rgba(var(--ion-color-primary-rgb, 0, 145, 206), 0.1);
}
/* In the text's own colour: on the wash no grey reads in every palette. */
.wa-template__preview-label {
  font-size: 0.8rem;
  font-weight: 600;
}
.wa-template__preview p {
  margin: 0.2rem 0 0;
  white-space: pre-wrap;
}
</style>
