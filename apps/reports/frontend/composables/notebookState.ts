import { computed, shallowRef } from 'vue';

import type { BlockOut, ReportOut } from '../../../../frontend/generated/operation-types/reports';
import { replaceBlock } from '../lib/blocks';

export function useNotebookState() {
  const report = shallowRef<ReportOut | null>(null);
  const status = shallowRef<'loading' | 'ready' | 'error'>('loading');
  const loadError = shallowRef('');
  const errors = shallowRef<Record<string, string>>({});
  const pending = shallowRef<ReadonlySet<string>>(new Set());
  const busy = computed(() => pending.value.size > 0);

  function apply(block: BlockOut): void {
    if (!report.value) return;
    const blocks = report.value.blocks.some((item) => item.id === block.id)
      ? replaceBlock(report.value.blocks, block)
      : [...report.value.blocks, block];
    report.value = { ...report.value, blocks };
  }

  function begin(id: string): void {
    pending.value = new Set([...pending.value, id]);
    const rest = { ...errors.value };
    delete rest[id];
    errors.value = rest;
  }

  function end(id: string): void {
    const left = new Set(pending.value);
    left.delete(id);
    pending.value = left;
  }

  function setTitle(title: string): void {
    if (report.value) report.value = { ...report.value, title };
  }

  return {
    report,
    status,
    loadError,
    errors,
    busy,
    apply,
    begin,
    end,
    setTitle,
    calculating: (id: string) => pending.value.has(id),
  };
}

export type NotebookState = ReturnType<typeof useNotebookState>;
