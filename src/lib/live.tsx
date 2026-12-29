import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { Key } from './i18n';
import { categoryById } from './noida';
import { rankSectors, type Person, type Scoreboard, type SectorStats } from './scoring';
import { Ctx, type LiveStore, type Store } from './store';
import type { Actor, AppState, Issue, Lang, Role, User } from './types';
import { kvGet, kvSet } from './utils';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY_ = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const isLive = !!URL_ && !!KEY_;
export const supabase = createClient(URL_ || 'http://localhost', KEY_ || 'none', { auth: { flowType: 'pkce' } });

const LANG = 'lang';
const REFRESH_MS = 60_000;

interface Me {
  name: string;
  sectorId: string;
  role: Role;
  org: string | null;
  points: number;
  isAdmin: boolean;
  banned: boolean;
}

const ERRORS: Record<string, Key> = {
  DAILY_LIMIT: 'e_limit', CHANGED: 'e_changed', NOT_ALLOWED: 'e_not_allowed', NOT_FOUND: 'e_not_found',
  TOO_LATE: 'e_too_late', BAD_PHOTO: 'e_photo', OUTSIDE: 'rp_outside', BLOCKED: 'blocked_h',
};
export const errorKey = (e: unknown): Key => {
  const msg = String((e as Error)?.message ?? e);
  return ERRORS[msg] ?? (/fetch|network|load failed/i.test(msg) ? 'e_offline' : 'e_generic');
};

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

const photoUrl = (path?: string | null) => (path ? supabase.storage.from('photos').getPublicUrl(path).data.publicUrl : undefined);

async function upload(uid: string, dataUrl: string): Promise<string> {
  const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
  const path = `${uid}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('photos').upload(path, bytes, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (error) throw new Error(/fetch|network/i.test(error.message) ? error.message : 'BAD_PHOTO');
  return path;
}

/**
 * Server row to the shape the screens use. Your own id becomes 'me'. The server sends only how many
 * people confirmed, never who, so the id lists are filled with placeholders of the right length.
 */
export function adapt(r: any, uid: string): Issue {
  const actor = (a: any): Actor => ({ ...a, id: a.id === uid ? 'me' : a.id, name: a.org ? `${a.name} · ${a.org}` : a.name, org: a.org ?? undefined });
  const ids = (n: number, mine: boolean) => Array.from({ length: n }, (_, k) => (mine && k === 0 ? 'me' : `n${k}`));
  return {
    id: r.id, category: r.category, title: r.title, note: r.note, landmark: r.landmark, lat: r.lat, lng: r.lng,
    sectorId: r.sectorId, photo: photoUrl(r.photo), createdAt: r.createdAt, status: r.status,
    reporter: actor(r.reporter),
    assignee: r.assignee ? actor(r.assignee) : undefined,
    seenBy: ids(r.seenCount, r.seenByMe),
    fix: r.fix
      ? {
          by: actor(r.fix.by), photo: photoUrl(r.fix.photo), note: r.fix.note ?? undefined, at: r.fix.at, distanceM: r.fix.distanceM,
          confirms: ids(r.fix.confirmCount, r.fix.myVote === true), rejects: ids(r.fix.rejectCount, r.fix.myVote === false),
        }
      : undefined,
    resolvedAt: r.resolvedAt ?? undefined, reopenCount: r.reopenCount, hidden: r.hidden,
    timeline: (r.timeline ?? []).map((e: any) => ({ ...e, text: e.text ?? undefined, role: e.role ?? undefined })),
  };
}

const NO_SCORES: Scoreboard = { sectors: rankSectors([]), split: { authority: 0, ngo: 0, citizen: 0 }, people: [] };
const noop = () => {};

export const LiveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  /** undefined = still checking, null = signed out. */
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  /** undefined = still loading, null = signed in but no profile yet. */
  const [profile, setProfile] = useState<Me | null | undefined>(undefined);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [scores, setScores] = useState(NO_SCORES);
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem(LANG) === 'hi' ? 'hi' : 'en'));
  const [notice, notify] = useState<Key | null>(null);
  const [offline, setOffline] = useState(false);
  const uidRef = useRef(uid);
  uidRef.current = uid;
  /** A report that failed to send keeps its id and photo, so trying again cannot post it twice. */
  const draft = useRef<{ key: string; id: string; photo?: string } | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUid(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const id = uidRef.current;
    if (!id) return;
    try {
      const me = await rpc<Me | null>('get_me');
      if (uidRef.current !== id) return;
      if (!me || me.banned) return setProfile(me);
      const [feed, s] = await Promise.all([
        rpc<any[]>('get_feed'),
        rpc<{ sectors: SectorStats[]; split: Scoreboard['split']; people: Person[] }>('get_scores'),
      ]);
      if (uidRef.current !== id) return;
      const board = { sectors: rankSectors(s.sectors), split: s.split, people: s.people.map((p) => (p.id === id ? { ...p, id: 'me' } : p)) };
      const fresh = feed.map((r) => adapt(r, id));
      // The feed carries no history, so keep any that is already loaded, and any report opened from a link.
      setIssues((old) => {
        const had = new Map(old.map((i) => [i.id, i]));
        const seen = new Set(fresh.map((i) => i.id));
        return [...fresh.map((i) => ({ ...i, timeline: had.get(i.id)?.timeline ?? [] })), ...old.filter((i) => i.id === openRef.current && !seen.has(i.id))];
      });
      setProfile(me);
      setScores(board);
      setOffline(false);
      kvSet(`live:${id}`, { me, issues: fresh, board });
    } catch (e) {
      if (uidRef.current !== id) return;
      setOffline(true);
      const saved = await kvGet<{ me: Me; issues: Issue[]; board: Scoreboard }>(`live:${id}`);
      if (saved && uidRef.current === id) {
        setProfile((p) => p ?? saved.me);
        setIssues((cur) => (cur.length ? cur : saved.issues));
        setScores((cur) => (cur === NO_SCORES ? saved.board : cur));
      } else notify(errorKey(e));
    }
  }, []);

  useEffect(() => {
    setProfile(undefined);
    setIssues([]);
    setScores(NO_SCORES);
    if (!uid) return;
    refresh();
    const visible = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(visible, REFRESH_MS);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('online', visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('online', visible);
    };
  }, [uid, refresh]);

  const openRef = useRef<string | null>(null);
  const loadIssue = useCallback(async (id: string) => {
    const me = uidRef.current;
    if (!me) return false;
    openRef.current = id;
    try {
      const issue = adapt(await rpc('get_issue', { p_id: id }), me);
      setIssues((old) => (old.some((i) => i.id === id) ? old.map((i) => (i.id === id ? issue : i)) : [issue, ...old]));
      return true;
    } catch (e) {
      notify(errorKey(e));
      return false;
    }
  }, []);

  /** Runs one change, then re-reads, whether it worked or not, so the screen shows the truth. */
  const act = async (id: string | null, work: () => Promise<unknown>): Promise<boolean> => {
    let ok = true;
    notify(null);
    try {
      await work();
    } catch (e) {
      ok = false;
      notify(errorKey(e));
    }
    if (id) await loadIssue(id);
    refresh();
    return ok;
  };
  const change = (fn: string, id: string, args = {}) => act(id, () => rpc(fn, { p_id: id, ...args }));

  const user: User = {
    name: profile?.name ?? '', sectorId: profile?.sectorId ?? '50', role: profile?.role ?? 'citizen', points: profile?.points ?? 0,
  };
  const state: AppState = { version: 1, onboarded: !!profile, lang, user, issues };
  const me = useMemo<Actor>(() => ({ id: 'me', name: user.name, role: user.role }), [user.name, user.role]);

  const auth: LiveStore['auth'] =
    uid === undefined ? 'loading' : uid === null ? 'signed_out' : profile?.banned ? 'blocked' : 'signed_in';

  const signOut = async () => {
    if (uid) await kvSet(`live:${uid}`, null);
    await supabase.auth.signOut({ scope: 'local' });
  };

  const store: Store = {
    mode: 'live',
    ready: uid === null || (uid !== undefined && profile !== undefined),
    state,
    me,
    scores,

    onboard: (name, sectorId) => act(null, () => rpc('save_profile', { p_name: name.trim(), p_sector: sectorId })),
    setLang: (l) => {
      localStorage.setItem(LANG, l);
      setLangState(l);
    },
    updateUser: (patch) => {
      act(null, () => rpc('save_profile', { p_name: patch.name ?? user.name, p_sector: patch.sectorId ?? user.sectorId }));
    },

    addIssue: async (input) => {
      if (!uid) return null;
      const key = JSON.stringify(input);
      if (draft.current?.key !== key) draft.current = { key, id: crypto.randomUUID() };
      const d = draft.current;
      const ok = await act(null, async () => {
        if (input.photo && !d.photo) d.photo = await upload(uid, input.photo);
        await rpc('add_issue', {
          p_id: d.id, p_category: input.category, p_title: input.title.trim() || categoryById(input.category).defaultTitle[lang],
          p_note: input.note, p_landmark: input.landmark, p_lat: input.lat, p_lng: input.lng, p_photo: d.photo ?? null,
        });
      });
      if (!ok) return null;
      draft.current = null;
      await loadIssue(d.id);
      return d.id;
    },
    submitFix: (id, fix) =>
      act(id, async () => {
        const photo = uid && fix.photo ? await upload(uid, fix.photo) : null;
        await rpc('submit_fix', { p_id: id, p_photo: photo, p_note: fix.note ?? '', p_lat: fix.pos?.lat ?? null, p_lng: fix.pos?.lng ?? null });
      }),
    toggleSeen: (id) => void change('toggle_seen', id),
    takeUp: (id) => void change('take_up', id),
    confirmFix: (id) => void change('vote_fix', id, { p_ok: true }),
    rejectFix: (id, reason) => void change('vote_fix', id, { p_ok: false, p_reason: reason }),
    reopen: noop, // Live mode asks for a reason, through rejectFix.
    addComment: (id, text) => void change('add_comment', id, { p_text: text }),
    setRole: noop,
    simulateNeighbours: noop,
    resetDemo: noop,

    live: {
      auth, offline, notice, notify, loadIssue, rpc, refresh, signOut,
      isAdmin: !!profile?.isAdmin,
      release: (id) => void change('release_issue', id),
      deleteIssue: async (id) => {
        const photo = issues.find((i) => i.id === id)?.photo;
        const ok = await act(null, () => rpc('delete_issue', { p_id: id }));
        if (ok) {
          setIssues((old) => old.filter((i) => i.id !== id));
          if (photo) await supabase.storage.from('photos').remove([photo.split('/photos/')[1]]);
        }
        return ok;
      },
      flag: async (id, reason) => {
        const ok = await act(null, () => rpc('flag_issue', { p_id: id, p_reason: reason }));
        if (ok) notify('n_flagged');
        return ok;
      },
      deleteAccount: async () => {
        try {
          await rpc('delete_my_account');
        } catch (e) {
          notify(errorKey(e));
          return false;
        }
        await signOut();
        return true;
      },
    },
  };

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
};
