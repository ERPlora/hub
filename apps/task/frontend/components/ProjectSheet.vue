<script setup lang="ts">
// TASK-F13 «Abrir y cambiar un proyecto» and TASK-F14 «Borrar un proyecto»: the project's
// name with its colour, Active or Inactive and its code; for whoever manages projects, Name and Color
// editable with Save (only what this person changed, so another person's save meanwhile is never
// overwritten; an untouched field follows the live project), Deactivate / Activate (which never sends
// what was typed and not saved) and Delete, asked first; the project's tasks in a server-side table, the most recent
// first, and «Add task», which creates it inside the project. The project and its tasks are followed live; a refusal is
// painted inside the sheet, which stays open. The sheet is at its project's address, which «Copy link» copies. A task
// whose answer is lost on its way says that it could not be confirmed, and «Add task» again is the same attempt.
import { bringMarkIntoView, ConfirmDialog, CopyLinkButton, DataTable, type DataTableColumn, EmptyState, InlineFeedback, missingOf, StatusPill, useLiveList, useMissingFields, useServerTable } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { IonButton, IonButtons, IonContent, IonHeader, IonInput, IonModal, IonTitle, IonToolbar } from '@ionic/vue';
import { computed, ref, watch } from 'vue';

import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useRemovedHere } from '../../../../base/frontend/lib/removed-here';
import { useSheetWaysOut, useUnsavedForm } from '../../../../base/frontend/lib/unsaved-changes';

import { useT } from '../composables/useT';
import { STATUS_TONE } from '../lib/format';
import type { ProjectPatchIn, TaskListIn, TaskOut } from '../../../../frontend/generated/operation-types/task';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ projectId: string }>();
const open = defineModel<boolean>('open', { default: false });

const t = useT();
const session = useSession();
const canManage = computed(() => session.can('task.manage_project'));
const canAdd = computed(() => session.can('task.add'));

const detail = useLive('task.project.detail', () => ({ id: props.projectId }));
const { removingHere, removing } = useRemovedHere(() => props.projectId);
const table = useServerTable({ sort: '-created_at' });
const tasks = useLiveList('task.task.list', () => ({ project_id: props.projectId, sort: table.query.value.sort as NonNullable<TaskListIn['sort']> }), () => table.windows.value);
const project = computed(() => (detail.data.value?.id === props.projectId ? detail.data.value : undefined));
/** Deleted from this sheet, the notice that the project is gone is that deletion. */
const gone = computed(() => detail.error.value?.code === 'not_found' && !removingHere.value);

const update = useCommand('task.project.update');
const createTask = useAttemptedWrite('task.task.create', 'task', () => t('task.unknown.task'));
const remove = useCommand('task.project.delete');
const busy = computed(() => update.pending.value || createTask.pending.value);

const editName = ref('');
const editColor = ref('');
/** The name and colour the inputs started from: what Save compares with. */
const base = ref({ name: '', color: '' });
const newTask = ref('');
/** «Save» with a blank name marks it and sends nothing. */
const toSave = useMissingFields(() => missingOf({ name: editName.value }), null, () => t('base.missing.fillIn'));
const fields = ref<HTMLElement>();
const nameMissing = computed(() => toSave.stillMissing(toSave.refusal.value?.fields ?? {}).name);
/** «Close», Escape and a tap outside ask «Discard changes?» while a change or a new task is not saved (hub#1233). */
const { canDismiss, close } = useSheetWaysOut(
  useUnsavedForm(
    'task-project-sheet',
    () => ({ name: editName.value, color: editColor.value, newTask: newTask.value }),
    () => ({ ...base.value, newTask: '' }),
  ),
  open,
);
const deleteOpen = ref(false);

// What the inputs start from: the project as it arrives, and as it is saved.
watch(
  () => project.value?.id,
  () => {
    editName.value = project.value?.name ?? '';
    editColor.value = project.value?.color ?? '';
    base.value = { name: editName.value, color: editColor.value };
    newTask.value = '';
    createTask.start();
    toSave.forget();
  },
  { immediate: true },
);
// Someone else saved it: an untouched field follows; what this person typed stays.
watch(
  () => [project.value?.name, project.value?.color] as const,
  ([name, color]) => {
    if (name === undefined || color === undefined) return;
    if (editName.value === base.value.name) editName.value = name;
    if (editColor.value === base.value.color) editColor.value = color;
    base.value = { name, color };
  },
);
watch(open, (isOpen) => {
  if (isOpen) return;
  editName.value = base.value.name;
  editColor.value = base.value.color;
  newTask.value = '';
  createTask.start();
  toSave.forget();
});

async function send(changes: Omit<ProjectPatchIn, 'id' | 'project'>): Promise<void> {
  if (!project.value || busy.value) return;
  try {
    const saved = await update.run({ id: project.value.id, ...changes });
    editName.value = saved.name;
    editColor.value = saved.color;
    base.value = { name: saved.name, color: saved.color };
  } catch {
    toastError(update.error.value?.message || t('task.tasks.rowError'));
  }
}

/** Sends only what this person changed since the inputs started. */
async function save(): Promise<void> {
  const name = editName.value.trim();
  if (!project.value || busy.value) return;
  if (toSave.stops()) return bringMarkIntoView(fields.value);
  const changes: Omit<ProjectPatchIn, 'id' | 'project'> = {};
  if (name !== base.value.name.trim()) changes.name = name;
  if (editColor.value.trim() !== base.value.color.trim()) changes.color = editColor.value.trim();
  if (Object.keys(changes).length) await send(changes);
}

function toggleActive(): void {
  if (project.value) void send({ is_active: !project.value.is_active });
}

async function addTask(): Promise<void> {
  const sent = newTask.value;
  if (!project.value || !sent.trim() || busy.value) return;
  try {
    await createTask.run({ title: sent.trim(), project_id: project.value.id });
  } catch {
    toastError(createTask.error.value?.message || t('task.tasks.rowError'));
    return;
  }
  if (newTask.value === sent) newTask.value = '';
}

async function confirmDelete(): Promise<void> {
  if (!project.value) return;
  const { id } = project.value;
  try {
    await removing(() => remove.run({ id }));
  } catch {
    return; // The dialog says why.
  }
  deleteOpen.value = false;
  open.value = false;
}

const columns = computed<DataTableColumn<TaskOut>[]>(() => [
  { key: 'title', label: t('task.columns.title'), sortable: true },
  { key: 'status', label: t('task.columns.status'), sortable: true, priority: 1, cell: 'status' },
  { key: 'number', label: t('task.columns.number'), sortable: true, priority: 2, minWidth: '11rem' },
]);
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
</script>

<template>
  <ion-modal
    :is-open="open"
    :can-dismiss="canDismiss"
    data-testid="task-project-sheet"
    @did-dismiss="open = false"
  >
    <ion-header>
      <ion-toolbar>
        <ion-title>
          <span class="task-project-sheet__head">
            <span
              v-if="project?.color"
              class="task-project-sheet__swatch"
              :style="{ background: project.color }"
            />
            <span
              class="task-project-sheet__title"
              data-testid="task-project-sheet-title"
            >{{ project?.name ?? t('task.loading') }}</span>
          </span>
        </ion-title>
        <ion-buttons slot="end">
          <CopyLinkButton data-testid="task-project-sheet-copy-link" />
          <ion-button
            data-testid="task-project-sheet-close"
            @click="close"
          >
            {{ t('task.actions.close') }}
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <InlineFeedback
        v-if="gone"
        tone="warning"
        data-testid="task-project-sheet-gone"
      >
        {{ t('task.projects.sheet.gone') }}
      </InlineFeedback>
      <p
        v-else-if="!project"
        class="task-project-sheet__muted"
      >
        {{ t('task.loading') }}
      </p>
      <template v-if="project && !gone">
        <div class="task-project-sheet__line">
          <StatusPill
            data-testid="task-project-sheet-state"
            :tone="project.is_active ? 'success' : 'neutral'"
            :label="project.is_active ? t('task.projects.sheet.active') : t('task.projects.sheet.inactive')"
          />
          <span
            class="task-project-sheet__muted"
            data-testid="task-project-sheet-code"
          >{{ t('task.projects.sheet.code', { code: project.code }) }}</span>
        </div>
        <template v-if="canManage">
          <div
            ref="fields"
            class="task-project-sheet__fields"
          >
            <ion-input
              data-testid="task-project-sheet-name"
              :value="editName"
              :label="t('task.projects.form.name')"
              label-placement="floating"
              fill="outline"
              mode="md"
              :maxlength="200"
              :error-text="nameMissing"
              :class="{ 'ion-invalid ion-touched': nameMissing }"
              @ion-input="editName = text($event.detail.value)"
            />
            <ion-input
              data-testid="task-project-sheet-color"
              :value="editColor"
              :label="t('task.projects.form.color')"
              :placeholder="t('task.projects.form.colorPlaceholder')"
              label-placement="floating"
              fill="outline"
              mode="md"
              :maxlength="7"
              @ion-input="editColor = text($event.detail.value)"
            />
          </div>
          <div class="task-project-sheet__row">
            <ion-button
              data-testid="task-project-sheet-save"
              size="small"
              :disabled="busy"
              @click="save"
            >
              {{ update.pending.value ? t('task.saving') : t('task.actions.save') }}
            </ion-button>
            <ion-button
              data-testid="task-project-sheet-toggle"
              size="small"
              fill="outline"
              :disabled="busy"
              @click="toggleActive"
            >
              {{ project.is_active ? t('task.actions.deactivate') : t('task.actions.activate') }}
            </ion-button>
            <ion-button
              data-testid="task-project-sheet-delete"
              size="small"
              fill="outline"
              color="danger"
              @click="(remove.error.value = null), (deleteOpen = true)"
            >
              {{ t('task.actions.delete') }}
            </ion-button>
          </div>
        </template>

        <DataTable
          testid="task-project-sheet-tasks"
          class="task-project-sheet__tasks"
          server-side
          :title="t('task.projects.sheet.tasksTitle')"
          :rows="tasks.data.value?.rows ?? []"
          :total="tasks.data.value?.total ?? 0"
          :page="table.page.value"
          :page-size="table.pageSize.value"
          :sort="table.sort.value"
          :sort-dir="table.dir.value"
          :entity-label="{ one: t('task.tasks.entity.one'), many: t('task.tasks.entity.many') }"
          :loading="tasks.pending.value"
          :error="readFailed(tasks.status.value, tasks.error.value, tasks.data.value !== undefined) ? tasks.error.value?.message || t('task.projects.sheet.tasksError') : undefined"
          :labels="{ loadError: t('task.projects.sheet.tasksError'), retry: t('task.live.retry') }"
          :columns="columns"
          @page-change="table.goToPage"
          @load-more="table.loadMore"
          @page-size-change="table.setPageSize"
          @sort-change="table.setSort"
          @retry="tasks.refresh()"
        >
          <template #status="{ row }">
            <StatusPill
              size="sm"
              :tone="STATUS_TONE[row.status]"
              :label="t(`task.status.${row.status}`)"
            />
          </template>
          <template #empty>
            <EmptyState
              data-testid="task-project-sheet-tasks-empty"
              icon="checkbox-outline"
              :heading="t('task.projects.sheet.empty')"
            />
          </template>
        </DataTable>
        <div
          v-if="canAdd"
          class="task-project-sheet__row"
        >
          <ion-input
            data-testid="task-project-sheet-new-task"
            :value="newTask"
            :label="t('task.actions.addTask')"
            :placeholder="t('task.projects.sheet.newTask')"
            label-placement="floating"
            fill="outline"
            mode="md"
            :maxlength="255"
            @ion-input="newTask = text($event.detail.value)"
            @keyup.enter="addTask"
          />
          <ion-button
            data-testid="task-project-sheet-add-task"
            size="small"
            :disabled="busy || !newTask.trim()"
            @click="addTask"
          >
            {{ t('task.actions.addTask') }}
          </ion-button>
        </div>
      </template>
    </ion-content>
    <ConfirmDialog
      v-model:open="deleteOpen"
      testid="task-project-sheet-delete-confirm"
      tone="danger"
      :title="t('task.projects.delete.title')"
      :message="project ? t('task.projects.delete.message', { name: project.name }) : ''"
      :confirm-label="t('task.projects.delete.confirm')"
      :cancel-label="t('task.cancel')"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmDelete"
      @cancel="deleteOpen = false"
    />
  </ion-modal>
</template>

<style scoped>
.task-project-sheet__head {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
}
.task-project-sheet__title {
  min-width: 0;
}
.task-project-sheet__swatch {
  width: 0.9rem;
  height: 0.9rem;
  border-radius: 50%;
  border: 1px solid var(--ion-border-color, #e7e2d6);
  flex: none;
}
.task-project-sheet__line {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  margin-bottom: 8px;
}
.task-project-sheet__muted {
  margin: 0;
  font-size: 0.9rem;
  color: var(--ion-color-medium-shade, #5f5f5f);
}
.task-project-sheet__fields {
  display: grid;
  gap: 14px;
  margin-top: 8px;
}
.task-project-sheet__row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
  margin: 8px 0 12px;
}
.task-project-sheet__row ion-input {
  flex: 1 1 11rem;
  min-width: 9rem;
}
.task-project-sheet__tasks {
  margin: 16px 0 12px;
}
</style>
