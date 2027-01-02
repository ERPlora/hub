import type { PeriodIn, ReportPeriodIn } from '../../../../frontend/generated/operation-types/reports';
import { samePeriod } from '../lib/periods';
import { useNotebookCommands } from './notebookCommands';
import { useNotebookReader } from './notebookReader';
import { useNotebookState } from './notebookState';

export type PeriodChoice = Omit<ReportPeriodIn, 'id'>;

export function useNotebook(id: string) {
  const state = useNotebookState();
  const reader = useNotebookReader(id, state);
  const commands = useNotebookCommands(id, state);

  /** A request that named another period made it the report's: the notebook shows it and calculates again its other
   * blocks, as many as it answers; `asked`, the block of that request, already counts it. */
  function followPeriod(period: PeriodIn, asked: string): number {
    const report = state.report.value;
    if (!report || samePeriod(report, period)) return 0;
    state.report.value = { ...report, ...period };
    void reader.periodChanged(asked);
    return report.blocks.filter((block) => block.id !== asked).length;
  }

  return {
    ...state,
    ...reader,
    ...commands,
    changePeriod: (choice: PeriodChoice) => commands.changePeriod(choice, reader.periodChanged),
    followPeriod,
  };
}
