<script setup lang="ts">
// The page of a saved automation (`/flow/automations/:id`, `?tab=`): follows it live
// (`flow.flow.detail`) and opens the editor on the tab of the link, with «Copy link» in the bar. One that
// does not exist (or was deleted) says so.
import { CopyLinkButton, InlineFeedback } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';

import FlowEditor from '../components/FlowEditor.vue';
import LoadingNote from '../components/LoadingNote.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import { provideBusinessClock } from '../composables/usePhrasing';
import { useT } from '../composables/useT';
import { type FlowDocument, fromFlow } from '../lib/document';
import { takeSaved } from '../lib/justSaved';

provideBusinessClock();
const route = useRoute();
const t = useT();
// The route's `:id` (the last segment of the address, as the tests' catch-all route gives it too).
const id = String(route.params.id ?? route.path.split('/').filter(Boolean).at(-1) ?? '');
const tab = typeof route.query.tab === 'string' ? route.query.tab : 'steps';
const justSaved = takeSaved(id);

const detail = useLive('flow.flow.detail', { id });
const flow = computed(() => detail.data.value ?? null);
const initial = shallowRef<FlowDocument | null>(null);
watch(
  flow,
  (now) => {
    if (now && !initial.value) initial.value = fromFlow(now);
  },
  { immediate: true },
);

const missing = computed(() => detail.error.value?.code === 'not_found');
const blocked = computed(() => blockingError(detail.error.value));
const title = computed(() => (flow.value ? flow.value.name || t('flow.unnamed') : t('flow.title')));
</script>

<template>
  <AppPage
    :title="title"
  >
    <template
      v-if="flow"
      #actions
    >
      <CopyLinkButton data-testid="flow-editor-copy-link" />
    </template>
    <PageNotices
      testid="flow-editor-page"
      :status="detail.status.value"
      :error="detail.error.value"
    />
    <InlineFeedback
      v-if="missing"
      tone="warning"
      data-testid="flow-editor-missing"
    >
      {{ $t('flow.editor.notFound') }}
    </InlineFeedback>
    <LoadingNote
      v-else-if="!initial && !blocked"
      data-testid="flow-editor-loading"
    />
    <FlowEditor
      v-else-if="initial && !blocked"
      :flow="flow"
      :initial="initial"
      :draft="null"
      :tab="tab"
      :saved-now="justSaved !== null"
      :written="justSaved?.written"
      :failed="justSaved?.failed"
    />
  </AppPage>
</template>
