<script setup lang="ts">
// The details of a WiFi printer the app could not reach by itself (PRINTING-F27): the network it gives out, that
// network's key and its address, typed or read by the assistant from a photo of its configuration sheet (lib/sheet.ts)
// for the person to check before «Set up». Nothing of them is kept: they live in the window that holds them. A brand
// whose password the window asks apart leaves that field out, and one whose sheet the reading does not know, the photo.
import { FilePicker, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonInput, IonInputPasswordToggle, IonNote, IonSpinner } from '@ionic/vue';
import { computed, onMounted, shallowRef, useTemplateRef, type WritableComputedRef } from 'vue';

import { readAsBase64 } from '../../../../base/frontend/lib/upload';
import type { AssistantUsageOut } from '../../../../frontend/generated/operation-types/base';
import { useT, useTe } from '../composables/useT';
import { brandKey, type PrinterDetails } from '../lib/setup';
import { photoOffered, type SheetRead, sheetRead } from '../lib/sheet';
import PrinterButtonSteps from './PrinterButtonSteps.vue';

const props = withDefaults(defineProps<{ disabled: boolean; brand: string; withPassword?: boolean; photo?: boolean }>(), {
  withPassword: true,
  photo: true,
});
const details = defineModel<PrinterDetails>('details', { required: true });

type Said = Exclude<SheetRead, { kind: 'filled' }>['kind'];

const HEADINGS: Record<Exclude<Said, 'client'>, string> = {
  nothing: 'printing.setUp.wifi.noDetails',
  quota: 'printing.setUp.wifi.quota',
  unavailable: 'printing.setUp.wifi.unavailable',
};

const t = useT();
const te = useTe();
const client = useLiveClient();
const reading = useCommand('printing.printer.read_sheet');
const usage = shallowRef<AssistantUsageOut | null | 'failed'>(null);
const said = shallowRef<Said | null>(null);
const camera = useTemplateRef<{ open: () => void }>('camera');
const picker = useTemplateRef<{ open: () => void }>('picker');

const offered = computed(() => props.photo && photoOffered(usage.value));
const hint = computed(() => t(brandKey('printing.setUp.wifi.detailsHint', props.brand, te)));
const busy = computed(() => reading.pending.value);

function detail(field: keyof PrinterDetails): WritableComputedRef<string> {
  return computed({
    get: () => details.value[field],
    set: (value) => (details.value = { ...details.value, [field]: value ?? '' }),
  });
}
const ssid = detail('ssid');
const key = detail('password');
const address = detail('address');

async function readPhoto([file]: File[]): Promise<void> {
  said.value = null;
  let read: SheetRead = { kind: 'unavailable' };
  try {
    read = sheetRead(await reading.run({ content_base64: await readAsBase64(file) }), details.value);
  } catch {
    // A reading that does not come back is said as an assistant that did not answer.
  }
  if (read.kind === 'filled') details.value = read.details;
  else said.value = read.kind;
}

onMounted(() => {
  if (!props.photo) return;
  client.api.call('base.assistant.usage', {}).then(
    (answer) => (usage.value = answer),
    () => (usage.value = 'failed'),
  );
});
</script>

<template>
  <ion-input
    v-model="ssid"
    data-testid="printing-setup-printer-ssid"
    name="printer_ssid"
    :label="t('printing.setUp.wifi.printerNetwork')"
    label-placement="stacked"
    fill="outline"
    mode="md"
    autocapitalize="off"
    :spellcheck="false"
    :disabled="disabled"
  />
  <ion-input
    v-if="withPassword"
    v-model="key"
    data-testid="printing-setup-printer-password"
    name="printer_password"
    type="password"
    autocomplete="off"
    :label="t('printing.setUp.wifi.printerPassword')"
    label-placement="stacked"
    fill="outline"
    mode="md"
    :disabled="disabled"
  >
    <ion-input-password-toggle
      slot="end"
      :show-label="t('printing.setUp.wifi.showPassword')"
      :hide-label="t('printing.setUp.wifi.hidePassword')"
    />
  </ion-input>
  <ion-input
    v-model="address"
    data-testid="printing-setup-printer-address"
    name="printer_address"
    :label="t('printing.setUp.wifi.printerAddress')"
    label-placement="stacked"
    fill="outline"
    mode="md"
    autocapitalize="off"
    :spellcheck="false"
    :disabled="disabled"
  />
  <ion-note
    class="printing-details__hint"
    data-testid="printing-setup-details-hint"
  >
    {{ hint }}
  </ion-note>
  <div
    v-if="offered"
    class="printing-details__photo"
  >
    <ion-button
      fill="clear"
      data-testid="printing-setup-photo"
      :aria-label="t('printing.setUp.wifi.photo')"
      :title="t('printing.setUp.wifi.photo')"
      :disabled="disabled || busy"
      @click="camera?.open()"
    >
      <ion-spinner
        v-if="busy"
        slot="icon-only"
        name="crescent"
        aria-hidden="true"
      />
      <HubIcon
        v-else
        slot="icon-only"
        name="lucide:camera"
      />
    </ion-button>
    <ion-button
      fill="clear"
      data-testid="printing-setup-photo-pick"
      :aria-label="t('printing.setUp.wifi.pickPhoto')"
      :title="t('printing.setUp.wifi.pickPhoto')"
      :disabled="disabled || busy"
      @click="picker?.open()"
    >
      <HubIcon
        slot="icon-only"
        name="ion:image-outline"
      />
    </ion-button>
    <FilePicker
      ref="camera"
      :title="t('printing.setUp.wifi.photo')"
      accept="image/*"
      capture="environment"
      testid="printing-setup-photo-camera-input"
      @files="readPhoto"
    />
    <FilePicker
      ref="picker"
      :title="t('printing.setUp.wifi.pickPhoto')"
      accept="image/*"
      testid="printing-setup-photo-input"
      @files="readPhoto"
    />
  </div>
  <InlineFeedback
    v-if="said"
    tone="warning"
    answers
    icon="warning-outline"
    :heading="said === 'client' ? undefined : t(HEADINGS[said])"
    :data-testid="`printing-setup-photo-${said}-notice`"
  >
    <template v-if="said === 'client'">
      {{ t('printing.setUp.wifi.clientMode') }}
      <PrinterButtonSteps />
    </template>
    <template v-else>
      {{ t('printing.setUp.wifi.byHand') }}
    </template>
  </InlineFeedback>
</template>

<style scoped>
.printing-details__hint {
  display: block;
  font-size: 0.875rem;
}
.printing-details__photo {
  display: flex;
  align-items: center;
  gap: 4px;
}
.printing-details__photo ion-button {
  min-height: 44px;
}
</style>
