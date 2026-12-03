<script setup lang="ts">
// The A4 the server prints for an invoice or a quote, shown as it is: framed from its own route, isolated (it runs
// nothing; of the same origin, so the screen measures it and prints it), at its own width and as tall as its page, and
// shrunk to the width of a narrower screen. Until it arrives, and while the page has no route to give it yet (`src`
// null), the shape of a sheet; a new route frames it again. What arrives instead of the page (a refusal, a failure) is
// said, with the server's words when it has them, and loads again on «Retry».
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';

import { printFrame } from '../../../../base/frontend/lib/print';
import { useT } from '../composables/useT';
import './quote-sheet.css';
import './sheet-pieces.css';

const props = defineProps<{ src: string | null; title: string; testid: string }>();
const emit = defineEmits<{ ready: [] }>();

/** An A4 sheet's width on screen, in CSS pixels (210 mm). */
const A4_WIDTH = (210 / 25.4) * 96;
const SKELETON = [40, 30, 90, 70, 100, 100, 100, 60];

const t = useT();
const stage = useTemplateRef<HTMLElement>('stage');
const frame = useTemplateRef<HTMLIFrameElement>('frame');
const state = shallowRef<'loading' | 'ready' | 'failed'>('loading');
const refusal = shallowRef('');
const height = shallowRef(0);
const scale = shallowRef(1);
const loads = shallowRef(0);

function arrived(): void {
  const doc = frame.value?.contentDocument;
  if (doc?.querySelector('.sheet')) {
    height.value = doc.documentElement.scrollHeight;
    state.value = 'ready';
    emit('ready');
    return;
  }
  refusal.value = refusalOf(doc);
  state.value = 'failed';
}

/** The message of the error envelope the route answered instead of the page; none when it is not one. */
function refusalOf(doc: Document | null | undefined): string {
  const raw = doc?.querySelector('pre')?.textContent ?? doc?.body?.textContent ?? '';
  try {
    const message = (JSON.parse(raw) as { error?: { message?: unknown } }).error?.message;
    return typeof message === 'string' ? message : '';
  } catch {
    return '';
  }
}

function reload(): void {
  refusal.value = '';
  state.value = 'loading';
  // Measured from nothing: a page's height is never less than its frame's.
  height.value = 0;
  loads.value += 1;
}

watch(() => props.src, reload);

let observer: ResizeObserver | null = null;
onMounted(() => {
  if (!stage.value || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width > 0) scale.value = Math.min(1, entry.contentRect.width / A4_WIDTH);
  });
  observer.observe(stage.value);
});
onBeforeUnmount(() => observer?.disconnect());

/** Prints the page the frame holds, as the server sent it. */
async function print(): Promise<void> {
  if (frame.value) await printFrame(frame.value);
}

defineExpose({ print });
</script>

<template>
  <div class="document-frame">
    <InlineFeedback
      v-if="state === 'failed'"
      tone="danger"
      role="alert"
      :heading="t('invoice.page.loadError')"
      :data-testid="`${props.testid}-error`"
    >
      {{ refusal }}
      <template #actions>
        <ion-button
          fill="outline"
          :data-testid="`${props.testid}-retry`"
          @click="reload"
        >
          {{ t('invoice.live.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <article
      v-if="state === 'loading'"
      class="sheet-paper sheet-paper--loading"
      :data-testid="`${props.testid}-loading`"
    >
      <ion-skeleton-text
        v-for="(width, index) in SKELETON"
        :key="index"
        animated
        :style="{ width: `${width}%` }"
      />
    </article>
    <div
      ref="stage"
      class="document-frame__stage"
      :class="{ 'document-frame__stage--waiting': state !== 'ready' }"
      :style="{ height: `${height * scale}px` }"
      :data-testid="props.testid"
    >
      <iframe
        v-if="props.src"
        ref="frame"
        :key="loads"
        class="document-frame__paper"
        :src="props.src"
        :title="props.title"
        sandbox="allow-same-origin allow-modals"
        :style="{ height: `${height}px`, transform: `scale(${scale})` }"
        :data-testid="`${props.testid}-frame`"
        @load="arrived"
      />
    </div>
  </div>
</template>
