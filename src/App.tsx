import React, { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Eye, Home as HomeIcon, Loader2, Map as MapIcon, Plus, Trophy, User } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useT, type Key } from './lib/i18n';
import { useStore } from './lib/store';
import { cn } from './lib/utils';
import { Home } from './screens/Home';
import { IssueDetail } from './screens/IssueDetail';
import { Login } from './screens/Login';
import { MapScreen } from './screens/MapScreen';
import { Me } from './screens/Me';
import { Onboarding } from './screens/Onboarding';
import { Report } from './screens/Report';
import { Scores } from './screens/Scores';
import { Logo, PrimaryButton } from './ui/bits';

type Tab = 'home' | 'map' | 'scores' | 'me';

const TABS: { id: Tab; key: Key; icon: React.ElementType }[] = [
  { id: 'home', key: 'nav_home', icon: HomeIcon },
  { id: 'map', key: 'nav_map', icon: MapIcon },
  { id: 'scores', key: 'nav_scores', icon: Trophy },
  { id: 'me', key: 'nav_me', icon: User },
];

// A shared link opens one report: /?i=<id>. It is parked so it survives the trip through sign-in.
const LINK = 'open-issue';
const linked = new URLSearchParams(location.search).get('i');
if (linked) {
  sessionStorage.setItem(LINK, linked);
  history.replaceState(null, '', location.pathname);
}

export default function App() {
  const { ready, state, mode, live } = useStore();
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);

  const openIssue = (id: string) => {
    setReporting(false);
    setOpenId(id);
    live?.loadIssue(id);
  };

  const usable = ready && state.onboarded && live?.auth !== 'signed_out' && live?.auth !== 'blocked';
  useEffect(() => {
    const id = sessionStorage.getItem(LINK);
    if (!usable || !id) return;
    sessionStorage.removeItem(LINK);
    openIssue(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usable]);

  // Start clean for the next person on a shared phone.
  useEffect(() => {
    if (live?.auth !== 'signed_out') return;
    setOpenId(null);
    setReporting(false);
    setTab('home');
  }, [live?.auth]);

  const notice = live?.notice;
  const clear = live?.notify;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => clear?.(null), 5000);
    return () => clearTimeout(timer);
  }, [notice, clear]);

  return (
    <div className="flex h-full justify-center lg:items-center lg:gap-16 lg:p-8">
      {/* Shown beside the phone frame on a laptop or projector. */}
      <aside className="hidden w-[400px] lg:block">
        <div className="flex items-center gap-3">
          <Logo size={44} />
          <span className="text-2xl font-extrabold tracking-tight">Civic Connect</span>
        </div>
        <h1 className="mt-8 text-[40px] font-extrabold leading-[1.1] tracking-tight">{t('tagline')}</h1>
        <ul className="mt-8 space-y-5">
          {[
            { icon: Camera, h: t('nav_report'), s: t('ob_sub') },
            { icon: Eye, h: t('q_fixed'), s: t('sc_note') },
            { icon: CheckCircle2, h: t('sc_title'), s: t('sc_sub') },
          ].map((x) => (
            <li key={x.h} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                <x.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-bold">{x.h}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted">{x.s}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-xs text-faint">Noida pilot{mode === 'demo' && ` · proof of concept · ${t('sample_data').toLowerCase()}`}</p>
      </aside>

      <div className="relative flex h-full w-full flex-col overflow-clip bg-paper lg:h-[min(880px,100%)] lg:w-[412px] lg:rounded-[2.4rem] lg:border-[10px] lg:border-ink lg:shadow-2xl">
        {!ready ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
        ) : live?.auth === 'signed_out' ? (
          <Login />
        ) : live?.auth === 'blocked' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <h1 className="text-xl font-extrabold">{t('blocked_h')}</h1>
            <p className="text-sm text-muted">{t('blocked_s')}</p>
            <PrimaryButton tone="plain" onClick={live.signOut} className="mt-4">{t('sign_out')}</PrimaryButton>
            <button onClick={live.deleteAccount} className="h-11 text-sm font-semibold text-late">{t('del_account')}</button>
          </div>
        ) : !state.onboarded ? (
          <Onboarding />
        ) : (
          <>
            {live?.offline && <p role="status" className="safe-top bg-ink px-4 py-2 text-center text-xs font-semibold text-white">{t('offline')}</p>}
            <main className={cn('min-h-0 flex-1', tab === 'map' ? 'overflow-hidden' : 'overflow-y-auto')}>
              {tab === 'home' && <Home key={state.user.role} onOpen={openIssue} onScores={() => setTab('scores')} />}
              {tab === 'map' && <MapScreen onOpen={openIssue} />}
              {tab === 'scores' && <Scores />}
              {tab === 'me' && <Me onOpen={openIssue} />}
            </main>

            <nav className="safe-bottom relative z-20 grid shrink-0 grid-cols-5 border-t border-line bg-card pt-1.5">
              {TABS.slice(0, 2).map((x) => (
                <NavButton key={x.id} active={tab === x.id} label={t(x.key)} icon={x.icon} onClick={() => setTab(x.id)} />
              ))}
              <div className="flex justify-center">
                <button
                  onClick={() => setReporting(true)}
                  aria-label={t('rp_title')}
                  className="-mt-6 flex h-[60px] w-[60px] flex-col items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/35 ring-4 ring-card transition active:scale-95"
                >
                  <Plus className="h-7 w-7" strokeWidth={2.5} />
                </button>
              </div>
              {TABS.slice(2).map((x) => (
                <NavButton key={x.id} active={tab === x.id} label={t(x.key)} icon={x.icon} onClick={() => setTab(x.id)} />
              ))}
            </nav>

            <AnimatePresence>
              {openId && <IssueDetail key={`issue-${openId}`} id={openId} onClose={() => setOpenId(null)} />}
              {reporting && <Report key="report" onClose={() => setReporting(false)} onOpen={openIssue} />}
            </AnimatePresence>
          </>
        )}
        {notice && (
          <button
            role="alert"
            onClick={() => clear?.(null)}
            className="absolute inset-x-4 bottom-24 z-[80] rounded-xl bg-ink px-4 py-3 text-left text-sm font-semibold text-white shadow-xl"
          >
            {t(notice)}
          </button>
        )}
      </div>
    </div>
  );
}

const NavButton: React.FC<{ active: boolean; label: string; icon: React.ElementType; onClick: () => void }> = ({
  active, label, icon: Icon, onClick,
}) => (
  <button
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={cn('flex h-12 flex-col items-center justify-center gap-0.5', active ? 'text-brand-700' : 'text-faint')}
  >
    <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 1.9} />
    <span className={cn('text-[11px]', active ? 'font-bold' : 'font-medium')}>{label}</span>
  </button>
);
