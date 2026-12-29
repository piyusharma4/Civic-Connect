import { kvDel, kvGet, kvSet } from '../utils';
import type { Issue } from '../types';
import type { Backend } from './types';

const KEY = 'issues-v2';
const photoKey = (id: string, kind: string) => `photo:${id}:${kind}`;

export function localBackend(): Backend {
  let issues: Issue[] | null = null;
  let listener: ((issues: Issue[], confirmed: boolean) => void) | null = null;
  let loading: Promise<Issue[]> | null = null;

  const load = () => (loading ??= kvGet<Issue[]>(KEY).then((saved) => (issues = saved ?? [])));

  const save = async (next: Issue[]) => {
    issues = next;
    listener?.(next, true);
    await kvSet(KEY, next);
  };

  return {
    subscribe(onData) {
      listener = onData;
      load().then(() => listener?.(issues!, true));
      return () => {
        listener = null;
      };
    },
    async create(issue, photo) {
      await load();
      if (photo) await kvSet(photoKey(issue.id, 'before'), photo);
      await save([issue, ...issues!]);
    },
    async apply(id, action, afterPhoto) {
      await load();
      const current = issues!.find((i) => i.id === id);
      const next = current && action(current);
      if (!next) return false;
      if (afterPhoto) await kvSet(photoKey(id, 'after'), afterPhoto);
      await save(issues!.map((i) => (i.id === id ? next : i)));
      return true;
    },
    async remove(issue) {
      await load();
      await kvDel(photoKey(issue.id, 'before'));
      await kvDel(photoKey(issue.id, 'after'));
      await save(issues!.filter((i) => i.id !== issue.id));
    },
    photo: (id, kind) => kvGet<string>(photoKey(id, kind)),
  };
}
