<script setup lang="ts">
// PreviewFrame — the draft as visitors will see it: `GET /api/website/site/preview` (`website.site.preview`, the
// same render as the public page, framed only by the hub itself), reloaded whenever the page bumps `reloadKey` (after
// each save) or on demand, in a computer's window shrunk to fit the box, or at a phone's width (390 px). Until the
// page arrives it shows a spinner; a load that is not the page (an error answer: the session ended, the permission
// went) says so instead of a blank.
import { HubIcon } from '@erplora/ui/shell';
import { IonButton, IonLabel, IonSegment, IonSegmentButton, IonSpinner } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';

import { useT } from '../composables/useT';

const props = defineProps<{
  /** Bumped by the page after each save: the frame reloads. */
  reloadKey: number;
}>();

const t = useT();
const width = ref<'desktop' | 'mobile'>('desktop');
const manual = ref(0);
const loading = ref(true);
const failed = ref(false);

/** A computer's window, in CSS pixels: a laptop's. The page lays itself out for it, never for the narrower box. */
const COMPUTER_WIDTH = 1280;
const stage = useTemplateRef<HTMLElement>('stage');
const box = shallowRef({ width: 0, height: 0 });

/** On «Computer», the window (the box's own when it is wider) shrunk to the box's width and as tall as it. */
const fitted = computed(() => {
  const { width: across, height: down } = box.value;
  if (width.value !== 'desktop' || !across) return undefined;
  const scale = Math.min(1, across / COMPUTER_WIDTH);
  return { width: `${Math.max(across, COMPUTER_WIDTH)}px`, height: `${down / scale}px`, transform: `scale(${scale})` };
});

let observer: ResizeObserver | null = null;
onMounted(() => {
  if (!stage.value || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([entry]) => {
    box.value = { width: entry.contentRect.width, height: entry.contentRect.height };
  });
  observer.observe(stage.value);
});
onBeforeUnmount(() => observer?.disconnect());

const src = computed(() => `/api/website/site/preview?v=${props.reloadKey}${manual.value ? `.${manual.value}` : ''}`);

watch(src, () => {
  loading.value = true;
  failed.value = false;
});

function loaded(event: Event): void {
  const doc = (event.target as HTMLIFrameElement).contentDocument;
  loading.value = false;
  // Same origin: the frame's document is readable. The page's body names its template; an error answer has none.
  failed.value = !doc?.body?.hasAttribute('data-ep-template');
}

function reload(): void {
  manual.value += 1;
}
</script>

<template>
  <div class="wp">
    <div class="wp-bar">
      <ion-segment
        data-testid="website-preview-width"
        :value="width"
        :aria-label="t('website.preview.width')"
        @ion-change="width = $event.detail.value === 'mobile' ? 'mobile' : 'desktop'"
      >
        <ion-segment-button value="desktop">
          <HubIcon name="ion:desktop-outline" />
          <ion-label>{{ t('website.preview.desktop') }}</ion-label>
        </ion-segment-button>
        <ion-segment-button value="mobile">
          <HubIcon name="ion:phone-portrait-outline" />
          <ion-label>{{ t('website.preview.mobile') }}</ion-label>
        </ion-segment-button>
      </ion-segment>
      <ion-button
        fill="clear"
        data-testid="website-preview-reload"
        :aria-label="t('website.preview.reload')"
        :title="t('website.preview.reload')"
        @click="reload"
      >
        <HubIcon
          slot="icon-only"
          name="ion:refresh-outline"
        />
      </ion-button>
    </div>
    <div
      ref="stage"
      class="wp-stage"
      :class="`wp-stage--${width}`"
    >
      <iframe
        :key="src"
        class="wp-frame"
        :style="fitted"
        :src="src"
        :title="t('website.preview.frame')"
        data-testid="website-preview-frame"
        @load="loaded"
      />
      <div
        v-if="loading"
        class="wp-overlay"
        data-testid="website-preview-loading"
      >
        <ion-spinner name="crescent" />
      </div>
      <div
        v-else-if="failed"
        class="wp-overlay wp-overlay--error"
        role="alert"
        data-testid="website-preview-error"
      >
        <HubIcon name="ion:warning-outline" />
        <p>{{ t('website.loadError') }}</p>
        <ion-button
          size="small"
          @click="reload"
        >
          {{ t('website.preview.reload') }}
        </ion-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wp {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  min-height: 480px;
}
.wp-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wp-bar ion-segment {
  max-width: 320px;
}
.wp-stage {
  position: relative;
  flex: 1;
  display: flex;
  justify-content: center;
  border-radius: 12px;
  min-height: 480px;
  background: var(--ion-color-step-50, #f2f2f2);
  overflow: hidden;
}
.wp-frame {
  width: 100%;
  height: 100%;
  min-height: 480px;
  border: 0;
  background: #fff;
}
/* Out of the box's flow: the computer's window it is shrunk from never sizes the box. */
.wp-stage--desktop .wp-frame {
  position: absolute;
  inset: 0 auto auto 0;
  transform-origin: 0 0;
}
.wp-stage--mobile .wp-frame {
  width: 390px;
  max-width: 100%;
  border-inline: 1px solid var(--ion-color-step-150, #d9d9d9);
}
.wp-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: color-mix(in srgb, var(--ion-background-color, #fff) 70%, transparent);
}
.wp-overlay--error {
  color: var(--ion-color-danger);
  background: var(--ion-background-color, #fff);
}
</style>
