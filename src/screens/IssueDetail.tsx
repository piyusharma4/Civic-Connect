import React, { useState } from 'react';
import {
  AlertTriangle, BadgeCheck, Building2, CheckCircle2, Clock, Eye, HeartHandshake, Loader2, MapPin, MessageCircle,
  RotateCcw, Send, ShieldCheck, ThumbsDown, User, Wrench,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useT } from '../lib/i18n';
import { categoryById, CONFIRM_THRESHOLD, distanceM, ESCALATION, isVerified, PROOF_RADIUS_M, sectorById, slaOf } from '../lib/noida';
import { isMine, mayVote, useStore } from '../lib/store';
import type { Issue, Lang, Role, Status, TimelineEvent } from '../lib/types';
import { CameraTile, Photo, PrimaryButton, Sheet, StatusPill } from '../ui/bits';
import { cn, getPosition } from '../lib/utils';

const DAY = 86400000;

export function shareOnWhatsApp(issue: Issue, lang: Lang) {
  const sector = sectorById(issue.sectorId).name;
  const where = [issue.landmark, sector, 'Noida'].filter(Boolean).join(', ');
  const text =
    lang === 'hi'
      ? `🚧 ${issue.title}\n📍 ${where}\n\nक्या आपको भी यह दिखा? Civic Connect पर “मुझे भी दिखा” दबाइए ताकि यह जल्दी ठीक हो।\n${location.origin}/?i=${issue.id}`
      : `🚧 ${issue.title}\n📍 ${where}\n\nHave you seen this too? Tap “I see this too” on Civic Connect so it gets fixed faster.\n${location.origin}/?i=${issue.id}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

const ROLE_ICON: Record<Role, React.ElementType> = { citizen: User, ngo: HeartHandshake, authority: Building2 };

export const IssueDetail: React.FC<{ id: string; onClose: () => void }> = ({ id, onClose }) => {
  const store = useStore();
  const { t, lang, ago } = useT();
  const [fixing, setFixing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const live = store.live;
  const moderate = (fn: string, args: Record<string, unknown>) =>
    live?.rpc(fn, args).then(() => live.loadIssue(id), () => live.notify('e_generic'));
  const [comment, setComment] = useState('');

  const issue = store.state.issues.find((i) => i.id === id);
  if (!issue) return null;

  const me = store.me;
  const cat = categoryById(issue.category);
  const sla = slaOf(issue);
  const sector = sectorById(issue.sectorId);
  // Any of your demo roles counts as "you" here — you cannot vouch for your own report.
  const isReporter = isMine(issue.reporter.id);
  const seen = issue.seenBy.includes(me.id);
  const fix = issue.fix;
  const iAmFixer = fix?.by.id === me.id;
  const voted = !!fix && (fix.confirms.includes(me.id) || fix.rejects.includes(me.id));
  const tookDays = issue.resolvedAt ? Math.max(1, Math.round((issue.resolvedAt - issue.createdAt) / DAY)) : 0;

  return (
    <Sheet onClose={onClose} title={cat.label[lang]} subtitle={`${sector.name}, Noida`}>
      {/* Photos */}
      {issue.status === 'resolved' || issue.status === 'fix_submitted' ? (
        <BeforeAfter issue={issue} />
      ) : (
        <Photo src={issue.photo} category={issue.category} className="aspect-[4/3] w-full" iconClass="h-14 w-14" />
      )}

      <div className="space-y-5 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill issue={issue} />
            {issue.sample && <span className="rounded-full bg-paper px-2 py-0.5 text-[11px] font-semibold text-faint ring-1 ring-line">{t('sample')}</span>}
            {issue.reopenCount > 0 && (
              <span className="rounded-full bg-late-bg px-2 py-0.5 text-[11px] font-semibold text-late">{t('reopened_n', { n: issue.reopenCount })}</span>
            )}
          </div>
          <h1 className="mt-2 text-[22px] font-extrabold leading-tight tracking-tight">{issue.title}</h1>
          {issue.note && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{issue.note}</p>}
          <p className="mt-2.5 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="h-4 w-4 shrink-0 text-faint" />
            {[issue.landmark, sector.name].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <User className="h-4 w-4 shrink-0 text-faint" />
            {t('reported_by', { name: isMine(issue.reporter.id) ? t('you') : issue.reporter.name })} · {ago(issue.createdAt)}
          </p>
        </div>

        <Stepper issue={issue} />

        {/* Accountability: who owns it and how late it is */}
        <div
          className={cn(
            'rounded-2xl border p-3.5',
            issue.status === 'resolved' ? 'border-brand-100 bg-brand-50' : sla.level > 0 ? 'border-late/20 bg-late-bg' : 'border-line bg-card',
          )}
        >
          <div className="flex items-start gap-3">
            <span className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full', sla.level > 0 && issue.status !== 'resolved' ? 'bg-late text-white' : 'bg-brand-600 text-white')}>
              {issue.status === 'resolved' ? <CheckCircle2 className="h-4.5 w-4.5" /> : sla.level > 0 ? <AlertTriangle className="h-4.5 w-4.5" /> : <Clock className="h-4.5 w-4.5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn('text-[15px] font-bold', sla.level > 0 && issue.status !== 'resolved' ? 'text-late' : 'text-ink')}>
                {issue.status === 'resolved'
                  ? t('fixed_in', { n: tookDays })
                  : sla.level > 0
                    ? t('overdue_by', { n: Math.max(1, sla.overdueDays) })
                    : sla.daysLeft <= 1
                      ? t('due_today')
                      : t('due_in', { n: sla.daysLeft })}
              </p>
              {sla.level > 0 && issue.status !== 'resolved' && (
                <p className="mt-0.5 text-[13px] font-semibold text-late">{live ? t('late_level', { n: sla.level }) : t('escalated', { level: ESCALATION[sla.level as 1 | 2 | 3][lang] })}</p>
              )}
              <p className="mt-1 text-[13px] text-muted">
                {t('responsible')}: <span className="font-semibold text-ink">{cat.dept[lang]}</span> · {t('target', { n: cat.slaDays })}
              </p>
              {issue.assignee && issue.status !== 'resolved' && (
                <p className="mt-1 text-[13px] text-muted">{t('handled_by', { name: issue.assignee.name })}</p>
              )}
              {issue.status === 'resolved' && fix && <p className="mt-1 text-[13px] text-muted">{t('fixed_by', { name: fix.by.name })}</p>}
            </div>
          </div>
        </div>

        {/* Actions */}
        <Actions
          issue={issue}
          seen={seen}
          isReporter={isReporter}
          iAmFixer={!!iAmFixer}
          voted={voted}
          onFix={() => setFixing(true)}
          onReject={() => setRejecting(true)}
        />

        <button
          onClick={() => shareOnWhatsApp(issue, lang)}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#128C4B]/25 bg-[#E7F6EC] text-sm font-semibold text-[#0F7A41]"
        >
          <MessageCircle className="h-4 w-4" />
          {t('share_wa')}
        </button>

        {/* Timeline */}
        <section>
          <h2 className="text-[15px] font-bold">{t('timeline')}</h2>
          <ol className="mt-3 space-y-0">
            {issue.timeline.map((e, idx) => (
              <TimelineRow
                key={idx}
                e={e}
                last={idx === issue.timeline.length - 1}
                onHide={live?.isAdmin && e.type === 'comment' ? () => moderate('admin_hide_comment', { p_event: e.id }) : undefined}
              />
            ))}
          </ol>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              if (!comment.trim()) return;
              store.addComment(issue.id, comment);
              setComment('');
            }}
          >
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={200}
              placeholder={t('add_comment')}
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-card px-3.5 text-sm outline-none focus:border-brand-600"
            />
            <button
              type="submit"
              disabled={!comment.trim()}
              aria-label={t('send')}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>

        {live && (
          <section className="space-y-2 border-t border-line pt-3">
            <p className="text-xs leading-relaxed text-muted">{t('about_live')}</p>
            {live.isAdmin && (
              <button onClick={() => moderate('admin_review', { p_id: id, p_hidden: !issue.hidden })} className="block h-10 text-sm font-semibold text-late">
                {t('mod_title')}: {t(issue.hidden ? 'mod_keep' : 'mod_hide')}
              </button>
            )}
            {!isReporter ? (
              <button onClick={() => setFlagging(true)} className="block h-10 text-sm font-semibold text-muted">{t('flag')}</button>
            ) : deleting ? (
              <div className="rounded-2xl border border-late/25 bg-late-bg p-3.5">
                <p className="text-sm">{t('del_report_s')}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <PrimaryButton tone="plain" onClick={() => setDeleting(false)}>{t('cancel')}</PrimaryButton>
                  <PrimaryButton tone="danger" onClick={async () => ((await live.deleteIssue(id)) ? onClose() : setDeleting(false))}>{t('delete')}</PrimaryButton>
                </div>
              </div>
            ) : issue.status === 'open' && !issue.reopenCount && !issue.seenBy.length ? (
              <button onClick={() => setDeleting(true)} className="block h-10 text-sm font-semibold text-late">{t('del_report')}</button>
            ) : null}
          </section>
        )}
      </div>

      <AnimatePresence>
        {fixing && <FixSheet key="fix" issue={issue} onClose={() => setFixing(false)} />}
        {rejecting && <ReasonSheet key="rej" title={t('reject_title')} placeholder={t('reject_ph')} onSend={(r) => store.rejectFix(id, r)} onClose={() => setRejecting(false)} />}
        {flagging && live && <ReasonSheet key="flag" title={t('flag_title')} placeholder={t('flag_ph')} onSend={(r) => live.flag(id, r)} onClose={() => setFlagging(false)} />}
      </AnimatePresence>
    </Sheet>
  );
};

const Actions: React.FC<{
  issue: Issue;
  seen: boolean;
  isReporter: boolean;
  iAmFixer: boolean;
  voted: boolean;
  onFix: () => void;
  onReject: () => void;
}> = ({ issue, seen, isReporter, iAmFixer, voted, onFix, onReject }) => {
  const store = useStore();
  const { t } = useT();
  const me = store.me;
  const fix = issue.fix;

  if (issue.status === 'resolved') {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center gap-2.5 rounded-2xl bg-brand-600 p-3.5 text-white">
          <BadgeCheck className="h-6 w-6 shrink-0" />
          <p className="text-[15px] font-bold">{t('verified_fix')}</p>
        </div>
        <button
          onClick={() => (store.live ? onReject() : store.reopen(issue.id))}
          hidden={!!store.live && (iAmFixer || !mayVote(issue, me) || !!fix?.rejects.includes(me.id))}
          className="flex h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-late">
          <RotateCcw className="h-4 w-4" />
          {t('problem_back')}
        </button>
      </div>
    );
  }

  if (issue.status === 'fix_submitted' && fix) {
    const proof =
      fix.distanceM === null
        ? { text: t('proof_nogps'), ok: false }
        : fix.distanceM <= PROOF_RADIUS_M
          ? { text: t('proof_near', { n: fix.distanceM }), ok: true }
          : { text: t('proof_far', { n: fix.distanceM }), ok: false };
    return (
      <div className="rounded-2xl border border-check/25 bg-check-bg p-4">
        <h2 className="text-[17px] font-extrabold text-ink">{t('q_fixed')}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink/70">{t('q_fixed_sub', { name: fix.by.name })}</p>
        <p className={cn('mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold', proof.ok ? 'text-brand-700' : 'text-open')}>
          {proof.ok ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {proof.text}
        </p>
        {iAmFixer ? (
          <div className="mt-3 space-y-2">
            <p className="text-sm font-semibold text-check">{t('waiting_confirm', { n: fix.confirms.length, m: CONFIRM_THRESHOLD })}</p>
            <p className="text-[13px] text-ink/70">{t('own_fix_note')}</p>
            <button hidden={store.mode === 'live'} onClick={() => store.simulateNeighbours(issue.id)} className="text-[13px] font-semibold text-check underline underline-offset-2">
              {t('simulate')}
            </button>
          </div>
        ) : !mayVote(issue, me) ? (
          <p className="mt-3 text-sm font-semibold text-check">{t('cannot_vote')}</p>
        ) : voted ? (
          <p className="mt-3 text-sm font-semibold text-check">
            {t('you_voted')} · {t('waiting_confirm', { n: fix.confirms.length, m: CONFIRM_THRESHOLD })}
          </p>
        ) : (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <PrimaryButton onClick={() => store.confirmFix(issue.id)}>
              <CheckCircle2 className="h-4.5 w-4.5" />
              {t('yes_fixed')}
            </PrimaryButton>
            <PrimaryButton tone="danger" onClick={onReject}>
              <ThumbsDown className="h-4 w-4" />
              {t('not_fixed')}
            </PrimaryButton>
          </div>
        )}
      </div>
    );
  }

  const responder = me.role !== 'citizen';
  const assigned = issue.status === 'in_progress' && issue.assignee?.id === me.id;
  // Nobody can sit on a report: once the target date passes, anyone may post a fix.
  const canPostFix = issue.status === 'open' || assigned || slaOf(issue).level > 0;

  return (
    <div className="space-y-2.5">
      {!isReporter && (
        <PrimaryButton tone={seen ? 'brand' : 'plain'} onClick={() => store.toggleSeen(issue.id)} className={cn(!seen && 'border-brand-600 text-brand-700')}>
          <Eye className="h-4.5 w-4.5" />
          {seen ? t('me_too_on') : t('me_too')}
          <span className={cn('rounded-full px-2 py-0.5 text-xs', seen ? 'bg-white/20' : 'bg-brand-50')}>{issue.seenBy.length}</span>
        </PrimaryButton>
      )}
      {(responder || canPostFix) && (
        <div className={cn('grid gap-2.5', responder && issue.status === 'open' && 'grid-cols-2')}>
          {responder && issue.status === 'open' && (
            <PrimaryButton onClick={() => store.takeUp(issue.id)}>
              <Wrench className="h-4 w-4" />
              {t('take_up')}
            </PrimaryButton>
          )}
          {canPostFix && (
            <PrimaryButton tone={responder && issue.status !== 'open' ? 'brand' : 'plain'} onClick={onFix}>
              <CheckCircle2 className="h-4 w-4" />
              {responder ? t('post_proof') : t('i_fixed')}
            </PrimaryButton>
          )}
        </div>
      )}
      {assigned && store.live && (
        <button onClick={() => store.live?.release(issue.id)} className="h-10 w-full text-sm font-semibold text-muted">
          {t('release')}
        </button>
      )}
    </div>
  );
};

const STEPS: Status[] = ['open', 'in_progress', 'fix_submitted', 'resolved'];

const Stepper: React.FC<{ issue: Issue }> = ({ issue }) => {
  const { t } = useT();
  const at = STEPS.indexOf(issue.status);
  const labels = [isVerified(issue) ? t('st_verified') : t('st_open'), t('st_in_progress'), t('st_fix_submitted'), t('st_resolved')];
  return (
    <div className="flex items-start">
      {STEPS.map((s, i) => (
        <div key={s} className="relative flex flex-1 flex-col items-center">
          {i > 0 && <span className={cn('absolute right-1/2 top-[9px] h-0.5 w-full', i <= at ? 'bg-brand-600' : 'bg-line')} />}
          <span
            className={cn(
              'relative z-[1] flex h-5 w-5 items-center justify-center rounded-full border-2',
              i < at || issue.status === 'resolved' ? 'border-brand-600 bg-brand-600' : i === at ? 'border-brand-600 bg-card' : 'border-line bg-card',
            )}
          >
            {(i < at || issue.status === 'resolved') && <CheckCircle2 className="h-3.5 w-3.5 text-white" strokeWidth={3} />}
            {i === at && issue.status !== 'resolved' && <span className="h-2 w-2 rounded-full bg-brand-600" />}
          </span>
          <span className={cn('mt-1.5 px-0.5 text-center text-[11px] leading-tight', i <= at ? 'font-semibold text-ink' : 'text-faint')}>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
};

const EVENT_STYLE: Record<TimelineEvent['type'], string> = {
  reported: 'bg-open',
  verified: 'bg-open',
  taken: 'bg-work',
  released: 'bg-faint',
  fix: 'bg-check',
  resolved: 'bg-brand-600',
  reopened: 'bg-late',
  comment: 'bg-faint',
};

const TimelineRow: React.FC<{ e: TimelineEvent; last: boolean; onHide?: () => void }> = ({ e, last, onHide }) => {
  const { t, ago } = useT();
  const Icon = e.role ? ROLE_ICON[e.role] : Eye;
  return (
    <li className="relative flex gap-3 pb-4">
      {!last && <span className="absolute left-[7px] top-4 h-full w-px bg-line" />}
      <span className={cn('relative z-[1] mt-1 h-[15px] w-[15px] shrink-0 rounded-full ring-4 ring-paper', EVENT_STYLE[e.type])} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">{e.type === 'comment' ? e.text : t(`ev_${e.type}`)}</p>
        {e.type !== 'comment' && e.text && <p className="mt-0.5 text-[13px] text-muted">“{e.text}”</p>}
        <p className="mt-0.5 flex items-center gap-1 text-xs text-faint">
          {e.actor && (
            <>
              <Icon className="h-3 w-3" />
              <span className="truncate">{e.actor}</span>
              <span>·</span>
            </>
          )}
          <span className="shrink-0">{ago(e.at)}</span>
          {onHide && <button onClick={onHide} className="ml-2 font-semibold text-late">{t('mod_hide')}</button>}
        </p>
      </div>
    </li>
  );
};

/** Before / after. With two real photos it becomes a drag-to-compare slider. */
const BeforeAfter: React.FC<{ issue: Issue }> = ({ issue }) => {
  const { t } = useT();
  const [x, setX] = useState(50);
  const before = issue.photo;
  const after = issue.fix?.photo;

  if (before && after) {
    return (
      <div className="relative aspect-[4/3] w-full select-none overflow-hidden bg-ink">
        <img src={after} alt={t('after')} className="absolute inset-0 h-full w-full object-cover" />
        <img src={before} alt={t('before')} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
        <span className="absolute left-3 top-3 rounded-full bg-ink/70 px-2.5 py-1 text-[11px] font-bold text-white">{t('before')}</span>
        <span className="absolute right-3 top-3 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white">{t('after')}</span>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${x}%` }}>
          <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xs font-bold text-ink shadow-lg">⇆</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={x}
          onChange={(e) => setX(Number(e.target.value))}
          aria-label={`${t('before')} / ${t('after')}`}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-0.5 bg-card">
      {[
        { src: before, label: t('before'), cls: 'bg-ink/70' },
        { src: after, label: t('after'), cls: 'bg-brand-600' },
      ].map((p) => (
        <div key={p.label} className="relative">
          <Photo src={p.src} category={issue.category} className={cn('w-full', before || after ? 'aspect-square' : 'aspect-[3/2]')} iconClass="h-9 w-9" />
          <span className={cn('absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-bold text-white', p.cls)}>{p.label}</span>
        </div>
      ))}
    </div>
  );
};

const FixSheet: React.FC<{ issue: Issue; onClose: () => void }> = ({ issue, onClose }) => {
  const store = useStore();
  const { t } = useT();
  const [photo, setPhoto] = useState<string>();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    // Where was the proof photo taken? This is what makes a fake "fixed" harder.
    const p = await getPosition(6000);
    const d = p ? Math.round(distanceM(p.lat, p.lng, issue.lat, issue.lng)) : null;
    const ok = await store.submitFix(issue.id, { photo, note: note.trim() || undefined, distanceM: d, pos: p });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Sheet
      title={t('fix_title')}
      onClose={onClose}
      z={60}
      footer={
        <div className="pb-2">
          <PrimaryButton onClick={submit} disabled={!photo || busy}>
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('checking_loc')}
              </>
            ) : (
              t('submit_fix')
            )}
          </PrimaryButton>
        </div>
      }
    >
      <div className="space-y-4 p-4">
        <p className="text-sm leading-relaxed text-muted">{t('fix_sub')}</p>
        <CameraTile photo={photo} onPhoto={setPhoto} label={t('take_photo')} retake={t('retake')} />
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={140}
          placeholder={t('fix_note_ph')}
          className="h-12 w-full rounded-xl border border-line bg-card px-4 text-[15px] outline-none focus:border-brand-600"
        />
      </div>
    </Sheet>
  );
};

const ReasonSheet: React.FC<{ title: string; placeholder: string; onSend: (reason: string) => void; onClose: () => void }> = ({
  title, placeholder, onSend, onClose,
}) => {
  const { t } = useT();
  const [reason, setReason] = useState('');
  return (
    <Sheet
      title={title}
      onClose={onClose}
      z={60}
      footer={
        <div className="pb-2">
          <PrimaryButton
            tone="danger"
            disabled={!reason.trim()}
            onClick={() => {
              onSend(reason.trim());
              onClose();
            }}
          >
            {t('send')}
          </PrimaryButton>
        </div>
      }
    >
      <div className="p-4">
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          rows={4}
          autoFocus
          placeholder={placeholder}
          aria-label={title}
          className="w-full resize-none rounded-xl border border-line bg-card p-4 text-[15px] outline-none focus:border-brand-600"
        />
      </div>
    </Sheet>
  );
};
