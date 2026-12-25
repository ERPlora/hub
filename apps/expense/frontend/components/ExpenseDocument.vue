<script setup lang="ts">
import { InlineFeedback } from '@erplora/ui/components';
import { fetchFile } from '@erplora/ui/sdk';
import { HubIcon, vNativeAria } from '@erplora/ui/shell';
import { IonButton, IonSpinner } from '@ionic/vue';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';

import { renderPdf } from '../../../../base/frontend/lib/pdf';
import type { ExpenseDetail } from '../operations/expense';

const props = defineProps<{ expense: ExpenseDetail }>();
const emit = defineEmits<{ download: [] }>();
const collapsed = shallowRef(false);
const zoom = shallowRef(100);
const state = shallowRef<'loading' | 'ready' | 'error'>('ready');
const pages = shallowRef<HTMLCanvasElement[]>([]);
const pdfHost = useTemplateRef<HTMLElement>('pdfHost');
let generation = 0;

const kind = computed(() => {
  if (props.expense.document.content_type === 'application/pdf') return 'pdf';
  return props.expense.document.content_type.startsWith('image/') ? 'image' : '';
});
const inlineUrl = computed(() => {
  const query = new URLSearchParams({ id: props.expense.id, inline: 'true' });
  return `/api/expense/expenses/file?${query}`;
});
const imageStyle = computed(() => ({ width: `${zoom.value}%` }));

async function loadPdf(): Promise<void> {
  const mine = ++generation;
  state.value = 'loading';
  pages.value = [];
  try {
    const { blob } = await fetchFile(inlineUrl.value, props.expense.document.content_type);
    const rendered = await renderPdf(new Uint8Array(await blob.arrayBuffer()));
    if (mine !== generation) return;
    pages.value = rendered.pages;
    state.value = 'ready';
  } catch {
    if (mine === generation) state.value = 'error';
  }
}

watch(() => props.expense.id, () => {
  collapsed.value = false;
  zoom.value = 100;
  if (kind.value === 'pdf') void loadPdf();
}, { immediate: true });

watch([pages, pdfHost], async () => {
  await nextTick();
  if (pdfHost.value) pdfHost.value.replaceChildren(...pages.value);
});

function zoomBy(step: number): void {
  zoom.value = Math.min(300, Math.max(25, zoom.value + step));
}
</script>

<template>
  <section
    class="expense-document"
    :aria-label="$t('expense.document.label')"
  >
    <header class="expense-document__toolbar">
      <ion-button
        v-native-aria="{ 'aria-expanded': String(!collapsed) }"
        class="expense-document__toggle"
        fill="clear"
        data-testid="expense-document-toggle"
        :aria-label="$t('expense.document.toggle')"
        :title="$t('expense.document.toggle')"
        aria-controls="expense-document-stage"
        @click="collapsed = !collapsed"
      >
        <HubIcon
          slot="icon-only"
          :name="collapsed ? 'ion:chevron-down-outline' : 'ion:chevron-up-outline'"
        />
      </ion-button>
      <span
        class="expense-document__name"
      >{{ expense.document.name }}</span>
      <ion-button
        fill="clear"
        data-testid="expense-document-zoom-out"
        :aria-label="$t('expense.document.zoomOut')"
        :title="$t('expense.document.zoomOut')"
        :disabled="zoom <= 25"
        @click="zoomBy(-25)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:remove-outline"
        />
      </ion-button>
      <ion-button
        fill="clear"
        data-testid="expense-document-zoom-in"
        :aria-label="$t('expense.document.zoomIn')"
        :title="$t('expense.document.zoomIn')"
        :disabled="zoom >= 300"
        @click="zoomBy(25)"
      >
        <HubIcon
          slot="icon-only"
          name="ion:add-outline"
        />
      </ion-button>
      <ion-button
        fill="clear"
        data-testid="expense-document-download"
        :aria-label="$t('expense.document.download')"
        :title="$t('expense.document.download')"
        @click="emit('download')"
      >
        <HubIcon
          slot="icon-only"
          name="ion:download-outline"
        />
      </ion-button>
    </header>
    <div
      v-if="!collapsed"
      id="expense-document-stage"
      class="expense-document__stage"
      data-testid="expense-document-stage"
    >
      <ion-spinner
        v-if="state === 'loading'"
        :aria-label="$t('expense.document.loading')"
      />
      <InlineFeedback
        v-else-if="state === 'error' || !kind"
        tone="danger"
        :heading="$t('expense.document.error')"
      >
        {{ $t('expense.document.errorBody') }}
      </InlineFeedback>
      <img
        v-else-if="kind === 'image'"
        class="expense-document__image"
        data-testid="expense-document-image"
        :src="inlineUrl"
        :alt="expense.document.name"
        :style="imageStyle"
        @error="state = 'error'"
      >
      <div
        v-else
        ref="pdfHost"
        class="expense-document__pdf"
        data-testid="expense-document-pdf"
        :style="imageStyle"
      />
    </div>
  </section>
</template>

<style scoped>
.expense-document {
  min-width: 0;
  min-height: 0;
  background: var(--ep-surface-muted);
}
.expense-document__toolbar {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 52px;
  padding: 4px 8px;
  border-bottom: 1px solid var(--ep-border);
  background: var(--ion-card-background);
}
.expense-document__toolbar ion-button {
  min-width: 44px;
  min-height: 44px;
}
.expense-document__name {
  flex: 1;
  min-width: 0;
  font-size: 0.75rem;
  font-weight: 650;
  overflow-wrap: anywhere;
}
/* At the top, or a flex row stretches the photo to its height. Centred only while it fits: zoomed past the box, a
   centred document overflows on the left too, where no scroll reaches. */
.expense-document__stage {
  display: flex;
  align-items: flex-start;
  justify-content: safe center;
  min-height: 240px;
  padding: 16px;
  overflow: auto;
}
.expense-document__image,
.expense-document__pdf {
  max-width: none;
  height: auto;
}
.expense-document__pdf {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.expense-document__pdf :deep(canvas) {
  width: 100%;
  height: auto;
  background: white;
}
/* Decided by the review's box, as its layout is: above the form (a phone, or a tablet beside the assistant) the
   document folds; beside it, it fills its column. */
@container (width > 700px) {
  .expense-document {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .expense-document__toggle {
    display: none;
  }
  .expense-document__stage {
    flex: 1;
  }
}
@container (max-width: 700px) {
  .expense-document__stage {
    max-height: 310px;
  }
}
</style>
