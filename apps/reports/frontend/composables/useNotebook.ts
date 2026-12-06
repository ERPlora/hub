import type { ReportPeriodIn } from '../operations';
import { useNotebookCommands } from './notebookCommands';
import { useNotebookReader } from './notebookReader';
import { useNotebookState } from './notebookState';

export type PeriodChoice = Omit<ReportPeriodIn, 'id'>;

export function useNotebook(id: string) {
  const state = useNotebookState();
  const reader = useNotebookReader(id, state);
  const commands = useNotebookCommands(id, state);
  return {
    ...state,
    ...reader,
    ...commands,
    changePeriod: (choice: PeriodChoice) => commands.changePeriod(choice, reader.recalculateAll),
  };
}
