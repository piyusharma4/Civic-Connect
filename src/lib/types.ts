export type Lang = 'en' | 'hi';
export type Role = 'citizen' | 'ngo' | 'authority';
export type CategoryId = 'road' | 'garbage' | 'light' | 'water' | 'drain' | 'park' | 'other';

/**
 * open          – reported, nobody has taken it up
 * in_progress   – an authority / NGO / citizen has taken responsibility
 * fix_submitted – someone posted an "after" photo; waiting for independent confirmation
 * resolved      – the fix was confirmed by the reporter or by two other citizens
 */
export type Status = 'open' | 'in_progress' | 'fix_submitted' | 'resolved';

export interface Actor {
  id: string;
  name: string;
  role: Role;
  org?: string;
}

export interface Fix {
  by: Actor;
  photo?: string;
  note?: string;
  at: number;
  /** Distance between the "after" photo and the reported spot. null = GPS unavailable. */
  distanceM: number | null;
  confirms: string[];
  rejects: string[];
}

export type EventType = 'reported' | 'verified' | 'taken' | 'released' | 'fix' | 'resolved' | 'reopened' | 'comment';

export interface TimelineEvent {
  at: number;
  type: EventType;
  actor: string;
  /** Set in shared mode, so a moderator can hide a comment. */
  id?: number;
  role?: Role;
  text?: string;
}

export interface Issue {
  id: string;
  category: CategoryId;
  title: string;
  note: string;
  landmark: string;
  lat: number;
  lng: number;
  sectorId: string;
  photo?: string;
  createdAt: number;
  reporter: Actor;
  /** Ids of people who tapped "I see this too". */
  seenBy: string[];
  status: Status;
  assignee?: Actor;
  fix?: Fix;
  resolvedAt?: number;
  reopenCount: number;
  timeline: TimelineEvent[];
  sample?: boolean;
  /** Taken down, or waiting for a moderator. Only its reporter and admins still see it. */
  hidden?: boolean;
}

export interface User {
  name: string;
  sectorId: string;
  role: Role;
  points: number;
}

export interface AppState {
  version: number;
  onboarded: boolean;
  lang: Lang;
  user: User;
  issues: Issue[];
}
