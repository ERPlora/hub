import { defineComponent, nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ info: vi.fn(), success: vi.fn(), warning: vi.fn(), error: vi.fn() }));
vi.mock('@erplora/ui/shell', async (original) => ({
  ...await original<typeof import('@erplora/ui/shell')>(),
  toastInfo: mocks.info,
  toastSuccess: mocks.success,
  toastWarning: mocks.warning,
  toastError: mocks.error,
}));

import { fileOfSize } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import type { StatementOut } from '../../../../frontend/generated/operation-types/expense';
import { useStatementUpload } from './useStatementUpload';

const READING: StatementOut = {
  id: 's1', file_name: 'october.pdf', status: 'reading', reading_failure: '', charges_read: 0, period_from: null,
  period_to: null, created_at: '2026-11-02T09:00:00Z',
};
const pdf = () => new File(['%PDF-1.4'], 'october.pdf', { type: 'application/pdf' });

let uploading: ReturnType<typeof useStatementUpload>;
const statements = ref<StatementOut[]>([]);

async function setup() {
  statements.value = [];
  const Host = defineComponent({
    setup() {
      uploading = useStatementUpload(statements);
      return {};
    },
    template: '<div />',
  });
  return mountExpense(Host);
}

describe('useStatementUpload', () => {
  beforeEach(() => vi.clearAllMocks());

  it('uploads a PDF and says it is being read', async () => {
    const s = await setup();
    s.answer(200, { statement: READING, existing: false });
    expect(await uploading.upload(pdf())).toBe(true);
    const [call] = s.sent();
    expect(call.path).toBe('/api/expense/bank/statements/upload');
    expect(call.body).toEqual(expect.objectContaining({ name: 'october.pdf' }));
    expect(mocks.info).toHaveBeenCalledWith('Statement uploaded: it is being read.');
  });

  it('says when the same statement was uploaded already', async () => {
    const s = await setup();
    s.answer(200, { statement: { ...READING, status: 'read' }, existing: true });
    await uploading.upload(pdf());
    expect(mocks.warning).toHaveBeenCalledWith('That statement was uploaded already.');
  });

  it('says, once read, how many charges it had and of which days', async () => {
    const s = await setup();
    s.answer(200, { statement: READING, existing: false });
    await uploading.upload(pdf());
    statements.value = [READING];
    await nextTick();
    statements.value = [{ ...READING, status: 'read', charges_read: 2, period_from: '2026-10-01', period_to: '2026-10-20' }];
    await nextTick();
    await flush();
    expect(mocks.success).toHaveBeenCalledWith('“october.pdf” read: 2 charges, from 10/1/2026 to 10/20/2026.');
    statements.value = [{ ...READING, status: 'read', charges_read: 3 }];
    await nextTick();
    expect(mocks.success).toHaveBeenCalledTimes(1);
  });

  it('says why it could not be read', async () => {
    const s = await setup();
    s.answer(200, { statement: READING, existing: false });
    await uploading.upload(pdf());
    statements.value = [{ ...READING, status: 'not_read', reading_failure: 'cut' }];
    await nextTick();
    expect(mocks.error).toHaveBeenCalledWith(
      '“october.pdf” could not be read: the reading came back cut short; upload it in parts or in Excel.',
    );
  });

  it('shows the refusal of an upload', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'expense.statement_unsupported', message: 'Not a PDF' } });
    expect(await uploading.upload(pdf())).toBe(false);
    expect(mocks.error).toHaveBeenCalledWith('Not a PDF');
  });

  it('refuses a statement over 25 MB without sending it', async () => {
    const s = await setup();
    expect(await uploading.upload(fileOfSize('october.pdf', 26 * 1024 * 1024))).toBe(false);
    expect(s.sent()).toEqual([]);
    expect(mocks.error).toHaveBeenCalledWith('That file weighs more than 25 MB');
  });
});
