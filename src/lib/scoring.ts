import { categoryById, SECTORS, slaOf } from './noida';
import type { Issue, Role } from './types';

export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';

export interface SectorScore {
  sectorId: string;
  total: number;
  resolved: number;
  open: number;
  overdue: number;
  onTime: number;
  reopened: number;
  medianDays: number | null;
  /** Points out of 45 / 25 / 15 / 15. */
  parts: { resolution: number; speed: number; backlog: number; community: number };
  score: number;
  grade: Grade;
}

const DAY = 86400000;

export const gradeOf = (score: number): Grade =>
  score >= 80 ? 'A' : score >= 65 ? 'B' : score >= 50 ? 'C' : score >= 35 ? 'D' : 'E';

/**
 * Sector score, 0–100:
 *   45  share of reports that reached a *confirmed* fix
 *   25  share of those fixes that landed inside the target time
 *   15  how little of the open backlog is overdue
 *   15  citizen participation ("I see this too" + fix confirmations per report)
 *   −3  for each fix that had to be reopened (max −12)
 */
export function scoreSector(sectorId: string, issues: Issue[], now = Date.now()): SectorScore {
  const list = issues.filter((i) => i.sectorId === sectorId);
  const total = list.length;
  const resolvedList = list.filter((i) => i.status === 'resolved');
  const openList = list.filter((i) => i.status !== 'resolved');
  const overdue = openList.filter((i) => slaOf(i, now).level > 0).length;
  const onTime = resolvedList.filter((i) => slaOf(i, now).level === 0).length;
  const reopened = list.reduce((n, i) => n + i.reopenCount, 0);

  const days = resolvedList
    .map((i) => ((i.resolvedAt ?? now) - i.createdAt) / DAY)
    .sort((a, b) => a - b);
  const medianDays = days.length ? days[Math.floor(days.length / 2)] : null;

  const engagement = total
    ? list.reduce((n, i) => n + i.seenBy.length + (i.fix?.confirms.length ?? 0), 0) / total
    : 0;

  const parts = {
    resolution: total ? 45 * (resolvedList.length / total) : 0,
    speed: resolvedList.length ? 25 * (onTime / resolvedList.length) : 0,
    backlog: total ? 15 * (openList.length ? 1 - overdue / openList.length : 1) : 0,
    community: 15 * Math.min(1, engagement / 8),
  };
  const raw = parts.resolution + parts.speed + parts.backlog + parts.community - Math.min(12, reopened * 3);
  const score = Math.max(0, Math.round(raw));

  return {
    sectorId,
    total,
    resolved: resolvedList.length,
    open: openList.length,
    overdue,
    onTime,
    reopened,
    medianDays,
    parts,
    score,
    grade: gradeOf(score),
  };
}

export const allSectorScores = (issues: Issue[], now = Date.now()) =>
  SECTORS.map((s) => scoreSector(s.id, issues, now)).sort((a, b) => b.score - a.score);

export function fixerSplit(issues: Issue[]): Record<Role, number> {
  const out: Record<Role, number> = { authority: 0, ngo: 0, citizen: 0 };
  for (const i of issues) if (i.status === 'resolved' && i.fix) out[i.fix.by.role]++;
  return out;
}

export interface Person {
  id: string;
  name: string;
  role: Role;
  reports: number;
  fixes: number;
  points: number;
}

/** Leaderboard built from visible activity: 10 per report, 50 per confirmed fix. */
export function people(issues: Issue[]): Person[] {
  const map = new Map<string, Person>();
  const get = (id: string, name: string, role: Role) => {
    let p = map.get(id);
    if (!p) map.set(id, (p = { id, name, role, reports: 0, fixes: 0, points: 0 }));
    return p;
  };
  for (const i of issues) {
    const rep = get(i.reporter.id, i.reporter.name, i.reporter.role);
    rep.reports++;
    rep.points += 10;
    if (i.status === 'resolved' && i.fix && i.fix.by.role !== 'authority') {
      const f = get(i.fix.by.id, i.fix.by.name, i.fix.by.role);
      f.fixes++;
      f.points += 50;
    }
  }
  return [...map.values()].sort((a, b) => b.points - a.points);
}

export const deptOf = (i: Issue) => categoryById(i.category).dept;
