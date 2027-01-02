<script setup lang="ts">
// MODIFIER-F02 «Crear un grupo», F03 «Cambiar un grupo» and F05: «New group» and «Editing group — {name}» paint the
// fields of their operation's model, the minimum and the maximum side by side, then «Applies to», its categories and
// products. An edit sends only what changed with `modifier.group.update`. The group is saved first and then, when the
// marks changed, what it applies to (`modifier.link.replace`); refused after creating, the dialog goes on editing the
// new group. The rules are the server's: its refusal stays in the dialog, under its field, and what was typed stays.
import { FormModal, type OperationFieldValue, OperationFields, type OperationSentValue } from '@erplora/ui/components';
import { type InputOf, useCommand } from '@erplora/ui/sdk';
import { computed, ref, watch } from 'vue';

import { useOperationFormDialog } from '../../../../base/frontend/lib/operation-form-dialog';

import { useT } from '../composables/useT';
import type { GroupOut } from '../operations';
import GroupAppliesToFields, { type AppliesTo } from './GroupAppliesToFields.vue';

const props = defineProps<{
  /** The group being edited; `null` = «New group». */
  group: GroupOut | null;
}>();

const open = defineModel<boolean>('open', { default: false });

const NOWHERE: AppliesTo = { category_ids: [], product_ids: [] };
const NAMES = ['name', 'kitchen_name'];
const CHOICES = ['min_choices', 'max_choices'];
const REST = ['allow_repeat', 'sort_order'];

const t = useT();
const creation = useCommand('modifier.group.create');
const update = useCommand('modifier.group.update');
const replace = useCommand('modifier.link.replace');
/** The group being saved: the one opened, or the one just created when what it applies to was refused. */
const saved = ref<GroupOut | null>(null);
const pending = computed(() => creation.pending.value || update.pending.value || replace.pending.value);
const error = computed(() => replace.error.value ?? (saved.value ? update.error.value : creation.error.value));
const title = computed(() => (saved.value ? t('modifier.groups.form.titleEdit', { name: saved.value.name }) : t('modifier.groups.form.titleNew')));
const appliesTo = ref<AppliesTo>(NOWHERE);
/** What the group applied to when its catalog came; `null` until then, or when it could not be read. */
const carried = ref<AppliesTo | null>(null);
const sameIds = (one: string[], other: string[]) => one.length === other.length && one.every((id) => other.includes(id));
const appliesToChanged = computed(
  () =>
    carried.value !== null &&
    !(sameIds(appliesTo.value.category_ids, carried.value.category_ids) && sameIds(appliesTo.value.product_ids, carried.value.product_ids)),
);

/** The group as its form holds it: each datum of the form, a number as text. */
function opened(group: GroupOut, names: string[]): Record<string, OperationFieldValue> {
  const stored = group as unknown as Record<string, unknown>;
  return Object.fromEntries(names.map((name) => [name, typeof stored[name] === 'boolean' ? stored[name] : String(stored[name] ?? '')]));
}

// The marks the catalog brings are what the group already carries, not a change.
const { form, created, values, canDismiss } = useOperationFormDialog({
  create: 'modifier.group.create',
  edit: 'modifier.group.update',
  open,
  inside: 'modifier-group-form',
  record: () => props.group?.id,
  start: (rules) => (props.group ? opened(props.group, rules.names()) : rules.blank()),
  onOpen: () => {
    creation.error.value = null;
    update.error.value = null;
    replace.error.value = null;
  },
  held: () => (appliesToChanged.value ? appliesTo.value : null),
});

watch(
  () => [open.value, props.group?.id] as const,
  ([isOpen]) => {
    if (!isOpen) return;
    saved.value = props.group;
    appliesTo.value = NOWHERE;
    carried.value = null;
  },
  { immediate: true },
);

/** What the window sends: what was typed, and an emptied number as a new group starts it. */
function fields(): Record<string, OperationSentValue> {
  const fresh = created.rules.value;
  return { ...fresh.sent(fresh.blank()), ...form.rules.value.sent(values.value) };
}

/** The group created, or changed when something of it changed. */
async function saveGroup(): Promise<GroupOut> {
  const group = saved.value;
  if (!group) return creation.run(fields() as unknown as InputOf<'modifier.group.create'>);
  const changes = Object.entries(fields()).filter(([name, value]) => value !== (group as unknown as Record<string, unknown>)[name]);
  return changes.length ? update.run({ id: group.id, ...Object.fromEntries(changes) }) : group;
}

/** Closed as it was when all went (Ionic paints it while it leaves): only what it applies to refused keeps it open, on
 *  the group saved. */
async function save(): Promise<void> {
  replace.error.value = null;
  let group: GroupOut;
  try {
    group = await saveGroup();
  } catch {
    return; // The dialog paints the error; what was typed and marked stays.
  }
  try {
    if (appliesToChanged.value) await replace.run({ group_id: group.id, ...appliesTo.value });
  } catch {
    saved.value = group;
    return;
  }
  open.value = false;
}
</script>

<template>
  <FormModal
    v-model:open="open"
    :can-dismiss="canDismiss"
    testid="modifier-group-form"
    :title="title"
    :submit-label="saved ? $t('modifier.groups.form.save') : $t('modifier.groups.form.create')"
    :pending="pending"
    :error="error"
    :missing="form.rules.value.missing(values)"
    :ranges="[['min_choices', 'max_choices']]"
    @submit="save"
  >
    <template #default="{ fieldErrors }">
      <div class="modifier-form">
        <OperationFields
          v-for="part in [NAMES, CHOICES, REST]"
          :key="part[0]"
          v-model="values"
          :class="{ 'modifier-form__pair': part === CHOICES }"
          :form="form"
          :only="part"
          testid="modifier-group-form"
          :field-errors="fieldErrors"
        />
        <GroupAppliesToFields
          v-model="appliesTo"
          :group-id="group?.id ?? null"
          @loaded="carried = $event"
        />
      </div>
    </template>
  </FormModal>
</template>

<style scoped>
.modifier-form {
  display: grid;
  gap: 14px;
}
.modifier-form__pair {
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
}
</style>
