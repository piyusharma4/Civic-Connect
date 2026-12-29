import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useT } from '../lib/i18n';
import { isSector } from '../lib/noida';
import { useStore } from '../lib/store';
import { Logo, PrimaryButton } from '../ui/bits';
import { cn } from '../lib/utils';

export const Onboarding: React.FC = () => {
  const { settings, update } = useStore();
  const { t } = useT();
  const [name, setName] = useState('');
  const [sector, setSector] = useState('');
  const valid = !!name.trim() && isSector(sector);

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
                onClick={() => update({ lang: l })}
                className={cn('rounded-full px-3 py-1.5', settings.lang === l ? 'bg-white text-brand-700' : 'text-white/85')}
              >
                {l === 'en' ? 'English' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>
        <h1 className="mt-9 text-[28px] font-extrabold leading-[1.15] tracking-tight">{t('ob_title')}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/85">{t('ob_sub')}</p>
      </div>

      <form
        className="flex flex-1 flex-col gap-5 px-6 py-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) update({ name: name.trim(), sectorId: String(+sector), onboarded: true });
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

        <label className="block">
          <span className="text-sm font-semibold text-ink">{t('ob_sector')}</span>
          <input
            value={sector}
            onChange={(e) => setSector(e.target.value.replace(/\D/g, '').slice(0, 3))}
            inputMode="numeric"
            placeholder={t('ob_sector_ph')}
            className="mt-2 h-12 w-full rounded-xl border border-line bg-paper px-4 text-[15px] outline-none focus:border-brand-600 focus:bg-card"
          />
        </label>

        <div className="mt-auto pt-2">
          <PrimaryButton type="submit" disabled={!valid}>
            {t('ob_start')}
            <ArrowRight className="h-4 w-4" />
          </PrimaryButton>
          <p className="mt-3 text-center text-xs text-faint">{t('ob_note')}</p>
        </div>
      </form>
    </div>
  );
};
