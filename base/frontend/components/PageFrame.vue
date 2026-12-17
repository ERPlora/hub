<script setup lang="ts">
// A page the server makes, shown as it is (an invoice's A4, the tables' QR cards): framed from its own route, isolated
// (it runs nothing; of the same origin, so the screen measures it and prints it), at an A4's width and as tall as its
// page, and shrunk to the width of a narrower screen. Until it arrives, and while the screen has no route to give it yet
// (`src` null), the shape of a sheet; a new route frames it again. What arrives instead of the page (a refusal, a
// failure: anything without the element only the page carries, `marker`) is said, with the server's words when it has
// them, and loads again on «Retry».
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { printFrame } from '../lib/print';

const props = defineProps<{
  src: string | null;
  title: string;
  testid: string;
  /** A selector only the expected page matches (`.sheet`): what tells it from a refusal. */
  marker: string;
}>();
const emit = defineEmits<{ ready: [] }>();

/** An A4 sheet's width on screen, in CSS pixels (210 mm). */
const A4_WIDTH = (210 / 25.4) * 96;
const SKELETON = [40, 30, 90, 70, 100, 100, 100, 60];

const { t } = useBaseI18n();
const stage = useTemplateRef<HTMLElement>('stage');
const frame = useTemplateRef<HTMLIFrameElement>('frame');
const state = shallowRef<'loading' | 'ready' | 'failed'>('loading');
const refusal = shallowRef('');
const height = shallowRef(0);
const scale = shallowRef(1);
const loads = shallowRef(0);

function arrived(): void {
  const doc = frame.value?.contentDocument;
  if (doc?.querySelector(props.marker)) {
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
  <div class="page-frame">
    <InlineFeedback
      v-if="state === 'failed'"
      tone="danger"
      role="alert"
      :heading="t('base.pageFrame.loadError')"
      :data-testid="`${props.testid}-error`"
    >
      {{ refusal }}
      <template #actions>
        <ion-button
          fill="outline"
          :data-testid="`${props.testid}-retry`"
          @click="reload"
        >
          {{ t('base.pageFrame.retry') }}
        </ion-button>
      </template>
    </InlineFeedback>
    <article
      v-if="state === 'loading'"
      class="page-frame__loading"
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
      class="page-frame__stage"
      :class="{ 'page-frame__stage--waiting': state !== 'ready' }"
      :style="{ height: `${height * scale}px` }"
      :data-testid="props.testid"
    >
      <iframe
        v-if="props.src"
        ref="frame"
        :key="loads"
        class="page-frame__paper"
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

<style scoped>
/* The page at its own width (210 mm) and as tall as it is: the screen scrolls it, never the frame. On a narrower screen
   the frame shrinks to the width (its `transform`) and its stage keeps the shrunk height. The page inside is the
   paper, white whatever the theme, as in the PDF. */
.page-frame {
  display: grid;
  gap: 10px;
  /* The sheet and its two side rules. */
  width: min(calc(210mm + 2px), 100%);
}
.page-frame__loading {
  display: grid;
  align-content: start;
  gap: 14px;
  box-sizing: border-box;
  aspect-ratio: 210 / 297;
  max-height: 70vh;
  padding: 48px 56px;
  border: 1px solid var(--ion-border-color);
  border-radius: 4px;
  background: var(--ion-card-background);
  box-shadow: var(--ep-shadow-md);
}
.page-frame__stage {
  overflow: hidden;
  border: 1px solid var(--ion-border-color);
  border-radius: 4px;
  box-shadow: var(--ep-shadow-md);
}
.page-frame__stage--waiting {
  visibility: hidden;
  border: 0;
  box-shadow: none;
}
.page-frame__paper {
  display: block;
  width: 210mm;
  border: 0;
  transform-origin: top left;
}
@media (max-width: 767px) {
  /* On a phone the paper runs from edge to edge of its card, edged above and below only. */
  .page-frame__loading {
    padding: 24px 16px;
  }
  .page-frame__loading,
  .page-frame__stage {
    border-inline: 0;
    border-radius: 0;
    box-shadow: none;
  }
}
</style>
