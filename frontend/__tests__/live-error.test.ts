// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { failureByState, liveStatusCompared } from './live-error';

const found = (code: string, modules: Record<string, string> = {}): string[] =>
  failureByState('apps/x/frontend/pages/W.vue', code, (path) => modules[path]);

describe('failureByState', () => {
  it('finds a piece told it failed by comparing a state with error, in the template', () => {
    expect(found('<DataTable :error="status === \'error\' ? error?.message : undefined" />')).toEqual(['apps/x/frontend/pages/W.vue#status']);
    expect(found('<StatCard :error="list.status.value === \'error\'" />')).toEqual(['apps/x/frontend/pages/W.vue#list.status.value']);
    expect(found('<DataTable v-bind:error="\'error\' !== status ? undefined : t(\'x\')" />')).toEqual(['apps/x/frontend/pages/W.vue#status']);
  });

  it('finds one told through a name of the script, also through another name', () => {
    const script = "const tableError = computed(() => (status.value === 'error' ? error.value?.message : undefined));";
    expect(found(`${script}\n<DataTable :error="tableError" />`)).toEqual(['apps/x/frontend/pages/W.vue#status.value']);
    const failed = "const failed = computed(() => live.status.value === 'error' && !blocked.value);\nconst shown = computed(() => (failed.value ? t('x') : undefined));";
    expect(found(`${failed}\n<DataTable :error="shown" />`)).toEqual(['apps/x/frontend/pages/W.vue#live.status.value']);
  });

  it('finds one told through a composable of its app', () => {
    const page = "import { useListErrors } from '../composables/useListErrors';\nconst { tableError, filterErrors } = useListErrors(list);\n<DataTable :error=\"tableError\" />";
    const composable = "export function useListErrors(list) {\n  const tableError = computed(() => (list.status.value === 'error' ? list.error.value?.message : undefined));\n  return { tableError };\n}";
    expect(found(page, { 'apps/x/frontend/composables/useListErrors.ts': composable })).toEqual(['apps/x/frontend/pages/W.vue#list.status.value']);
  });

  it('leaves the rule itself: a composable whose error readFailed says, read down to readFailed', () => {
    const page = "import { useListFailure } from '../../../../base/frontend/lib/live-read';\nconst { tableError } = useListFailure(read, blockingError);\n<DataTable :error=\"tableError\" />";
    const piece =
      "export function readFailed(status, error, answered) {\n  return !!error && (status === 'error' || !answered);\n}\nexport function readFailure(status, error, answered) {\n  return readFailed(status, error, answered) ? error : null;\n}\nexport function useListFailure(read, blocking) {\n  const tableError = computed(() => readFailure(read.status.value, read.error.value, true)?.message);\n  return { tableError };\n}";
    expect(found(page, { 'base/frontend/lib/live-read.ts': piece })).toEqual([]);
  });

  it('finds a list that picks what it paints by comparing a state with error', () => {
    const list = '<div v-if="pending && !data" /><InlineFeedback v-else-if="status === \'error\'" /><EmptyState v-else-if="!rows.length" />';
    expect(found(list)).toEqual(['apps/x/frontend/pages/W.vue#status']);
    expect(found('<InlineFeedback v-if="queue.status.value === \'error\' && !queue.data.value" />')).toEqual(['apps/x/frontend/pages/W.vue#queue.status.value']);
    expect(found('<IonSkeletonText v-if="!profile && status !== \'error\'" />')).toEqual(['apps/x/frontend/pages/W.vue#status']);
    expect(found('<InlineFeedback v-show="live.status.value === \'error\'" />')).toEqual(['apps/x/frontend/pages/W.vue#live.status.value']);
    const failed = "const failed = computed(() => status.value === 'error' && !data.value);";
    expect(found(`${failed}\n<InlineFeedback v-if="failed" />`)).toEqual(['apps/x/frontend/pages/W.vue#status.value']);
  });

  it('leaves a piece told by readFailed, and a comparison that does not feed an error', () => {
    expect(found('<DataTable :error="readFailed(status, error, data !== undefined) ? error?.message : undefined" />')).toEqual([]);
    expect(found('<InlineFeedback v-else-if="readFailed(status, error, data !== undefined)" />')).toEqual([]);
    expect(found("const failed = computed(() => status.value === 'error');\n<DataTable :loading=\"pending\" />")).toEqual([]);
  });

  it('leaves a state of its own the file keeps in a ref, and what a comment says', () => {
    expect(found("const state = ref<'error' | 'ready'>('ready');\n<StatCard :error=\"state === 'error'\" />")).toEqual([]);
    expect(found("// :error=\"status === 'error'\"\n<!-- <DataTable :error=\"status === 'error'\" /> -->")).toEqual([]);
  });

  it('writes each one once per file, in the order it is met', () => {
    const code = '<DataTable :error="status === \'error\' ? a : undefined" />\n<DataTable :error="other.status.value === \'error\' ? b : undefined" />\n<StatCard :error="status === \'error\'" />';
    expect(found(code)).toEqual(['apps/x/frontend/pages/W.vue#status', 'apps/x/frontend/pages/W.vue#other.status.value']);
  });
});

describe('liveStatusCompared', () => {
  const compared = (code: string): string[] => liveStatusCompared('base/frontend/lib/w.ts', code);

  it('finds the status of a live read compared with error anywhere in the file, whatever it feeds', () => {
    expect(compared("const live = useLive('x', {});\nconst failed = computed(() => live.status.value === 'error');")).toEqual(['base/frontend/lib/w.ts#live.status.value']);
    const panel = "function followed(op) {\n  const live = useLive(op, params);\n  return { loading: computed(() => live.status.value !== 'error') };\n}";
    expect(compared(panel)).toEqual(['base/frontend/lib/w.ts#live.status.value']);
    expect(compared("const copies = owner ? useLive('x', {}) : undefined;\nconst f = computed(() => copies?.status.value === 'error');")).toEqual(['base/frontend/lib/w.ts#copies?.status.value']);
    expect(compared("const { data, status: shown } = useLiveList('x', q, w);\nconst cards = computed(() => (shown.value === 'error' ? [] : data.value));")).toEqual(['base/frontend/lib/w.ts#shown.value']);
    expect(compared("const live = useLive('x', {});\nconst { status } = live;\nconst failed = computed(() => status.value === 'error');")).toEqual(['base/frontend/lib/w.ts#status.value']);
    expect(compared("const list = useLiveAllRows('x');\n<Notice v-if=\"list.status.value === 'error'\" />")).toEqual(['base/frontend/lib/w.ts#list.status.value']);
  });

  it('leaves what is not the status of a live read of the file, and the rule itself', () => {
    expect(compared("const state = ref('ready');\nconst f = computed(() => state.value === 'error');")).toEqual([]);
    expect(compared("const { data } = useLive('x', {});\nconst bad = computed(() => data.value?.rows.some((row) => row.status === 'error'));")).toEqual([]);
    expect(compared("const { data, status, error } = useLive('x', {});\nconst f = computed(() => readFailed(status.value, error.value, data.value !== undefined));")).toEqual([]);
    expect(compared("// live.status.value === 'error'\nconst live = useLive('x', {});")).toEqual([]);
  });
});
