<script setup lang="ts">
// What a QR window adds for a public address, in its `actions` slot: «Copy link», its icon alone, and the QR as the
// image file the screen's route serves, a PNG to print or an SVG to scale; the format is what tells those two apart, so
// it is their word.
import { fetchFile } from '@erplora/ui/sdk';
import { HubIcon, toastError, toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';

import { saveFile } from '../lib/download';
import { useBaseI18n } from '../lib/i18n';
import './qr-share-actions.css';

const FORMATS = { png: 'image/png', svg: 'image/svg+xml' } as const;
type Format = keyof typeof FORMATS;

const props = defineProps<{
  /** The address, copied as it is. */
  url: string;
  /** Where each format of its QR comes from, served as the image file it is. */
  qr: Record<Format, string>;
  /** Prefix of the test ids: `-copy`, `-png` and `-svg`. */
  testid: string;
}>();

const { t } = useBaseI18n();

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.url);
  } catch {
    toastError(t('base.qrCards.copyFailed'));
    return;
  }
  toastSuccess(t('base.qrCards.copied'));
}

async function download(format: Format): Promise<void> {
  try {
    const { blob, name } = await fetchFile(props.qr[format], FORMATS[format]);
    await saveFile(name || `qr.${format}`, blob, t);
  } catch {
    toastError(t('base.qrCards.imageFailed'));
  }
}
</script>

<template>
  <ion-button
    fill="outline"
    :aria-label="t('base.qrCards.copy')"
    :title="t('base.qrCards.copy')"
    :data-testid="`${props.testid}-copy`"
    @click="copy"
  >
    <HubIcon
      slot="icon-only"
      name="ion:copy-outline"
    />
  </ion-button>
  <ion-button
    v-for="(_, format) in FORMATS"
    :key="format"
    class="qr-share-actions__format"
    fill="outline"
    :aria-label="t(`base.qrCards.${format}`)"
    :title="t(`base.qrCards.${format}`)"
    :data-testid="`${props.testid}-${format}`"
    @click="download(format)"
  >
    {{ format.toUpperCase() }}
  </ion-button>
</template>
