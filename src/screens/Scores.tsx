import React, { useMemo, useState } from 'react';
import { Building2, ChevronDown, HeartHandshake, Info, User } from 'lucide-react';
import { useT } from '../lib/i18n';
import { sectorById } from '../lib/noida';
import { allSectorScores, fixerSplit, people, type SectorScore } from '../lib/scoring';
import { useStore } from '../lib/store';
import { cn } from '../lib/utils';
import { GRADE_COLOR } from './Home';

export const Scores: React.FC = () => {
  const { state } = useStore();
  const { t } = useT();
  const [tab, setTab] = useState<'sectors' | 'people'>('sectors');
  const [open, setOpen] = useState<string | null>(state.user.sectorId);

  const scores = useMemo(() => allSectorScores(state.issues), [state.issues]);
  const split = useMemo(() => fixerSplit(state.issues), [state.issues]);
  const splitTotal = Math.max(1, split.authority + split.ngo + split.citizen);

  const ranking = useMemo(() => {
    const list = people(state.issues).filter((p) => !p.id.startsWith('me'));
    const mine = state.issues.filter((i) => i.reporter.id.startsWith('me')).length;
    const you = { id: 'me', name: state.user.name, role: 'citizen' as const, reports: mine, fixes: 0, points: state.user.points };
    return [...list, you].sort((a, b) => b.points - a.points).slice(0, 15);
  }, [state.issues, state.user]);

  const parts: { key: 'authority' | 'ngo' | 'citizen'; label: string; color: string; icon: React.ElementType }[] = [
    { key: 'authority', label: t('r_authority'), color: '#2158d0', icon: Building2 },
    { key: 'ngo', label: t('r_ngo'), color: '#0e7c66', icon: HeartHandshake },
    { key: 'citizen', label: t('r_citizen'), color: '#c26a05', icon: User },
  ];

  return (
    <div className="pb-6">
      <header className="safe-top bg-card px-4 pb-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-extrabold tracking-tight">{t('sc_title')}</h1>
            <p className="mt-0.5 text-sm text-muted">{t('sc_sub')}</p>
          </div>
          <span className="shrink-0 rounded-full bg-paper px-2.5 py-1 text-[11px] font-semibold text-faint ring-1 ring-line">{t('sample_data')}</span>
        </div>

        <div className="mt-4 rounded-2xl border border-line p-3.5">
          <p className="text-[13px] font-bold">{t('who_fixed')}</p>
          <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-line">
            {parts.map((p) => (
              <div key={p.key} style={{ width: `${(split[p.key] / splitTotal) * 100}%`, background: p.color }} />
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {parts.map((p) => (
              <div key={p.key} className="flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
                <span className="truncate text-xs text-muted">{p.label}</span>
                <span className="text-xs font-bold text-ink">{split[p.key]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex rounded-xl bg-paper p-1">
          {(['sectors', 'people'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={cn('h-9 flex-1 rounded-lg text-sm font-semibold transition', tab === k ? 'bg-card text-ink shadow-sm' : 'text-muted')}
            >
              {t(k === 'sectors' ? 'tab_sectors' : 'tab_people')}
            </button>
          ))}
        </div>
      </header>

      {tab === 'sectors' ? (
        <div className="mt-3 space-y-2 px-4">
          {scores.map((s, idx) => (
            <SectorRow
              key={s.sectorId}
              s={s}
              rank={idx + 1}
              mine={s.sectorId === state.user.sectorId}
              open={open === s.sectorId}
              onToggle={() => setOpen(open === s.sectorId ? null : s.sectorId)}
            />
          ))}
          <div className="mt-4 flex gap-2.5 rounded-2xl bg-brand-50 p-3.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
            <div>
              <p className="text-[13px] font-bold text-brand-900">{t('how_scored')}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-brand-900/75">{t('sc_note')}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-2 px-4">
          {ranking.map((p, idx) => {
            const you = p.id === 'me';
            const Icon = p.role === 'ngo' ? HeartHandshake : User;
            return (
              <div key={p.id} className={cn('flex items-center gap-3 rounded-2xl border bg-card p-3', you ? 'border-brand-600' : 'border-line')}>
                <span className="w-5 text-center text-sm font-bold text-faint">{idx + 1}</span>
                <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', p.role === 'ngo' ? 'bg-brand-50 text-brand-700' : 'bg-open-bg text-open')}>
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">
                    {p.name}
                    {you && <span className="ml-1.5 rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{t('you')}</span>}
                  </p>
                  <p className="text-xs text-muted">
                    {t('reports_n', { n: p.reports })}
                    {p.fixes > 0 && ` · ${t('fixes_n', { n: p.fixes })}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base font-extrabold leading-none">{p.points}</p>
                  <p className="mt-0.5 text-[10px] text-faint">{t('points')}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const SectorRow: React.FC<{ s: SectorScore; rank: number; mine: boolean; open: boolean; onToggle: () => void }> = ({
  s, rank, mine, open, onToggle,
}) => {
  const { t } = useT();
  const color = GRADE_COLOR[s.grade];
  const rows: [string, number, number][] = [
    [t('sc_p1'), s.parts.resolution, 45],
    [t('sc_p2'), s.parts.speed, 25],
    [t('sc_p3'), s.parts.backlog, 15],
    [t('sc_p4'), s.parts.community, 15],
  ];
  return (
    <div className={cn('overflow-hidden rounded-2xl border bg-card', mine ? 'border-brand-600' : 'border-line')}>
      <button onClick={onToggle} className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={open}>
        <span className="w-5 text-center text-sm font-bold text-faint">{rank}</span>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold text-white" style={{ background: color }}>
          {s.grade}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold">
            {sectorById(s.sectorId).name}
            {mine && <span className="ml-1.5 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">{t('your_sector')}</span>}
          </p>
          <p className="text-xs text-muted">
            {s.resolved}/{s.total} {t('fixed').toLowerCase()}
            {s.overdue > 0 && <span className="text-late"> · {s.overdue} {t('overdue').toLowerCase()}</span>}
          </p>
        </div>
        <span className="text-xl font-extrabold" style={{ color }}>
          {s.score}
        </span>
        <ChevronDown className={cn('h-4 w-4 text-faint transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-line px-4 py-3.5">
          {rows.map(([label, got, max]) => (
            <div key={label}>
              <div className="flex justify-between text-xs">
                <span className="text-muted">{label}</span>
                <span className="font-semibold text-ink">
                  {Math.round(got)}/{max}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full" style={{ width: `${(got / max) * 100}%`, background: color }} />
              </div>
            </div>
          ))}
          <div className="flex justify-between pt-1 text-xs">
            <span className="text-muted">{t('median')}</span>
            <span className="font-semibold text-ink">{s.medianDays === null ? '—' : t('days_n', { n: Math.max(1, Math.round(s.medianDays)) })}</span>
          </div>
          {s.reopened > 0 && (
            <div className="flex justify-between text-xs">
              <span className="text-muted">{t('reopened_n', { n: s.reopened })}</span>
              <span className="font-semibold text-late">−{Math.min(12, s.reopened * 3)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
