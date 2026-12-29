/**
 * Every change to a report, as a pure function. The on-device store and the shared (Firestore)
 * store both run these, and firestore.rules enforces the same limits on the server.
 * Each returns the changed report, or null when the action is not allowed.
 */
import { CONFIRM_THRESHOLD } from './noida';
import type { ChannelId, EventType, Filing, Issue, TimelineEvent } from './types';

export interface Who {
  id: string;
  name: string;
}

export type Action = (issue: Issue) => Issue | null;

export const MAX_TIMELINE = 150;
export const MAX_FILINGS = 40;
export const FLAGS_TO_HIDE = 3;

const event = (type: EventType, who: Who, at: number, text = ''): TimelineEvent => ({
  at,
  type,
  by: who.id,
  name: who.name,
  text,
});

const log = (i: Issue, e: TimelineEvent) => (i.timeline.length >= MAX_TIMELINE ? i.timeline : [...i.timeline, e]);

export const toggleSeen =
  (who: Who, at = Date.now()): Action =>
  (i) => {
    if (i.reporterId === who.id) return null;
    if (i.seenBy.includes(who.id)) return { ...i, seenBy: i.seenBy.filter((x) => x !== who.id) };
    return { ...i, seenBy: [...i.seenBy, who.id], timeline: log(i, event('seen', who, at)) };
  };

export const addComment =
  (who: Who, text: string, at = Date.now()): Action =>
  (i) => {
    const t = text.trim().slice(0, 200);
    if (!t || i.timeline.length >= MAX_TIMELINE) return null;
    return { ...i, timeline: log(i, event('comment', who, at, t)) };
  };

export const addFiling =
  (who: Who, channel: ChannelId, kind: Filing['kind'], ref: string, at = Date.now()): Action =>
  (i) => {
    if (i.status === 'resolved' || i.filings.length >= MAX_FILINGS) return null;
    const filing: Filing = { by: who.id, channel, kind, ref: ref.trim().slice(0, 40), at };
    const type: EventType = kind === 'file' ? 'filed' : kind;
    return { ...i, filings: [...i.filings, filing], timeline: log(i, event(type, who, at, filing.ref)) };
  };

export const submitFix =
  (who: Who, note: string, distanceM: number | null, hasPhoto: boolean, at = Date.now()): Action =>
  (i) => {
    if (i.status !== 'open') return null;
    const text = note.trim().slice(0, 140);
    return {
      ...i,
      status: 'fix_submitted',
      fix: { byId: who.id, byName: who.name, note: text, at, distanceM, hasPhoto, confirms: [], rejects: [] },
      timeline: log(i, event('fix', who, at, text)),
    };
  };

const canVote = (i: Issue, who: Who) =>
  i.status === 'fix_submitted' &&
  !!i.fix &&
  i.fix.byId !== who.id &&
  !i.fix.confirms.includes(who.id) &&
  !i.fix.rejects.includes(who.id);

export const confirmFix =
  (who: Who, at = Date.now()): Action =>
  (i) => {
    if (!canVote(i, who)) return null;
    const fix = { ...i.fix!, confirms: [...i.fix!.confirms, who.id] };
    // The reporter's word closes it. Otherwise two other people are needed.
    if (who.id !== i.reporterId && fix.confirms.length < CONFIRM_THRESHOLD) return { ...i, fix };
    return { ...i, fix, status: 'resolved', resolvedAt: at, timeline: log(i, event('resolved', who, at)) };
  };

export const rejectFix =
  (who: Who, reason: string, at = Date.now()): Action =>
  (i) => {
    if (!canVote(i, who)) return null;
    const rejects = [...i.fix!.rejects, who.id];
    if (who.id !== i.reporterId && rejects.length < CONFIRM_THRESHOLD) return { ...i, fix: { ...i.fix!, rejects } };
    return {
      ...i,
      status: 'open',
      fix: null,
      reopenCount: i.reopenCount + 1,
      timeline: log(i, event('reopened', who, at, reason.trim().slice(0, 140))),
    };
  };

export const reopen =
  (who: Who, at = Date.now()): Action =>
  (i) => {
    if (i.status !== 'resolved') return null;
    return {
      ...i,
      status: 'open',
      fix: null,
      resolvedAt: null,
      reopenCount: i.reopenCount + 1,
      timeline: log(i, event('reopened', who, at)),
    };
  };

export const flag =
  (who: Who): Action =>
  (i) =>
    i.reporterId === who.id || i.flags.includes(who.id) ? null : { ...i, flags: [...i.flags, who.id] };

export const newIssue = (
  who: Who,
  input: Pick<Issue, 'id' | 'category' | 'title' | 'note' | 'landmark' | 'lat' | 'lng' | 'sectorId' | 'hasPhoto'>,
  at = Date.now(),
): Issue => ({
  ...input,
  title: input.title.trim().slice(0, 80),
  note: input.note.trim().slice(0, 500),
  landmark: input.landmark.trim().slice(0, 60),
  createdAt: at,
  reporterId: who.id,
  reporterName: who.name,
  seenBy: [],
  status: 'open',
  fix: null,
  resolvedAt: null,
  reopenCount: 0,
  timeline: [event('reported', who, at)],
  filings: [],
  flags: [],
});
