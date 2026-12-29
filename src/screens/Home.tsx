import React, { useMemo, useState } from 'react';
import { ChevronRight, Eye, MapPin } from 'lucide-react';
import { useT } from '../lib/i18n';
import { isOverdue, sectorById, slaOf } from '../lib/noida';
import { isMine, mayVote, useStore } from '../lib/store';
import type { Issue } from '../lib/types';
import { IssueRow, Photo } from '../ui/bits';
import { cn } from '../lib/utils';

type Filter = 'mine' | 'all' | 'overdue' | 'fixed';

export const GRADE_COLOR: Record<string, string> = { A: '#0e7c66', B: '#4d7c0f', C: '#c26a05', D: '#c2410c', E: '#c8331f', '-': '#5e6b67' };

export const Home: React.FC<{ onOpen: (id: string) => void; onScores: () => void }> = ({ onOpen, onScores }) => {
  const { state, me, scores } = useStore();
  const { t } = useT();
  const { user, issues } = state;
  const responder = user.role !== 'citizen';
  const [filter, setFilter] = useState<Filter>(responder ? 'overdue' : 'mine');

  const sector = sectorById(user.sectorId);
  const score = scores.sectors.find((s) => s.sectorId === user.sectorId);

  // Fixes waiting for an independent check — the step that makes "resolved" mean something.
  const toCheck = useMemo(
    () =>
      issues
        .filter((i) => i.status === 'fix_submitted' && i.fix && i.fix.by.id !== me.id && mayVote(i, me) && !i.fix.confirms.includes(me.id) && !i.fix.rejects.includes(me.id))
        .sort((a, b) => Number(isMine(b.reporter.id)) - Number(isMine(a.reporter.id)) || Number(b.sectorId === user.sectorId) - Number(a.sectorId === user.sectorId))
        .slice(0, 6),
    [issues, me, user.sectorId],
  );

  const list = useMemo(() => {
    let out: Issue[];
    if (filter === 'mine') out = issues.filter((i) => i.sectorId === user.sectorId && i.status !== 'resolved');
    else if (filter === 'overdue') out = issues.filter((i) => isOverdue(i)).sort((a, b) => slaOf(b).overdueDays - slaOf(a).overdueDays);
    else if (filter === 'fixed') out = issues.filter((i) => i.status === 'resolved').sort((a, b) => (b.resolvedAt ?? 0) - (a.resolvedAt ?? 0));
    else out = issues.filter((i) => i.status !== 'resolved');
    return out.slice(0, 40);
  }, [issues, filter, user.sectorId]);

  const filters: { id: Filter; label: string }[] = [
    { id: 'mine', label: t('f_mine') },
    { id: 'all', label: t('f_all') },
    { id: 'overdue', label: t('overdue') },
    { id: 'fixed', label: t('fixed') },
  ];

  return (
    <div className="pb-6">
      <header className="safe-top bg-card px-4 pb-4 pt-4">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-extrabold tracking-tight">{t('hello', { name: user.name.split(' ')[0] })}</h1>
            <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
              <MapPin className="h-3.5 w-3.5" />
              {sector.name}, Noida
            </p>
          </div>
          {responder && (
            <span className="shrink-0 rounded-full bg-work-bg px-2.5 py-1 text-[11px] font-semibold text-work">
              {t('acting_as', { role: t(user.role === 'ngo' ? 'role_ngo' : 'role_authority') })}
            </span>
          )}
        </div>

        <button onClick={onScores} className="mt-4 flex w-full items-center gap-4 rounded-2xl bg-brand-900 p-4 text-left text-white">
          <div
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white"
            style={{ color: GRADE_COLOR[score?.grade ?? '-'] }}
          >
            <span className="text-[26px] font-extrabold leading-none">{score?.grade ? score.score : '–'}</span>
            <span className="mt-0.5 text-[10px] font-bold tracking-wide">{score?.grade ? `GRADE ${score.grade}` : ''}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white/65">{score?.grade ? t('sector_score') : t('no_grade')} · {sector.name}</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <Stat n={score?.open ?? 0} label={t('open')} />
              <Stat n={score?.resolved ?? 0} label={t('fixed')} />
              <Stat n={score?.overdue ?? 0} label={t('overdue')} warn={!!score?.overdue} />
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-white/50" />
        </button>
      </header>

      {toCheck.length > 0 && (
        <section className="mt-5">
          <div className="px-4">
            <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-ink">
              <Eye className="h-4 w-4 text-check" />
              {t('confirm_strip')}
            </h2>
            <p className="text-xs text-muted">{t('confirm_strip_sub')}</p>
          </div>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-4">
            {toCheck.map((i) => (
              <button
                key={i.id}
                onClick={() => onOpen(i.id)}
                className="w-[168px] shrink-0 overflow-hidden rounded-2xl border border-check/20 bg-card text-left"
              >
                <Photo src={i.fix?.photo ?? i.photo} category={i.category} className="h-24 w-full" />
                <div className="p-2.5">
                  <p className="truncate text-[13px] font-semibold">{i.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">{sectorById(i.sectorId).name}</p>
                  <p className="mt-1.5 text-[11px] font-semibold text-check">{t('st_fix_submitted')} →</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5 px-4">
        {responder && (
          <div className="mb-3">
            <h2 className="text-[15px] font-bold">{t('queue')}</h2>
            <p className="text-xs text-muted">{t('queue_sub')}</p>
          </div>
        )}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                'h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition',
                filter === f.id ? 'border-ink bg-ink text-white' : 'border-line bg-card text-muted',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-3 space-y-2.5">
          {list.map((i) => (
            <IssueRow key={i.id} issue={i} onClick={() => onOpen(i.id)} />
          ))}
          {list.length === 0 && <p className="py-12 text-center text-sm text-faint">{t('empty')}</p>}
        </div>
      </section>
    </div>
  );
};

const Stat: React.FC<{ n: number; label: string; warn?: boolean }> = ({ n, label, warn }) => (
  <div>
    <p className={cn('text-lg font-bold leading-none', warn && 'text-[#ffb4a6]')}>{n}</p>
    <p className="mt-1 text-[11px] text-white/60">{label}</p>
  </div>
);
