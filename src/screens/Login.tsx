import React, { useState } from 'react';
import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { useT } from '../lib/i18n';
import { errorKey, supabase } from '../lib/live';
import { useStore } from '../lib/store';
import { Logo, PrimaryButton } from '../ui/bits';
import { cn } from '../lib/utils';
import { Legal } from './Legal';

// Email codes need a mail service set up in Supabase, so they stay off until that is done.
const EMAIL_LOGIN = import.meta.env.VITE_EMAIL_LOGIN === 'true';

export const Login: React.FC = () => {
  const { state, setLang, live } = useStore();
  const { t } = useT();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [legal, setLegal] = useState(false);

  const run = async (work: () => Promise<{ error: Error | null }>, onError?: 'e_code') => {
    setBusy(true);
    const { error } = await work().catch((error: Error) => ({ error }));
    setBusy(false);
    if (error) live?.notify(onError && errorKey(error) !== 'e_offline' ? onError : errorKey(error));
    return !error;
  };

  const google = () =>
    run(() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/` } }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sent) await run(() => supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' }), 'e_code');
    else if (await run(() => supabase.auth.signInWithOtp({ email: email.trim() }))) setSent(true);
  };

  const field = 'h-12 w-full rounded-xl border border-line bg-paper px-4 text-[15px] outline-none focus:border-brand-600 focus:bg-card';

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-card">
      <div className="safe-top bg-brand-600 px-6 pb-10 pt-6 text-white">
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo size={34} />
            <span className="text-[17px] font-bold tracking-tight">Civic Connect</span>
          </div>
          <div className="flex rounded-full bg-white/15 p-0.5 text-xs font-semibold">
            {(['en', 'hi'] as const).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={cn('rounded-full px-3 py-1.5', state.lang === l ? 'bg-white text-brand-700' : 'text-white/85')}>
                {l === 'en' ? 'English' : 'हिंदी'}
              </button>
            ))}
          </div>
        </div>
        <h1 className="mt-9 text-[28px] font-extrabold leading-[1.15] tracking-tight">{t('tagline')}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-white/85">{t('ob_sub')}</p>
      </div>

      <div className="flex flex-1 flex-col gap-4 px-6 py-7">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">{t('li_title')}</h2>
          <p className="mt-1 text-sm text-muted">{t('li_sub')}</p>
        </div>
        <PrimaryButton onClick={google} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t('li_google')}
          <ArrowRight className="h-4 w-4" />
        </PrimaryButton>
        {EMAIL_LOGIN && (
          <form onSubmit={submit} className="space-y-3 border-t border-line pt-5">
            <input type="email" required value={email} disabled={sent} onChange={(e) => setEmail(e.target.value)} placeholder={t('li_email')} aria-label={t('li_email')} autoComplete="email" className={field} />
            {sent && (
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('li_code')} aria-label={t('li_code')} inputMode="numeric" autoComplete="one-time-code" maxLength={10} required autoFocus className={field} />
            )}
            <PrimaryButton type="submit" tone="plain" disabled={busy}>
              <Mail className="h-4 w-4" />
              {t(sent ? 'li_verify' : 'li_send')}
            </PrimaryButton>
          </form>
        )}
        <p className="mt-auto pt-4 text-center text-xs text-muted">
          {t('li_legal')}{' '}
          <button onClick={() => setLegal(true)} className="font-semibold text-brand-700 underline underline-offset-2">
            {t('legal')}
          </button>
        </p>
      </div>
      {legal && <Legal onClose={() => setLegal(false)} />}
    </div>
  );
};
