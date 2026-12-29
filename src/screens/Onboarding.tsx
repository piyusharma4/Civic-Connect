import React, { useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, Eye } from 'lucide-react';
import { useT } from '../lib/i18n';
import { OTHER_SECTOR, SECTORS } from '../lib/noida';
import { useStore } from '../lib/store';
import { Logo, PrimaryButton } from '../ui/bits';
import { cn } from '../lib/utils';

export const Onboarding: React.FC = () => {
  const { state, setLang, onboard, mode } = useStore();
  const [busy, setBusy] = useState(false);
  const { t } = useT();
  const [name, setName] = useState('');
  const [sector, setSector] = useState(state.user.sectorId);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-card">
      <div className="safe-top bg-brand-600 px-6 pb-8 pt-6 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo size={34} />
            <span className="text-[17px] font-bold tracking-tight">Civic Connect</span>
          </div>
          <div className="flex rounded-full bg-white/15 p-0.5 text-xs font-semibold">
            {(['en', 'hi'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={cn('rounded-full px-3 py-1.5', state.lang === l ? 'bg-white text-brand-700' : 'text-white/85')}
              >
                {l === 'en' ? 'English' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>
        <h1 className="mt-9 text-[28px] font-extrabold leading-[1.15] tracking-tight">{t('ob_title')}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/85">{t('ob_sub')}</p>
        <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-white/90">
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5"><Camera className="h-3.5 w-3.5" />{t('nav_report')}</span>
          <ArrowRight className="h-3.5 w-3.5 opacity-60" />
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5"><Eye className="h-3.5 w-3.5" />{t('st_fix_submitted')}</span>
          <ArrowRight className="h-3.5 w-3.5 opacity-60" />
          <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1.5"><CheckCircle2 className="h-3.5 w-3.5" />{t('st_resolved')}</span>
        </div>
      </div>

      <form
        className="flex flex-1 flex-col gap-5 px-6 py-6"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || busy) return;
          setBusy(true);
          await onboard(name, sector);
          setBusy(false);
        }}
      >
        <label className="block">
          <span className="text-sm font-semibold text-ink">{t('ob_name')}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('ob_name_ph')}
            autoComplete="name"
            maxLength={40}
            className="mt-2 h-12 w-full rounded-xl border border-line bg-paper px-4 text-[15px] outline-none focus:border-brand-600 focus:bg-card"
          />
        </label>

        <div>
          <span className="text-sm font-semibold text-ink">{t('ob_sector')}</span>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {SECTORS.map((s) => (
              <button
                type="button"
                key={s.id}
                onClick={() => setSector(s.id)}
                className={cn(
                  'h-11 rounded-xl border text-sm font-semibold transition',
                  sector === s.id ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-card text-ink',
                )}
              >
                {s.id}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSector(OTHER_SECTOR.id)}
              className={cn(
                'col-span-4 h-11 rounded-xl border text-sm font-semibold transition',
                sector === OTHER_SECTOR.id ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-card text-ink',
              )}
            >
              {OTHER_SECTOR.name}
            </button>
          </div>
        </div>

        <div className="mt-auto pt-2">
          <PrimaryButton type="submit" disabled={!name.trim() || busy}>
            {t('ob_start')}
            <ArrowRight className="h-4 w-4" />
          </PrimaryButton>
          <p className="mt-3 text-center text-xs text-faint">{t(mode === 'live' ? 'ob_public' : 'ob_note')}</p>
        </div>
      </form>
    </div>
  );
};
