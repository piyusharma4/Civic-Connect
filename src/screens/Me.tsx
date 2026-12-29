import React, { useState } from 'react';
import { Info, Trash2 } from 'lucide-react';
import { useT } from '../lib/i18n';
import { isSector, sectorName } from '../lib/noida';
import { useStore } from '../lib/store';
import { IssueRow } from '../ui/bits';

export const Me: React.FC<{ onOpen: (id: string) => void }> = ({ onOpen }) => {
  const { settings, issues, update, remove, isMine } = useStore();
  const { t, lang } = useT();
  const [confirming, setConfirming] = useState(false);
  const [sector, setSector] = useState(settings.sectorId);
  const mine = issues.filter((i) => isMine(i.reporterId));

  return (
    <div className="pb-8">
      <header className="safe-top bg-card px-4 pb-5 pt-5">
        <h1 className="truncate text-xl font-extrabold tracking-tight">{settings.name}</h1>
        <p className="text-sm text-muted">{sectorName(settings.sectorId, lang)}, Noida</p>
      </header>

      <div className="space-y-6 px-4 pt-5">
        <section className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-[13px] font-bold">{t('language')}</span>
            <select
              value={settings.lang}
              onChange={(e) => update({ lang: e.target.value as 'en' | 'hi' })}
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-semibold outline-none"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-bold">{t('ob_sector')}</span>
            <input
              value={sector}
              inputMode="numeric"
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, '').slice(0, 3);
                setSector(v);
                if (isSector(v)) update({ sectorId: String(+v) });
              }}
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-semibold outline-none"
            />
          </label>
        </section>

        <section>
          <h2 className="text-[15px] font-bold">{t('my_reports')}</h2>
          <div className="mt-2.5 space-y-2.5">
            {mine.map((i) => (
              <IssueRow key={i.id} issue={i} onClick={() => onOpen(i.id)} />
            ))}
            {mine.length === 0 && <p className="rounded-2xl border border-dashed border-line py-8 text-center text-sm text-faint">{t('no_reports')}</p>}
          </div>
        </section>

        <section className="rounded-2xl bg-card p-3.5 ring-1 ring-line">
          <h2 className="flex items-center gap-2 text-[15px] font-bold">
            <Info className="h-4 w-4 text-faint" />
            {t('privacy_h')}
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{t('privacy')}</p>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">{t('independent')}</p>
        </section>

        {mine.length > 0 &&
          (confirming ? (
            <div className="rounded-2xl border border-late/25 bg-late-bg p-3.5">
              <p className="text-sm text-ink">{t('delete_all_confirm')}</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setConfirming(false)} className="h-10 flex-1 rounded-xl border border-line bg-card text-sm font-semibold">
                  {t('cancel')}
                </button>
                <button
                  onClick={async () => {
                    setConfirming(false);
                    for (const i of mine) await remove(i.id);
                  }}
                  className="h-10 flex-1 rounded-xl bg-late text-sm font-semibold text-white"
                >
                  {t('delete_yes')}
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setConfirming(true)} className="flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-late">
              <Trash2 className="h-4 w-4" />
              {t('delete_all')}
            </button>
          ))}
      </div>
    </div>
  );
};
