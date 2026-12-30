import React, { useCallback, useEffect, useState } from 'react';
import { useT } from '../lib/i18n';
import { adapt, errorKey } from '../lib/live';
import { useStore, type LiveStore } from '../lib/store';
import type { Issue, Role } from '../lib/types';
import { IssueRow, PrimaryButton, Sheet } from '../ui/bits';

interface Row { id: string; name: string; email: string | null; role: Role; org: string | null; banned: boolean }

export const Moderation: React.FC<{ live: LiveStore; onClose: () => void; onOpen: (id: string) => void }> = ({ live, onClose, onOpen }) => {
  const { t } = useT();
  const { rpc, notify } = live;
  const [queue, setQueue] = useState<{ issue: Issue; flags: string[] }[] | null>(null);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Row[]>([]);

  const guard = useCallback((work: Promise<unknown>) => work.catch((e) => notify(errorKey(e))), [notify]);
  const load = useCallback(
    () => guard(rpc<any[]>('admin_queue').then((q) => setQueue(q.map((r) => ({ issue: adapt(r, ''), flags: r.flags }))))),
    [guard, rpc],
  );
  useEffect(() => {
    load();
  }, [load]);

  const review = (id: string, hidden: boolean) =>
    guard(rpc('admin_review', { p_id: id, p_hidden: hidden }).then(() => Promise.all([load(), live.refresh()])));
  const save = (r: Row) =>
    guard(rpc('admin_set_person', { p_user: r.id, p_role: r.role, p_org: r.org ?? '', p_banned: r.banned }).then(() => notify('n_saved')));
  const edit = (id: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <Sheet title={t('mod_title')} onClose={onClose} z={30}>
      <div className="space-y-7 p-4">
        <section>
          <h3 className="text-[15px] font-bold">{t('mod_queue')}</h3>
          <div className="mt-2.5 space-y-4">
            {queue?.length === 0 && <p className="py-4 text-sm text-faint">{t('mod_none')}</p>}
            {queue?.map(({ issue, flags }) => (
              <div key={issue.id} className="space-y-2">
                <IssueRow issue={issue} onClick={() => onOpen(issue.id)} />
                {flags.map((f, n) => <p key={n} className="px-1 text-[13px] text-late">“{f}”</p>)}
                <div className="grid grid-cols-2 gap-2">
                  <PrimaryButton tone="plain" onClick={() => review(issue.id, false)}>{t('mod_keep')}</PrimaryButton>
                  <PrimaryButton tone="danger" onClick={() => review(issue.id, true)} disabled={issue.hidden && !flags.length}>{t('mod_hide')}</PrimaryButton>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-[15px] font-bold">{t('mod_people')}</h3>
          <form
            className="mt-2.5"
            onSubmit={(e) => {
              e.preventDefault();
              guard(rpc<Row[]>('admin_people', { p_query: query }).then(setRows));
            }}
          >
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('mod_search')} aria-label={t('mod_search')} className="h-12 w-full rounded-xl border border-line bg-card px-4 text-[15px]" />
          </form>
          <div className="mt-3 space-y-3">
            {rows.map((r) => (
              <div key={r.id} className="space-y-2.5 rounded-2xl border border-line bg-card p-3.5">
                <div>
                  <p className="font-semibold">{r.name}</p>
                  <p className="truncate text-xs text-muted">{r.email}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={r.role} onChange={(e) => edit(r.id, { role: e.target.value as Role })} aria-label={t('mod_people')} className="h-11 rounded-xl border border-line bg-card px-2 text-sm">
                    <option value="citizen">{t('role_citizen')}</option>
                    <option value="ngo">{t('role_ngo')}</option>
                    <option value="authority">{t('role_authority')}</option>
                  </select>
                  <input value={r.org ?? ''} maxLength={60} onChange={(e) => edit(r.id, { org: e.target.value })} placeholder={t('mod_org')} aria-label={t('mod_org')} className="h-11 min-w-0 rounded-xl border border-line px-3 text-sm" />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={r.banned} onChange={(e) => edit(r.id, { banned: e.target.checked })} className="h-5 w-5" />
                    {t('mod_blocked')}
                  </label>
                  <button onClick={() => save(r)} className="h-11 px-4 text-sm font-bold text-brand-700">{t('save')}</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </Sheet>
  );
};
