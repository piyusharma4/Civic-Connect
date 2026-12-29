import React, { useEffect, useState } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Building, Home as HomeIcon, Loader2, Map as MapIcon, Plus, User } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { goBack, useBack } from './lib/back';
import { isNative } from './lib/device';
import { useT, type Key } from './lib/i18n';
import { useStore } from './lib/store';
import { cn } from './lib/utils';
import { Home } from './screens/Home';
import { IssueDetail } from './screens/IssueDetail';
import { MapScreen } from './screens/MapScreen';
import { Me } from './screens/Me';
import { Onboarding } from './screens/Onboarding';
import { Report } from './screens/Report';
import { Sectors } from './screens/Sectors';

type Tab = 'home' | 'map' | 'sectors' | 'me';

const TABS: { id: Tab; key: Key; icon: React.ElementType }[] = [
  { id: 'home', key: 'nav_home', icon: HomeIcon },
  { id: 'map', key: 'nav_map', icon: MapIcon },
  { id: 'sectors', key: 'nav_sectors', icon: Building },
  { id: 'me', key: 'nav_me', icon: User },
];

export default function App() {
  const { ready, settings, error, clearError } = useStore();
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('home');
  const [openId, setOpenId] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);

  const openIssue = (id: string) => {
    setReporting(false);
    setOpenId(id);
  };

  useBack(() => setTab('home'), tab !== 'home');

  useEffect(() => {
    if (!isNative()) return;
    const handle = NativeApp.addListener('backButton', () => {
      if (!goBack()) NativeApp.exitApp();
    });
    return () => {
      handle.then((h) => h.remove());
    };
  }, []);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(clearError, 5000);
    return () => clearTimeout(timer);
  }, [error, clearError]);

  return (
    <div className="flex h-full justify-center lg:items-center lg:p-8">
      <div className="relative flex h-full w-full flex-col overflow-clip bg-paper lg:h-[min(880px,100%)] lg:w-[412px] lg:rounded-[2.4rem] lg:border-[10px] lg:border-ink lg:shadow-2xl">
        {!ready ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
          </div>
        ) : !settings.onboarded ? (
          <Onboarding />
        ) : (
          <>
            <main className={cn('min-h-0 flex-1', tab === 'map' ? 'overflow-hidden' : 'overflow-y-auto')}>
              {tab === 'home' && <Home onOpen={openIssue} />}
              {tab === 'map' && <MapScreen onOpen={openIssue} />}
              {tab === 'sectors' && <Sectors />}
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
              {openId && <IssueDetail key={`issue-${openId}`} id={openId} onClose={() => setOpenId(null)} onOpen={openIssue} />}
              {reporting && <Report key="report" onClose={() => setReporting(false)} onOpen={openIssue} />}
            </AnimatePresence>
          </>
        )}
        {error && (
          <p role="alert" className="absolute inset-x-3 bottom-24 z-[70] rounded-xl bg-ink px-4 py-3 text-sm font-medium text-white shadow-xl">
            {t('failed')}
          </p>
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
