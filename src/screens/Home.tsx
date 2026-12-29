import React, { useMemo, useState } from 'react';
import { MapPin, RefreshCw } from 'lucide-react';
import { nextStep } from '../lib/channels';
import { useT } from '../lib/i18n';
import { sectorName } from '../lib/noida';
import { sectorStats } from '../lib/scoring';
import { useStore } from '../lib/store';
import type { Issue } from '../lib/types';
import { IssueRow } from '../ui/bits';
import { cn } from '../lib/utils';

type Filter = 'sector' | 'all' | 'mine' | 'fixed';

export const Home: React.FC<{ onOpen: (id: string) => void }> = ({ onOpen }) => {
  const { settings, issues, mode, retry, isMine, who } = useStore();
  const { t, lang } = useT();
  const [filter, setFilter] = useState<Filter>('sector');
  const stats = useMemo(() => sectorStats(settings.sectorId, issues), [settings.sectorId, issues]);

  // What this person can move forward today.
  const todo: { issue: Issue; hint: string }[] = [];
  for (const issue of issues) {
    const me = who(issue.id).id;
    const step = nextStep(issue, me);
    const filedByMe = issue.filings.some((f) => f.by === me);
    if (step?.kind === 'file' && isMine(issue.reporterId)) todo.push({ issue, hint: t('todo_file') });
    else if (step && (step.kind === 'reminder' || step.kind === 'escalation') && filedByMe)
      todo.push({ issue, hint: t(step.kind === 'reminder' ? 'todo_reminder' : 'todo_escalation') });
    else if (
      issue.status === 'fix_submitted' && issue.fix && issue.fix.byId !== me &&
      !issue.fix.confirms.includes(me) && !issue.fix.rejects.includes(me) &&
      (isMine(issue.reporterId) || issue.sectorId === settings.sectorId)
    )
      todo.push({ issue, hint: t('todo_check') });
  }

  const list = issues.filter((i) =>
    filter === 'sector'
      ? i.sectorId === settings.sectorId && i.status !== 'resolved'
      : filter === 'mine'
        ? isMine(i.reporterId)
        : filter === 'fixed'
          ? i.status === 'resolved'
          : i.status !== 'resolved',
  );

  const filters: { id: Filter; label: string }[] = [
    { id: 'sector', label: t('f_sector') },
    { id: 'all', label: t('f_all') },
    { id: 'mine', label: t('f_mine') },
    { id: 'fixed', label: t('fixed') },
  ];

  return (
    <div className="pb-6">
      <header className="safe-top bg-card px-4 pb-4 pt-4">
        <h1 className="truncate text-[22px] font-extrabold tracking-tight">{t('hello', { name: settings.name.split(' ')[0] })}</h1>
        <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
          <MapPin className="h-3.5 w-3.5" />
          {sectorName(settings.sectorId, lang)}, Noida
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-brand-900 p-4 text-white">
          <Stat n={stats.open} label={t('open')} />
          <Stat n={stats.filed} label={t('filed')} />
          <Stat n={stats.fixed} label={t('fixed')} />
        </div>
        {mode !== 'shared' && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-open-bg px-3 py-2.5 text-[13px] text-ink">
            <p className="flex-1">{t(mode === 'local' ? 'mode_local' : 'mode_connecting')}</p>
            {mode === 'local' && (
              <button onClick={retry} className="flex shrink-0 items-center gap-1 font-bold text-open">
                <RefreshCw className="h-3.5 w-3.5" />
                {t('retry')}
              </button>
            )}
          </div>
        )}
      </header>

      {todo.length > 0 && (
        <section className="mt-5 px-4">
          <h2 className="text-[15px] font-bold">{t('todo_h')}</h2>
          <div className="mt-2.5 space-y-2.5">
            {todo.slice(0, 4).map((x) => (
              <IssueRow key={x.issue.id} issue={x.issue} hint={x.hint} onClick={() => onOpen(x.issue.id)} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-5 px-4">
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
          {list.slice(0, 40).map((i) => (
            <IssueRow key={i.id} issue={i} onClick={() => onOpen(i.id)} />
          ))}
          {list.length === 0 && <p className="py-12 text-center text-sm text-faint">{t('empty')}</p>}
        </div>
      </section>
    </div>
  );
};

const Stat: React.FC<{ n: number; label: string }> = ({ n, label }) => (
  <div className="text-center">
    <p className="text-2xl font-extrabold leading-none">{n}</p>
    <p className="mt-1 text-[11px] text-white/65">{label}</p>
  </div>
);
