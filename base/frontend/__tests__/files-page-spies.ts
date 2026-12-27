// The spies the tests of «Files» put in place of the confirmation, the search box's name, the file fetch and the
// download, and Ionic's windows as stubs that render inline. `vi.mock` is hoisted above a test's imports, so its
// factories reach this module through a dynamic import:
//
//   vi.mock('@erplora/ui/components', async (importOriginal) => (await import('<path>/files-page-spies')).componentsWithSpies(importOriginal));
import { vi } from 'vitest';

export const mocks = { confirm: vi.fn(), saveFile: vi.fn(async () => true), syncSearchbarInputName: vi.fn() };

export async function componentsWithSpies(importOriginal: () => Promise<typeof import('@erplora/ui/components')>) {
  return {
    ...(await importOriginal()),
    useConfirm: () => ({ confirm: mocks.confirm }),
    syncSearchbarInputName: mocks.syncSearchbarInputName,
  };
}

export async function sdkWithFetchSpy(importOriginal: () => Promise<typeof import('@erplora/ui/sdk')>) {
  return { ...(await importOriginal()), fetchFile: vi.fn() };
}

export function downloadWithSaveSpy() {
  return { saveFile: mocks.saveFile };
}

export async function ionicWithWindowStubs(importOriginal: () => Promise<typeof import('@ionic/vue')>) {
  const { IonModalStub } = await import('../../../packages/ui/src/components/FormModal/__tests__/ionModalStub');
  const { mockIonicModal } = await import('./modal');
  return { ...(await mockIonicModal(importOriginal)), IonPopover: IonModalStub };
}
