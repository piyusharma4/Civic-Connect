import type { Action } from '../actions';
import type { Issue } from '../types';

export type PhotoKind = 'before' | 'after';

/** Where reports live. One implementation keeps them on the phone, one shares them. */
export interface Backend {
  /** `confirmed` is false while there is nothing from the server or the cache to trust yet. */
  subscribe(onData: (issues: Issue[], confirmed: boolean) => void, onError: (e: unknown) => void): () => void;
  create(issue: Issue, photo?: string): Promise<void>;
  /** Runs an action against the newest copy of a report. false = the action no longer applies. */
  apply(id: string, action: Action, afterPhoto?: string): Promise<boolean>;
  remove(issue: Issue): Promise<void>;
  photo(id: string, kind: PhotoKind): Promise<string | undefined>;
}
