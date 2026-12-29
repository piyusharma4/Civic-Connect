import React from 'react';
import { Info } from 'lucide-react';
import { useT } from '../lib/i18n';
import { sectorName } from '../lib/noida';
import { allSectorStats } from '../lib/scoring';
import { useStore } from '../lib/store';
import { cn } from '../lib/utils';

export const Sectors: React.FC = () => {
  const { issues, settings } = useStore();
  const { t, lang } = useT();
  const rows = allSectorStats(issues);

  return (
    <div className="pb-6">
      <header className="safe-top bg-card px-4 pb-4 pt-4">
        <h1 className="text-[22px] font-extrabold tracking-tight">{t('sc_title')}</h1>
        <p className="mt-0.5 text-sm text-muted">{t('sc_sub')}</p>
      </header>

      <div className="mt-3 space-y-2 px-4">
        {rows.map((s) => (
          <div
            key={s.sectorId}
            className={cn('rounded-2xl border bg-card p-3.5', s.sectorId === settings.sectorId ? 'border-brand-600' : 'border-line')}
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[15px] font-bold">{sectorName(s.sectorId, lang)}</p>
              <p className="text-xs text-muted">{t('reports_n', { n: s.total })}</p>
            </div>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-line">
              <div className="bg-brand-600" style={{ width: `${(s.fixed / s.total) * 100}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted">
              {t('filed')}: <b className="text-ink">{s.filed}</b> · {t('fixed')}: <b className="text-ink">{s.fixed}</b> ·{' '}
              {t('overdue')}: <b className={s.overdue ? 'text-late' : 'text-ink'}>{s.overdue}</b>
            </p>
            {s.medianDays !== null && <p className="mt-1 text-xs text-muted">{t('median', { n: Math.max(1, Math.round(s.medianDays)) })}</p>}
          </div>
        ))}
        {rows.length === 0 && <p className="py-12 text-center text-sm text-faint">{t('sc_empty')}</p>}
        <div className="mt-4 flex gap-2.5 rounded-2xl bg-brand-50 p-3.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
          <p className="text-[13px] leading-relaxed text-brand-900/80">{t('sc_note')}</p>
        </div>
      </div>
    </div>
  );
};
