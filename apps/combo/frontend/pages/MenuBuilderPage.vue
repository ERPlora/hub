<script setup lang="ts">
// The menu's builder (WORKBOOK «Pantallas · Constructor del menú»; COMBO-F05, F06, F12), opened from a
// row of Menus: `combo.combo.get` live. The top bar goes back to Menus (the Hub's one way back); on top of
// the page, the name and the closed price (in the business's currency), what the menu
// does on the receipt (one line eaten in, split to take away) and, when the till does not offer it yet,
// why, and «Publish online» (COMBO-F16). Then «Courses»: a card per course in the order the till asks them (the handle and the arrows save
// the whole order at once; «Withdraw» asks first), and «Add a course», which edits the course whose
// «Edit details» was pressed. Every change comes back through the stream; a menu withdrawn meanwhile
// (here or on another device) leaves only «This menu no longer exists», and the top bar's Back. The page is the menu's own
// address, which «Copy link» in the top bar copies while the menu is there. Each course's
// «Add choice» waits for the business's money (its supplement is read in it, hub#946): if that read fails, the page
// says it once, above the courses, with «Retry», to whoever manages the menu.
import { ConfirmDialog, CopyLinkButton, InlineFeedback } from '@erplora/ui/components';
import { useCommand, useLive } from '@erplora/ui/sdk';
import { AppPage, useSession } from '@erplora/ui/shell';
import { IonReorderGroup } from '@ionic/vue';
import { computed, ref } from 'vue';

import BusinessMoneyError from '../../../../base/frontend/components/BusinessMoneyError.vue';
import { onLeftUnsaved } from '../../../../base/frontend/lib/left-unsaved';
import CourseCard from '../components/CourseCard.vue';
import CourseForm from '../components/CourseForm.vue';
import PageNotices, { blockingError } from '../components/PageNotices.vue';
import PublishSwitch from '../components/PublishSwitch.vue';
import { useLocale, useT } from '../composables/useT';
import { formatMoney, useBusinessMoney } from '../lib/format';
import type { GroupOut } from '../../../../frontend/generated/operation-types/combo';
import { readFailed } from '../../../../base/frontend/lib/live-read';

const props = defineProps<{ id: string }>();

const session = useSession();
const canManage = computed(() => session.can('combo.manage'));
const t = useT();
const locale = useLocale();
/** The business's currency (its country's), a dash until it answers: never a euro by default. */
const money = useBusinessMoney();

const { data: menu, status, pending, error } = useLive('combo.combo.get', () => ({ id: props.id }));
const blocked = computed(() => blockingError(error.value));
// The stream keeps the last menu it painted; once the server says it is gone, nothing of it is offered.
const gone = computed(() => error.value?.code === 'not_found');
const shown = computed(() => (gone.value ? undefined : menu.value));
const courses = computed(() => shown.value?.groups ?? []);
const goods = computed(() => menu.value?.supply_kind === 'goods');

// The order of the courses: the arrows of a card and the handle end in the same write.
const reorder = useCommand('combo.group.reorder');

function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  const [row] = out.splice(from, 1);
  out.splice(to, 0, row);
  return out;
}

async function saveOrder(ids: string[]): Promise<void> {
  try {
    await reorder.run({ id: props.id, group_ids: ids });
  } catch {
    // Said above the courses; the live menu comes back with what the server holds.
  }
}

function step(index: number, delta: -1 | 1): void {
  const to = index + delta;
  if (to < 0 || to >= courses.value.length) return;
  void saveOrder(moved(courses.value, index, to).map((course) => course.id));
}

function onReorder(event: CustomEvent<{ from: number; to: number; complete: (data?: boolean | unknown[]) => unknown }>): void {
  const { from, to } = event.detail;
  // Ionic puts the card back; the live menu paints the order the server saved.
  event.detail.complete(false);
  if (from !== to) void saveOrder(moved(courses.value, from, to).map((course) => course.id));
}

// Editing a course in the form at the foot, and withdrawing one.
const editing = ref<GroupOut | null>(null);
const remove = useCommand('combo.group.delete');
const removing = ref<GroupOut | null>(null);
const removeOpen = ref(false);
/** How many times a course or a choice discarded on the way out was let go: each time, the builder opens as saved. */
const released = ref(0);
// Another menu opened over this one only changes the address's id, and asks nothing: what was written stays.
onLeftUnsaved(
  () => {
    editing.value = null;
    released.value += 1;
  },
  (path) => path.startsWith('/combo/menus/'),
);

function askRemove(course: GroupOut): void {
  remove.error.value = null;
  removing.value = course;
  removeOpen.value = true;
}

async function confirmRemove(): Promise<void> {
  if (!removing.value) return;
  try {
    await remove.run({ id: removing.value.id });
  } catch {
    return; // The dialog says why.
  }
  if (editing.value?.id === removing.value.id) editing.value = null;
  removeOpen.value = false;
}
</script>

<template>
  <AppPage
    :title="shown?.name ?? $t('combo.title')"
    back-href="/combo/menus"
    content-layout="detail"
  >
    <template
      v-if="shown"
      #actions
    >
      <CopyLinkButton data-testid="combo-builder-copy-link" />
    </template>
    <PageNotices
      testid="combo-builder"
      :status="status"
      :error="error"
    />
    <div
      v-if="!blocked"
      class="combo-builder"
    >
      <div
        v-if="shown"
        class="combo-builder__head"
      >
        <span
          class="combo-builder__name"
          data-testid="combo-builder-name"
        >{{ shown.name }}</span>
        <span
          class="combo-builder__price"
          data-testid="combo-builder-price"
        >{{ formatMoney(shown.price, locale, money) }}</span>
      </div>

      <InlineFeedback
        v-if="gone"
        tone="warning"
        icon="ion:trash-outline"
        :heading="t('combo.builder.goneTitle')"
        data-testid="combo-builder-gone"
      >
        {{ $t('combo.builder.goneMessage') }}
      </InlineFeedback>

      <template v-if="shown">
        <InlineFeedback
          :tone="goods ? 'warning' : 'info'"
          icon="ion:receipt-outline"
          data-testid="combo-builder-supply"
        >
          {{ goods ? $t('combo.builder.goodsWarning') : $t('combo.builder.serviceWarning') }}
        </InlineFeedback>
        <InlineFeedback
          v-if="shown.blockers.length"
          tone="warning"
          :heading="t('combo.builder.notOnTill')"
          data-testid="combo-builder-blockers"
        >
          <ul class="combo-builder__blockers">
            <li
              v-for="blocker in shown.blockers"
              :key="`${blocker.code}-${blocker.group_id ?? ''}`"
            >
              {{ blocker.message }}
            </li>
          </ul>
        </InlineFeedback>
        <PublishSwitch :menu="shown" />
        <InlineFeedback
          v-if="reorder.error.value"
          tone="danger"
          answers
          data-testid="combo-builder-reorder-error"
        >
          {{ reorder.error.value.message }}
        </InlineFeedback>
        <BusinessMoneyError v-if="canManage" />
      </template>

      <section
        v-if="!gone"
        class="combo-builder__courses"
      >
        <h2 class="combo-builder__title">
          {{ $t('combo.courses.title') }}
        </h2>
        <p
          v-if="pending && !menu"
          class="combo-builder__muted"
          data-testid="combo-builder-loading"
        >
          {{ $t('combo.courses.loading') }}
        </p>
        <InlineFeedback
          v-else-if="readFailed(status, error, menu !== undefined) && !blocked"
          tone="danger"
          :heading="t('combo.courses.loadError')"
          data-testid="combo-builder-error"
        >
          {{ error?.message }}
        </InlineFeedback>
        <p
          v-else-if="menu && courses.length === 0"
          class="combo-builder__muted"
          data-testid="combo-builder-empty"
        >
          {{ $t('combo.courses.empty') }}
        </p>
        <ion-reorder-group
          v-if="courses.length"
          class="combo-builder__list"
          data-testid="combo-builder-courses"
          :disabled="!canManage"
          @ion-item-reorder="onReorder"
        >
          <CourseCard
            v-for="(course, index) in courses"
            :key="`${course.id}:${released}`"
            :course="course"
            :index="index"
            :count="courses.length"
            @move="step(index, $event)"
            @edit="editing = course"
            @remove="askRemove(course)"
          />
        </ion-reorder-group>
        <CourseForm
          v-if="canManage && menu"
          :key="released"
          :combo-id="id"
          :course="editing"
          @done="editing = null"
        />
      </section>
    </div>
    <ConfirmDialog
      v-model:open="removeOpen"
      testid="combo-course-delete"
      tone="danger"
      :title="t('combo.courses.deleteTitle')"
      :message="removing ? t('combo.courses.deleteMessage', { name: removing.name }) : ''"
      :confirm-label="t('combo.courses.deleteConfirm')"
      :cancel-label="t('combo.cancel')"
      :pending="remove.pending.value"
      :error="remove.error.value"
      @confirm="confirmRemove"
      @cancel="removeOpen = false"
    />
  </AppPage>
</template>

<style scoped>
.combo-builder {
  display: grid;
  gap: 0.75rem;
}
.combo-builder > *,
.combo-builder__courses > * {
  min-width: 0;
}
.combo-builder__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}
.combo-builder__name {
  min-width: 0;
  font-size: 1.05rem;
  font-weight: 600;
}
.combo-builder__price {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.combo-builder__blockers {
  margin: 0;
  padding-left: 1.1rem;
}
.combo-builder__courses {
  display: grid;
  gap: 0.75rem;
}
.combo-builder__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}
.combo-builder__muted {
  margin: 0;
  font-size: 0.85rem;
  opacity: 0.75;
}
.combo-builder__list {
  display: grid;
  gap: 0.75rem;
}
</style>
