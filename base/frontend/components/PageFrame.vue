<script setup lang="ts">
// A page the server makes, shown as it is (an invoice's A4, the tables' QR cards): framed from its own route, isolated
// (it runs nothing; of the same origin, so the screen measures it and prints it), at an A4's width and as tall as its
// page, and shrunk to the width of a narrower screen. Until it arrives, and while the screen has no route to give it yet
// (`src` null), the shape of a sheet; a new route frames it again. What arrives instead of the page (a refusal, a
// failure: anything without the element only the page carries, `marker`) is said, with the server's words when it has
// them, and loads again on «Retry». Fitted (`fit`), the frame takes the width of that element instead of an A4's, and
// stands centred: a lone card shows alone.
import { InlineFeedback } from '@erplora/ui/components';
import { IonButton, IonSkeletonText } from '@ionic/vue';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';

import { useBaseI18n } from '../lib/i18n';
import { printFrame } from '../lib/print';
import './page-frame.css';

const props = defineProps<{
  src: string | null;
  title: string;
  testid: string;
  /** A selector only the expected page matches (`.sheet`): what tells it from a refusal. */
  marker: string;
  /** As wide as that element of the page, not as an A4. */
  fit?: boolean;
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
/** The width of what the page holds, when fitted to it. */
const contentWidth = shallowRef(0);
const stageWidth = shallowRef(0);
const loads = shallowRef(0);
const paperWidth = computed(() => contentWidth.value || A4_WIDTH);
const scale = computed(() => (stageWidth.value > 0 ? Math.min(1, stageWidth.value / paperWidth.value) : 1));

function arrived(): void {
  const doc = frame.value?.contentDocument;
  const content = doc?.querySelector(props.marker);
  if (doc && content) {
    if (props.fit) contentWidth.value = Math.ceil(content.getBoundingClientRect().width);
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
  contentWidth.value = 0;
  loads.value += 1;
}

watch(() => props.src, reload);

let observer: ResizeObserver | null = null;
onMounted(() => {
  if (!stage.value || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(([entry]) => {
    if (entry.contentRect.width > 0) stageWidth.value = entry.contentRect.width;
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
  <div
    class="page-frame"
    :class="{ 'page-frame--fit': props.fit }"
    :style="contentWidth ? { '--page-frame-width': `${contentWidth + 2}px` } : undefined"
  >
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
        :style="{ height: `${height}px`, transform: `scale(${scale})`, ...(contentWidth ? { width: `${contentWidth}px` } : {}) }"
        :data-testid="`${props.testid}-frame`"
        @load="arrived"
      />
    </div>
  </div>
</template>
