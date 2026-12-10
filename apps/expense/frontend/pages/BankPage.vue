<script setup lang="ts">
import { useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton, IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import BankChargeList from '../components/BankChargeList.vue';
import BankStatementList from '../components/BankStatementList.vue';
import StatementImportModal from '../components/StatementImportModal.vue';
import { useStatementImport } from '../composables/useStatementImport';
import { useStatementUpload } from '../composables/useStatementUpload';

type View = 'charges' | 'statements';

/** What is read on the device; anything else (a PDF, a photo) is read apart by the assistant. */
const SPREADSHEET = /\.(csv|xlsx|xlsm|xls)$/i;

const tabs = useAppTabs('expense');
const session = useSession();
const canManage = computed(() => session.can('expense.manage_bank'));
const route = useRoute();
const router = useRouter();
/** Which list is open, in the address: the charges unless it names the statements. */
const view = computed<View>(() => (route.query.view === 'statements' ? 'statements' : 'charges'));
const importer = useStatementImport();
const picker = useTemplateRef<HTMLInputElement>('picker');
const statements = useLive('expense.statement.list', { limit: 100 });
const statementOptions = computed(() => (statements.data.value?.rows ?? []).map((row) => ({ value: row.id, label: row.file_name })));
const noStatements = computed(() => statements.data.value?.total === 0);
const uploader = useStatementUpload(computed(() => statements.data.value?.rows ?? []));

async function upload(files: File[]): Promise<void> {
  const [file] = files;
  if (!file) return;
  if (SPREADSHEET.test(file.name)) {
    await importer.open(file);
    return;
  }
  if (await uploader.upload(file)) await show('statements');
}

function picked(event: Event): void {
  const input = event.target as HTMLInputElement;
  void upload(Array.from(input.files ?? []));
  input.value = '';
}

async function show(next: View): Promise<void> {
  const rest = Object.fromEntries(Object.entries(route.query).filter(([key]) => key !== 'view'));
  await router.replace({ query: next === 'statements' ? { ...rest, view: next } : rest });
}

async function openStatement(id: string): Promise<void> {
  await router.replace({ query: { statement_id: id, status: 'all' } });
}
</script>

<template>
  <AppPage
    :title="$t('expense.title')"
    :tabs="tabs"
    :tabs-label="$t('expense.tabs.label')"
  >
    <div class="bank-page">
      <ion-segment
        data-testid="bank-view"
        :value="view"
        :aria-label="$t('expense.bank.views')"
        @ion-change="show(($event.detail.value as View) ?? 'charges')"
      >
        <ion-segment-button value="charges">
          <ion-label>{{ $t('expense.bank.charges') }}</ion-label>
        </ion-segment-button>
        <ion-segment-button value="statements">
          <ion-label>{{ $t('expense.bank.statements') }}</ion-label>
        </ion-segment-button>
      </ion-segment>
      <input
        ref="picker"
        class="bank-page__input"
        data-testid="bank-statement-input"
        type="file"
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/pdf,image/*"
        tabindex="-1"
        aria-hidden="true"
        @change="picked"
      >
      <component
        :is="view === 'charges' ? BankChargeList : BankStatementList"
        :key="view"
        v-bind="view === 'charges' ? { statements: statementOptions, noStatements } : {}"
        @files="upload"
        @open="openStatement"
      >
        <template #toolbar>
          <ion-button
            v-if="canManage"
            class="bank-page__upload"
            fill="clear"
            data-testid="bank-upload"
            :aria-label="$t('expense.bank.upload')"
            :title="$t('expense.bank.upload')"
            @click="picker?.click()"
          >
            <HubIcon
              slot="icon-only"
              name="ion:cloud-upload-outline"
            />
          </ion-button>
        </template>
      </component>
    </div>
    <StatementImportModal :importer="importer" />
  </AppPage>
</template>

<style scoped>
.bank-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bank-page ion-segment {
  max-width: 420px;
}
.bank-page__input {
  position: absolute;
  width: 1px;
  height: 1px;
  clip-path: inset(50%);
  overflow: hidden;
}
.bank-page__upload {
  min-width: 44px;
  min-height: 44px;
}
</style>
