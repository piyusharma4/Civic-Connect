import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { categoryById, CONFIRM_THRESHOLD, nearestSector, VERIFY_THRESHOLD } from './noida';
import { seedIssues } from './seed';
import type { Actor, AppState, CategoryId, Issue, Lang, Role, User } from './types';
import { kvGet, kvSet, uid } from './utils';

const KEY = 'state';
const VERSION = 1;

export const POINTS = { report: 10, seen: 2, vote: 5, fix: 50 };

const freshState = (): AppState => ({
  version: VERSION,
  onboarded: false,
  lang: 'en',
  user: { name: '', sectorId: '50', role: 'citizen', points: 0 },
  issues: seedIssues(),
});

/**
 * One phone plays three parts in the demo. Each role acts under its own id so the
 * "you cannot confirm your own fix" rule still holds when you switch roles.
 */
export function actorOf(user: User): Actor {
  if (user.role === 'ngo') return { id: 'me-ngo', name: `${user.name} · NGO`, role: 'ngo', org: 'NGO partner (demo)' };
  if (user.role === 'authority')
    return { id: 'me-auth', name: `${user.name} · Officer`, role: 'authority', org: 'Authority officer (demo)' };
  return { id: 'me', name: user.name || 'You', role: 'citizen' };
}

export const isMine = (id: string | undefined) => !!id && id.startsWith('me');

export interface NewIssue {
  category: CategoryId;
  title: string;
  note: string;
  landmark: string;
  lat: number;
  lng: number;
  photo?: string;
}

export interface FixInput {
  photo?: string;
  note?: string;
  distanceM: number | null;
}

interface Store {
  ready: boolean;
  state: AppState;
  me: Actor;
  onboard: (name: string, sectorId: string) => void;
  setLang: (lang: Lang) => void;
  setRole: (role: Role) => void;
  updateUser: (patch: Partial<User>) => void;
  addIssue: (input: NewIssue) => string;
  toggleSeen: (id: string) => void;
  takeUp: (id: string) => void;
  submitFix: (id: string, fix: FixInput) => void;
  confirmFix: (id: string) => void;
  rejectFix: (id: string, reason: string) => void;
  simulateNeighbours: (id: string) => void;
  reopen: (id: string) => void;
  addComment: (id: string, text: string) => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

export const useStore = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
};

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(freshState);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    kvGet<AppState>(KEY).then((saved) => {
      if (saved && saved.version === VERSION) setState(saved);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => kvSet(KEY, state), 250);
    return () => clearTimeout(t);
  }, [state, ready]);

  const me = useMemo(() => actorOf(state.user), [state.user]);

  const patchIssue = useCallback((id: string, fn: (i: Issue, me: Actor) => { issue: Issue; points?: number } | null) => {
    setState((s) => {
      const actor = actorOf(s.user);
      let delta = 0;
      const issues = s.issues.map((i) => {
        if (i.id !== id) return i;
        const res = fn(i, actor);
        if (!res) return i;
        delta += res.points ?? 0;
        return res.issue;
      });
      return { ...s, issues, user: { ...s.user, points: Math.max(0, s.user.points + delta) } };
    });
  }, []);

  const resolve = (i: Issue, actor: Actor, now: number): { issue: Issue; points: number } => ({
    issue: {
      ...i,
      status: 'resolved',
      resolvedAt: now,
      timeline: [...i.timeline, { at: now, type: 'resolved', actor: actor.name, role: actor.role }],
    },
    // The fixer is rewarded only once someone else has confirmed the work.
    points: isMine(i.fix?.by.id) ? POINTS.fix : 0,
  });

  const store: Store = {
    ready,
    state,
    me,

    onboard: (name, sectorId) =>
      setState((s) => ({ ...s, onboarded: true, user: { ...s.user, name: name.trim(), sectorId } })),

    setLang: (lang) => setState((s) => ({ ...s, lang })),
    setRole: (role) => setState((s) => ({ ...s, user: { ...s.user, role } })),
    updateUser: (patch) => setState((s) => ({ ...s, user: { ...s.user, ...patch } })),

    addIssue: (input) => {
      const id = uid();
      const now = Date.now();
      const actor = actorOf(stateRef.current.user);
      const cat = categoryById(input.category);
      const issue: Issue = {
        id,
        category: input.category,
        title: input.title.trim() || cat.defaultTitle[stateRef.current.lang],
        note: input.note.trim(),
        landmark: input.landmark.trim(),
        lat: input.lat,
        lng: input.lng,
        sectorId: nearestSector(input.lat, input.lng).id,
        photo: input.photo,
        createdAt: now,
        reporter: actor,
        seenBy: [],
        status: 'open',
        reopenCount: 0,
        timeline: [{ at: now, type: 'reported', actor: actor.name, role: actor.role }],
      };
      setState((s) => ({
        ...s,
        issues: [issue, ...s.issues],
        user: { ...s.user, points: s.user.points + POINTS.report },
      }));
      return id;
    },

    toggleSeen: (id) =>
      patchIssue(id, (i, actor) => {
        if (i.reporter.id === actor.id) return null;
        const has = i.seenBy.includes(actor.id);
        const seenBy = has ? i.seenBy.filter((x) => x !== actor.id) : [...i.seenBy, actor.id];
        const justVerified =
          !has && seenBy.length === VERIFY_THRESHOLD && !i.timeline.some((e) => e.type === 'verified');
        return {
          issue: {
            ...i,
            seenBy,
            timeline: justVerified ? [...i.timeline, { at: Date.now(), type: 'verified', actor: '' }] : i.timeline,
          },
          points: has ? -POINTS.seen : POINTS.seen,
        };
      }),

    takeUp: (id) =>
      patchIssue(id, (i, actor) => {
        if (i.status !== 'open') return null;
        return {
          issue: {
            ...i,
            status: 'in_progress',
            assignee: actor,
            timeline: [...i.timeline, { at: Date.now(), type: 'taken', actor: actor.name, role: actor.role }],
          },
        };
      }),

    submitFix: (id, fix) =>
      patchIssue(id, (i, actor) => {
        if (i.status === 'resolved' || i.status === 'fix_submitted') return null;
        const now = Date.now();
        return {
          issue: {
            ...i,
            status: 'fix_submitted',
            assignee: i.assignee ?? actor,
            fix: { by: actor, photo: fix.photo, note: fix.note, at: now, distanceM: fix.distanceM, confirms: [], rejects: [] },
            timeline: [...i.timeline, { at: now, type: 'fix', actor: actor.name, role: actor.role, text: fix.note }],
          },
        };
      }),

    confirmFix: (id) =>
      patchIssue(id, (i, actor) => {
        if (i.status !== 'fix_submitted' || !i.fix) return null;
        if (i.fix.by.id === actor.id || i.fix.confirms.includes(actor.id)) return null;
        const fix = { ...i.fix, confirms: [...i.fix.confirms, actor.id] };
        const next = { ...i, fix };
        const closes = actor.id === i.reporter.id || fix.confirms.length >= CONFIRM_THRESHOLD;
        if (!closes) return { issue: next, points: POINTS.vote };
        const res = resolve(next, actor, Date.now());
        return { issue: res.issue, points: res.points + POINTS.vote };
      }),

    rejectFix: (id, reason) =>
      patchIssue(id, (i, actor) => {
        if (i.status !== 'fix_submitted' || !i.fix) return null;
        if (i.fix.by.id === actor.id || i.fix.rejects.includes(actor.id)) return null;
        const rejects = [...i.fix.rejects, actor.id];
        const reopens = actor.id === i.reporter.id || rejects.length >= CONFIRM_THRESHOLD;
        if (!reopens) return { issue: { ...i, fix: { ...i.fix, rejects } }, points: POINTS.vote };
        return {
          issue: {
            ...i,
            status: 'in_progress',
            fix: undefined,
            reopenCount: i.reopenCount + 1,
            timeline: [
              ...i.timeline,
              { at: Date.now(), type: 'reopened', actor: actor.name, role: actor.role, text: reason },
            ],
          },
          points: POINTS.vote,
        };
      }),

    simulateNeighbours: (id) =>
      patchIssue(id, (i) => {
        if (i.status !== 'fix_submitted' || !i.fix) return null;
        const next = { ...i, fix: { ...i.fix, confirms: [...i.fix.confirms, 'demo-n1', 'demo-n2'] } };
        return resolve(next, { id: 'demo-n1', name: '2 neighbours (simulated)', role: 'citizen' }, Date.now());
      }),

    reopen: (id) =>
      patchIssue(id, (i, actor) => {
        if (i.status !== 'resolved') return null;
        return {
          issue: {
            ...i,
            status: 'open',
            assignee: undefined,
            fix: undefined,
            resolvedAt: undefined,
            reopenCount: i.reopenCount + 1,
            timeline: [...i.timeline, { at: Date.now(), type: 'reopened', actor: actor.name, role: actor.role }],
          },
        };
      }),

    addComment: (id, text) =>
      patchIssue(id, (i, actor) => ({
        issue: {
          ...i,
          timeline: [...i.timeline, { at: Date.now(), type: 'comment', actor: actor.name, role: actor.role, text: text.trim() }],
        },
      })),

    // Keeps who you are; clears reports, points and role.
    resetDemo: () =>
      setState((s) => ({
        ...freshState(),
        lang: s.lang,
        onboarded: s.onboarded,
        user: { ...s.user, points: 0, role: 'citizen' },
      })),
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
};
