// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { loadingByState } from './live-loading';

const found = (code: string): string[] => loadingByState('W.vue', code);

describe('loadingByState', () => {
  it('finds a screen that says it loads by comparing a state with loading, in the template or the script', () => {
    expect(found('<DataTable :loading="status === \'loading\'" />')).toEqual(['W.vue#status']);
    expect(found('<DataTable :loading="list.status.value === \'loading\'" />')).toEqual(['W.vue#list.status.value']);
    expect(found('<div v-if="!item && status === \'loading\'" />')).toEqual(['W.vue#status']);
    expect(found("const busy = computed(() => live.status.value !== 'loading');")).toEqual(['W.vue#live.status.value']);
    expect(found('const busy = computed(() => "loading" === props.status);')).toEqual(['W.vue#props.status']);
  });

  it('finds one that takes the state by another name, also as the value a watcher gets', () => {
    expect(found(':loading="!data && listStatus === \'loading\'"')).toEqual(['W.vue#listStatus']);
    expect(found("watch([live.data, live.status], ([doc, status]) => { if (!doc || status === 'loading') return; });")).toEqual([
      'W.vue#status',
    ]);
    expect(found("switch (row.state) {\n  case 'loading':\n    return '';\n}")).toEqual(["W.vue#case 'loading'"]);
    expect(found(":loading=\"current().status.value === 'loading'\"")).toEqual(['W.vue#status.value']);
  });

  it('writes each one once per file, in the order it is met', () => {
    expect(found(":loading=\"status === 'loading'\" v-if=\"status !== 'loading'\" :busy=\"other.status.value === 'loading'\"")).toEqual([
      'W.vue#status',
      'W.vue#other.status.value',
    ]);
  });

  it('leaves a state of its own the file keeps in a ref, and what a comment says', () => {
    expect(found("const status = ref<'loading' | 'ready'>('loading');\nconst shown = computed(() => status.value === 'loading');")).toEqual([]);
    expect(found("const state = shallowRef<State>('ready');\n<div v-if=\"state === 'loading'\" />")).toEqual([]);
    expect(found("// status === 'loading' would say it loads\n/* list.status.value === 'loading' */\n<!-- status === 'loading' -->")).toEqual([]);
  });

  it('leaves the word loading that is not compared with a state', () => {
    expect(found("img.setAttribute('loading', 'lazy');\nstatus.value = 'loading';\nconst kind: Kind = 'loading';")).toEqual([]);
    expect(found(':loading="pending" :busy="list.pending.value"')).toEqual([]);
  });
});
