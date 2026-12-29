export type Lang = 'en' | 'hi';
export type CategoryId = 'road' | 'garbage' | 'light' | 'water' | 'drain' | 'park' | 'power' | 'other';

/**
 * open          – reported, not confirmed fixed
 * fix_submitted – someone posted an "after" photo; waiting for independent confirmation
 * resolved      – confirmed by the reporter or by two other people
 */
export type Status = 'open' | 'fix_submitted' | 'resolved';

export type ChannelId = 'noida_wa' | 'streetlight' | 'power' | 'jansunwai';

/** One official step somebody took: first complaint, reminder or escalation. */
export interface Filing {
  by: string;
  channel: ChannelId;
  kind: 'file' | 'reminder' | 'escalation';
  /** Complaint number given by the office, if the person saved one. */
  ref: string;
  at: number;
}

export interface Fix {
  byId: string;
  byName: string;
  note: string;
  at: number;
  /** Distance between the "after" photo and the reported spot. null = GPS unavailable. */
  distanceM: number | null;
  hasPhoto: boolean;
  confirms: string[];
  rejects: string[];
}

export type EventType = 'reported' | 'seen' | 'filed' | 'reminder' | 'escalation' | 'fix' | 'resolved' | 'reopened' | 'comment';

export interface TimelineEvent {
  at: number;
  type: EventType;
  by: string;
  name: string;
  text: string;
}

export interface Issue {
  id: string;
  category: CategoryId;
  title: string;
  note: string;
  landmark: string;
  lat: number;
  lng: number;
  /** Noida sector number as text, e.g. "62". */
  sectorId: string;
  createdAt: number;
  reporterId: string;
  reporterName: string;
  /** Ids of people who tapped "I see this too". */
  seenBy: string[];
  status: Status;
  hasPhoto: boolean;
  fix: Fix | null;
  resolvedAt: number | null;
  reopenCount: number;
  timeline: TimelineEvent[];
  filings: Filing[];
  /** Ids of people who flagged the post as wrong or abusive. */
  flags: string[];
}

export interface Settings {
  onboarded: boolean;
  lang: Lang;
  name: string;
  sectorId: string;
}
