import { slaOf } from './noida';
import type { Issue } from './types';

export interface SectorStats {
  sectorId: string;
  total: number;
  open: number;
  filed: number;
  fixed: number;
  overdue: number;
  medianDays: number | null;
}

const DAY = 86400000;

export function sectorStats(sectorId: string, issues: Issue[], now = Date.now()): SectorStats {
  const list = issues.filter((i) => i.sectorId === sectorId);
  const fixed = list.filter((i) => i.status === 'resolved');
  const days = fixed.map((i) => ((i.resolvedAt ?? now) - i.createdAt) / DAY).sort((a, b) => a - b);
  return {
    sectorId,
    total: list.length,
    open: list.length - fixed.length,
    filed: list.filter((i) => i.filings.length > 0).length,
    fixed: fixed.length,
    overdue: list.filter((i) => i.status !== 'resolved' && slaOf(i, now).late).length,
    medianDays: days.length ? days[Math.floor(days.length / 2)] : null,
  };
}

/** Sectors that have at least one report, most confirmed fixes first. */
export const allSectorStats = (issues: Issue[], now = Date.now()) =>
  [...new Set(issues.map((i) => i.sectorId))]
    .map((s) => sectorStats(s, issues, now))
    .sort((a, b) => b.fixed / b.total - a.fixed / a.total || b.total - a.total);
