<script setup lang="ts">
import { FilePicker, useViewQuery, ViewTabs } from '@erplora/ui/components';
import { useLive } from '@erplora/ui/sdk';
import { AppPage, HubIcon, useSession } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { computed, useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';

import { useAppTabs } from '../../../../base/frontend/lib/app-tabs';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import BankChargeList from '../components/BankChargeList.vue';
import BankStatementList from '../components/BankStatementList.vue';
import StatementImportModal from '../components/StatementImportModal.vue';
import { useStatementImport } from '../composables/useStatementImport';
import { useStatementUpload } from '../composables/useStatementUpload';

/** What is read on the device; anything else (a PDF, a photo) is read apart by the assistant. */
const SPREADSHEET = /\.(csv|xlsx|xlsm|xls)$/i;

const { t } = useBaseI18n();
const tabs = useAppTabs('expense');
const session = useSession();
const canManage = computed(() => session.can('expense.manage_bank'));
const router = useRouter();
const { view, show } = useViewQuery(['charges', 'statements'] as const);
const views = computed(() => [
  { id: 'charges' as const, label: t('expense.bank.charges') },
  { id: 'statements' as const, label: t('expense.bank.statements') },
]);
const importer = useStatementImport();
const picker = useTemplateRef<{ open: () => void }>('picker');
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
      <ViewTabs
        v-model="view"
        :views="views"
        :label="$t('expense.bank.views')"
        testid="bank-view"
      />
      <FilePicker
        ref="picker"
        :title="$t('expense.bank.upload')"
        accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/pdf,image/*"
        testid="bank-statement-input"
        @files="upload"
      />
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
            @click="picker?.open()"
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
.bank-page__upload {
  min-width: 44px;
  min-height: 44px;
}
</style>
