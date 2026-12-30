import React, { useState } from 'react';
import { Award, Building2, HeartHandshake, Info, RotateCcw, User } from 'lucide-react';
import { useT, type Key } from '../lib/i18n';
import { OTHER_SECTOR, SECTORS, sectorById } from '../lib/noida';
import { isMine, POINTS, useStore } from '../lib/store';
import type { Role } from '../lib/types';
import { IssueRow, PrimaryButton } from '../ui/bits';
import { cn } from '../lib/utils';
import { Legal } from './Legal';
import { Moderation } from './Moderation';

const ROLES: { id: Role; key: Key; icon: React.ElementType }[] = [
  { id: 'citizen', key: 'role_citizen', icon: User },
  { id: 'ngo', key: 'role_ngo', icon: HeartHandshake },
  { id: 'authority', key: 'role_authority', icon: Building2 },
];

export const Me: React.FC<{ onOpen: (id: string) => void }> = ({ onOpen }) => {
  const { state, setLang, setRole, updateUser, resetDemo, live } = useStore();
  const [sheet, setSheet] = useState<'legal' | 'mod' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { t } = useT();
  const { user } = state;
  const [confirmReset, setConfirmReset] = useState(false);
  const mine = state.issues.filter((i) => isMine(i.reporter.id));

  const earn: [Key, number][] = [
    ['earn_report', POINTS.report],
    ['earn_seen', POINTS.seen],
    ['earn_vote', POINTS.vote],
    ['earn_fix', POINTS.fix],
  ];

  return (
    <div className="pb-8">
      <header className="safe-top bg-card px-4 pb-5 pt-5">
        <div className="flex items-center gap-3.5">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-xl font-extrabold text-white">
            {user.name.trim().charAt(0).toUpperCase() || 'C'}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-extrabold tracking-tight">{user.name}</h1>
            <p className="text-sm text-muted">{sectorById(user.sectorId).name}, Noida</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-open-bg p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-open">
              <Award className="h-3.5 w-3.5" />
              {t('my_points')}
            </p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{user.points}</p>
          </div>
          <div className="rounded-2xl bg-brand-50 p-3.5">
            <p className="text-xs font-semibold text-brand-700">{t('my_reports')}</p>
            <p className="mt-1 text-2xl font-extrabold text-ink">{mine.length}</p>
          </div>
        </div>
      </header>

      <div className="space-y-6 px-4 pt-5">
        <section>
          <h2 className="text-[15px] font-bold">{t('my_reports')}</h2>
          <div className="mt-2.5 space-y-2.5">
            {mine.map((i) => (
              <IssueRow key={i.id} issue={i} onClick={() => onOpen(i.id)} />
            ))}
            {mine.length === 0 && <p className="rounded-2xl border border-dashed border-line py-8 text-center text-sm text-faint">{t('no_reports')}</p>}
          </div>
        </section>

        <section>
          <h2 className="text-[15px] font-bold">{t('earn_h')}</h2>
          <div className="mt-2.5 divide-y divide-line rounded-2xl border border-line bg-card">
            {earn.map(([key, pts]) => (
              <div key={key} className="flex items-center justify-between px-3.5 py-3">
                <span className="text-sm text-ink">{t(key)}</span>
                <span className="text-sm font-bold text-open">+{pts}</span>
              </div>
            ))}
          </div>
        </section>

        {!live && <section>
          <h2 className="text-[15px] font-bold">{t('demo_role')}</h2>
          <p className="mt-0.5 text-xs text-muted">{t('demo_role_sub')}</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {ROLES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRole(r.id)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-2xl border-2 bg-card px-1 py-3 text-center transition',
                  user.role === r.id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line text-muted',
                )}
              >
                <r.icon className="h-5 w-5" />
                <span className="text-xs font-semibold leading-tight">{t(r.key)}</span>
              </button>
            ))}
          </div>
        </section>}

        <section className="grid grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-[13px] font-bold">{t('language')}</span>
            <select
              value={state.lang}
              onChange={(e) => setLang(e.target.value as 'en' | 'hi')}
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-semibold outline-none"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी</option>
            </select>
          </label>
          <label className="block">
            <span className="text-[13px] font-bold">{t('your_sector')}</span>
            <select
              value={user.sectorId}
              onChange={(e) => updateUser({ sectorId: e.target.value })}
              className="mt-1.5 h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-semibold outline-none"
            >
              {[...SECTORS, OTHER_SECTOR].map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="flex gap-2.5 rounded-2xl bg-card p-3.5 ring-1 ring-line">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-faint" />
          <p className="text-[13px] leading-relaxed text-muted">{t(live ? 'about_live' : 'about_demo')}</p>
        </section>

        {live ? (
          <section className="space-y-2">
            {live.isAdmin && <PrimaryButton onClick={() => setSheet('mod')}>{t('mod_title')}</PrimaryButton>}
            <PrimaryButton tone="plain" onClick={() => setSheet('legal')}>{t('legal')}</PrimaryButton>
            <PrimaryButton tone="plain" onClick={live.signOut}>{t('sign_out')}</PrimaryButton>
            {deleting ? (
              <div className="rounded-2xl border border-late/25 bg-late-bg p-3.5">
                <p className="text-sm">{t('del_account_s')}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <PrimaryButton tone="plain" onClick={() => setDeleting(false)}>{t('cancel')}</PrimaryButton>
                  <PrimaryButton tone="danger" onClick={live.deleteAccount}>{t('delete')}</PrimaryButton>
                </div>
              </div>
            ) : (
              <button onClick={() => setDeleting(true)} className="h-11 w-full text-sm font-semibold text-late">{t('del_account')}</button>
            )}
          </section>
        ) : confirmReset ? (
          <div className="rounded-2xl border border-late/25 bg-late-bg p-3.5">
            <p className="text-sm text-ink">{t('reset_confirm')}</p>
            <div className="mt-3 flex gap-2">
              <button onClick={() => setConfirmReset(false)} className="h-10 flex-1 rounded-xl border border-line bg-card text-sm font-semibold">
                {t('cancel')}
              </button>
              <button
                onClick={() => {
                  resetDemo();
                  setConfirmReset(false);
                }}
                className="h-10 flex-1 rounded-xl bg-late text-sm font-semibold text-white"
              >
                {t('reset')}
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmReset(true)} className="flex h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-late">
            <RotateCcw className="h-4 w-4" />
            {t('reset')}
          </button>
        )}
      </div>
      {sheet && (
        <div className="absolute inset-0 z-30">
          {sheet === 'legal' ? <Legal onClose={() => setSheet(null)} /> : live && <Moderation live={live} onClose={() => setSheet(null)} onOpen={onOpen} />}
        </div>
      )}
    </div>
  );
};
