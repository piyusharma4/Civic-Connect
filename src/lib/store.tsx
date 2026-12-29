import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FLAGS_TO_HIDE, newIssue, type Action, type Who } from './actions';
import { localBackend } from './backend/local';
import type { Backend, PhotoKind } from './backend/types';
import { nextStep } from './channels';
import { setReminder } from './device';
import type { CategoryId, Issue, Settings } from './types';
import { kvGet, kvSet, uid } from './utils';

export type Mode = 'connecting' | 'shared' | 'local';

export interface ReportInput {
  category: CategoryId;
  title: string;
  note: string;
  landmark: string;
  lat: number;
  lng: number;
  sectorId: string;
  photo?: string;
}

interface Store {
  ready: boolean;
  settings: Settings;
  mode: Mode;
  /** Reports on this phone plus shared ones, newest first, without hidden posts. */
  issues: Issue[];
  isLocal: (id: string) => boolean;
  isMine: (userId: string | undefined) => boolean;
  /** The identity used for actions on this report. */
  who: (issueId: string) => Who;
  update: (patch: Partial<Settings>) => void;
  addReport: (input: ReportInput) => Promise<string | null>;
  act: (issueId: string, action: (who: Who) => Action, afterPhoto?: string) => Promise<boolean>;
  remove: (issueId: string) => Promise<void>;
  /** Copy a report that is only on this phone to the shared list. */
  publish: (issueId: string) => Promise<string | null>;
  photo: (issueId: string, kind: PhotoKind) => Promise<string | undefined>;
  retry: () => void;
  error: boolean;
  clearError: () => void;
}

const Ctx = createContext<Store | null>(null);

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
};

export type Connect = () => Promise<{ userId: string; backend: Backend }>;

const freshSettings: Settings = { onboarded: false, lang: 'en', name: '', sectorId: '62' };

export const StoreProvider: React.FC<{ children: React.ReactNode; connect: Connect | null }> = ({ children, connect }) => {
  const [settings, setSettings] = useState(freshSettings);
  const [deviceId, setDeviceId] = useState('');
  const [sharedId, setSharedId] = useState('');
  const [localIssues, setLocal] = useState<Issue[] | null>(null);
  const [sharedIssues, setShared] = useState<Issue[]>([]);
  const [mode, setMode] = useState<Mode>(connect ? 'connecting' : 'local');
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const local = useRef(localBackend());
  const shared = useRef<Backend | null>(null);
  const connection = useRef<ReturnType<Connect> | null>(null);
  const reminders = useRef(new Map<string, number>());

  useEffect(() => {
    Promise.all([kvGet<Settings>('settings'), kvGet<string>('device-id')]).then(([saved, id]) => {
      const device = id ?? `device-${uid()}`;
      if (!id) kvSet('device-id', device);
      if (saved) setSettings({ ...freshSettings, ...saved });
      setDeviceId(device);
    });
    return local.current.subscribe(setLocal, () => {});
  }, []);

  useEffect(() => {
    if (!connect) return;
    let stop = () => {};
    let cancelled = false;
    setMode('connecting');
    // One sign-in per app start. Asking again after a failure starts a new one.
    connection.current ??= connect();
    connection.current
      .then(({ userId, backend }) => {
        if (cancelled) return;
        shared.current = backend;
        setSharedId(userId);
        stop = backend.subscribe(
          (issues, confirmed) => {
            setShared(issues);
            if (confirmed) setMode('shared');
          },
          (e) => {
            console.warn('Shared reports unavailable', e);
            setMode('local');
          },
        );
      })
      .catch((e) => {
        console.warn('Could not sign in', e);
        connection.current = null;
        if (!cancelled) setMode('local');
      });
    return () => {
      cancelled = true;
      stop();
    };
  }, [connect, attempt]);

  // Try again by itself when the phone comes back online or the app is reopened.
  useEffect(() => {
    if (mode === 'shared' || !connect) return;
    const again = () => {
      if (document.visibilityState === 'visible') setAttempt((n) => n + 1);
    };
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [mode, connect]);

  const ready = !!deviceId && localIssues !== null;

  const isLocal = useCallback((id: string) => !!localIssues?.some((i) => i.id === id), [localIssues]);
  const isMine = useCallback(
    (userId: string | undefined) => !!userId && (userId === deviceId || userId === sharedId),
    [deviceId, sharedId],
  );
  const name = settings.name || 'Citizen';
  const who = useCallback(
    (issueId: string): Who => ({ id: isLocal(issueId) || !sharedId ? deviceId : sharedId, name }),
    [isLocal, deviceId, sharedId, name],
  );
  const backendFor = useCallback(
    (issueId: string) => (isLocal(issueId) || !shared.current ? local.current : shared.current),
    [isLocal],
  );

  const issues = useMemo(() => {
    const all = [...(localIssues ?? []), ...(mode === 'shared' ? sharedIssues : [])];
    return all
      .filter((i) => isMine(i.reporterId) || (i.flags.length < FLAGS_TO_HIDE && !i.flags.includes(sharedId || deviceId)))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [localIssues, sharedIssues, mode, isMine, sharedId, deviceId]);

  // Keep one phone reminder per report I am waiting on.
  useEffect(() => {
    if (!ready) return;
    const wanted = new Map<string, number>();
    for (const i of issues) {
      const step = nextStep(i, isLocal(i.id) ? deviceId : sharedId);
      if (step?.kind === 'wait') wanted.set(i.id, step.dueAt);
    }
    const title = settings.lang === 'hi' ? 'शिकायत पर नज़र डालें' : 'Time to follow up';
    for (const [id, at] of wanted) {
      if (reminders.current.get(id) === at) continue;
      setReminder(id, at, title, issues.find((i) => i.id === id)!.title);
    }
    for (const id of reminders.current.keys()) {
      const stillThere = issues.find((i) => i.id === id);
      // Cancel only when the report was closed; a due reminder should stay on screen.
      if (!wanted.has(id) && stillThere?.status === 'resolved') setReminder(id, null, '', '');
    }
    reminders.current = wanted;
  }, [issues, ready, deviceId, sharedId, isLocal, settings.lang]);

  /** Runs a change and reports failures to the person instead of losing them silently. */
  const guard = async <R,>(work: () => Promise<R>, fallback: R): Promise<R> => {
    try {
      return await work();
    } catch (e) {
      console.warn(e);
      setError(true);
      return fallback;
    }
  };

  const store: Store = {
    ready,
    settings,
    mode,
    issues,
    isLocal,
    isMine,
    who,
    error,
    clearError: () => setError(false),
    retry: () => setAttempt((n) => n + 1),

    update: (patch) =>
      setSettings((s) => {
        const next = { ...s, ...patch };
        kvSet('settings', next);
        return next;
      }),

    addReport: ({ photo, ...input }) =>
      guard(async () => {
        const online = mode === 'shared' && shared.current;
        const author = { id: online ? sharedId : deviceId, name };
        const issue = newIssue(author, { ...input, id: uid(), hasPhoto: !!photo });
        await (online ? shared.current! : local.current).create(issue, photo);
        return issue.id;
      }, null),

    act: (issueId, action, afterPhoto) =>
      guard(() => backendFor(issueId).apply(issueId, action(who(issueId)), afterPhoto), false),

    remove: (issueId) =>
      guard(async () => {
        const issue = issues.find((i) => i.id === issueId);
        if (!issue) return;
        await backendFor(issueId).remove(issue);
        setReminder(issueId, null, '', '');
      }, undefined),

    publish: (issueId) =>
      guard(async () => {
        const issue = issues.find((i) => i.id === issueId);
        if (!issue || !shared.current || mode !== 'shared') return null;
        const photo = issue.hasPhoto ? await local.current.photo(issueId, 'before') : undefined;
        const mine = <T extends { by: string }>(x: T) => (x.by === deviceId ? { ...x, by: sharedId } : x);
        // The server only accepts a new, open report, so an unfinished fix check starts again.
        await shared.current.create(
          {
            ...issue,
            reporterId: sharedId,
            reporterName: name,
            status: 'open',
            fix: null,
            resolvedAt: null,
            seenBy: [],
            flags: [],
            hasPhoto: !!photo,
            timeline: issue.timeline.map(mine),
            filings: issue.filings.map(mine),
          },
          photo,
        );
        await local.current.remove(issue);
        return issueId;
      }, null),

    photo: (issueId, kind) => backendFor(issueId).photo(issueId, kind).catch(() => undefined),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
};
