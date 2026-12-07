export type Progress = { recorded: number; total: number; percent: number };

/** "12/14 recorded". Percent is a whole number, 0 when there are no slots. */
export function footageProgress(rows: readonly { recorded: boolean }[]): Progress {
  const total = rows.length;
  const recorded = rows.filter((r) => r.recorded).length;
  return { recorded, total, percent: total === 0 ? 0 : Math.round((recorded / total) * 100) };
}
