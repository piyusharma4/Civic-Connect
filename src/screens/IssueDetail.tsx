import React, { useState } from 'react';
import {
  AlertTriangle, BadgeCheck, Building2, CheckCircle2, Clock, Copy, Eye, Flag, Globe, ImageUp, Loader2, MapPin,
  MessageCircle, Phone, RotateCcw, Send, Share2, ShieldCheck, ThumbsDown, Trash2, User,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { addComment, addFiling, confirmFix, flag, rejectFix, reopen, submitFix, toggleSeen } from '../lib/actions';
import { CHANNELS, channelUrl, complaintText, firstChannel, mapLink, nextStep } from '../lib/channels';
import { getPosition, openExternal, sharePhoto, shareText } from '../lib/device';
import { useT, type Key } from '../lib/i18n';
import { categoryById, CONFIRM_THRESHOLD, distanceM, PROOF_RADIUS_M, sectorName, slaOf } from '../lib/noida';
import { useStore } from '../lib/store';
import type { ChannelId, Filing, Issue, TimelineEvent } from '../lib/types';
import { CameraTile, Photo, PrimaryButton, Sheet, StatusPill, usePhoto } from '../ui/bits';
import { cn } from '../lib/utils';

const DAY = 86400000;

export const IssueDetail: React.FC<{ id: string; onClose: () => void; onOpen: (id: string) => void }> = ({
  id, onClose, onOpen,
}) => {
  const store = useStore();
  const issue = store.issues.find((i) => i.id === id);
  if (!issue) return null;
  return <Detail key={issue.id} issue={issue} onClose={onClose} onOpen={onOpen} />;
};

const Detail: React.FC<{ issue: Issue; onClose: () => void; onOpen: (id: string) => void }> = ({ issue, onClose, onOpen }) => {
  const store = useStore();
  const { t, lang, ago } = useT();
  const [fixing, setFixing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [comment, setComment] = useState('');
  const before = usePhoto(issue, 'before');

  const me = store.who(issue.id).id;
  const cat = categoryById(issue.category);
  const mine = store.isMine(issue.reporterId);
  const onlyHere = store.isLocal(issue.id);
  const sla = slaOf(issue);
  const age = Math.floor((Date.now() - issue.createdAt) / DAY);
  const tookDays = issue.resolvedAt ? Math.max(1, Math.round((issue.resolvedAt - issue.createdAt) / DAY)) : 0;

  const shareIssue = () =>
    shareText(
      [
        t('share_text'),
        issue.title,
        [issue.landmark, sectorName(issue.sectorId, lang), 'Noida'].filter(Boolean).join(', '),
        mapLink(issue.lat, issue.lng),
        'Civic Connect',
      ].join('\n'),
    );

  return (
    <Sheet onClose={onClose} title={cat.label[lang]} subtitle={`${sectorName(issue.sectorId, lang)}, Noida`}>
      {issue.status === 'resolved' || issue.status === 'fix_submitted' ? (
        <BeforeAfter issue={issue} />
      ) : (
        <Photo src={before} category={issue.category} className="aspect-[4/3] w-full" iconClass="h-14 w-14" />
      )}

      <div className="space-y-5 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill issue={issue} />
            {issue.reopenCount > 0 && (
              <span className="rounded-full bg-late-bg px-2 py-0.5 text-[11px] font-semibold text-late">{t('reopened_n', { n: issue.reopenCount })}</span>
            )}
          </div>
          <h1 className="mt-2 text-[22px] font-extrabold leading-tight tracking-tight">{issue.title}</h1>
          {issue.note && <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{issue.note}</p>}
          <button onClick={() => openExternal(mapLink(issue.lat, issue.lng))} className="mt-2.5 flex items-center gap-1.5 text-sm text-muted underline underline-offset-2">
            <MapPin className="h-4 w-4 shrink-0 text-faint" />
            {[issue.landmark, sectorName(issue.sectorId, lang)].filter(Boolean).join(' · ')}
          </button>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <User className="h-4 w-4 shrink-0 text-faint" />
            {t('reported_by', { name: mine ? t('you') : issue.reporterName })} · {ago(issue.createdAt)}
          </p>
          <p className={cn('mt-1 flex items-center gap-1.5 text-sm', sla.late && issue.status !== 'resolved' ? 'font-semibold text-late' : 'text-muted')}>
            {sla.late && issue.status !== 'resolved' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0 text-faint" />}
            {issue.status === 'resolved'
              ? t('fixed_in', { n: tookDays })
              : sla.late && sla.overdueDays > 0
                ? t('overdue_by', { n: sla.overdueDays })
                : age > 0
                  ? t('open_for', { n: age })
                  : t('open_today')}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <Building2 className="h-4 w-4 shrink-0 text-faint" />
            {t('usual_office', { dept: cat.dept[lang] })}
          </p>
        </div>

        {onlyHere && store.mode === 'shared' && (
          <div className="rounded-2xl border border-line bg-card p-3.5">
            <p className="text-sm text-muted">{t('publish_sub')}</p>
            <PrimaryButton
              tone="plain"
              className="mt-2.5"
              onClick={async () => {
                const id = await store.publish(issue.id);
                if (id) onOpen(id);
              }}
            >
              <Share2 className="h-4 w-4" />
              {t('publish')}
            </PrimaryButton>
          </div>
        )}

        {issue.status === 'open' && <Official issue={issue} photo={before} />}

        {issue.status === 'resolved' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl bg-brand-600 p-3.5 text-white">
              <BadgeCheck className="h-6 w-6 shrink-0" />
              <p className="text-[15px] font-bold">{t('verified_fix')}</p>
            </div>
            <button onClick={() => store.act(issue.id, (who) => reopen(who))} className="flex h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-late">
              <RotateCcw className="h-4 w-4" />
              {t('problem_back')}
            </button>
          </div>
        )}

        {issue.status === 'fix_submitted' && <CheckFix issue={issue} onReject={() => setRejecting(true)} />}

        {issue.status === 'open' && (
          <div className="space-y-2.5">
            {!mine && (
              <PrimaryButton tone={issue.seenBy.includes(me) ? 'brand' : 'plain'} onClick={() => store.act(issue.id, (who) => toggleSeen(who))}>
                <Eye className="h-4.5 w-4.5" />
                {issue.seenBy.includes(me) ? t('me_too_on') : t('me_too')}
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{issue.seenBy.length}</span>
              </PrimaryButton>
            )}
            <PrimaryButton tone="plain" onClick={() => setFixing(true)}>
              <CheckCircle2 className="h-4 w-4" />
              {t('i_fixed')}
            </PrimaryButton>
          </div>
        )}

        {!onlyHere && (
          <button
            onClick={shareIssue}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#128C4B]/25 bg-[#E7F6EC] text-sm font-semibold text-[#0F7A41]"
          >
            <Share2 className="h-4 w-4" />
            {t('share')}
          </button>
        )}

        <section>
          <h2 className="text-[15px] font-bold">{t('timeline')}</h2>
          <ol className="mt-3">
            {issue.timeline.map((e, idx) => (
              <TimelineRow key={idx} e={e} last={idx === issue.timeline.length - 1} />
            ))}
          </ol>
          <form
            className="mt-3 flex gap-2"
            onSubmit={async (ev) => {
              ev.preventDefault();
              const text = comment.trim();
              if (!text) return;
              setComment('');
              await store.act(issue.id, (who) => addComment(who, text));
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

        {mine ? (
          deleting ? (
            <div className="rounded-2xl border border-late/25 bg-late-bg p-3.5">
              <p className="text-sm text-ink">{t('delete_confirm')}</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setDeleting(false)} className="h-10 flex-1 rounded-xl border border-line bg-card text-sm font-semibold">
                  {t('cancel')}
                </button>
                <button
                  onClick={async () => {
                    onClose();
                    await store.remove(issue.id);
                  }}
                  className="h-10 flex-1 rounded-xl bg-late text-sm font-semibold text-white"
                >
                  {t('delete_yes')}
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setDeleting(true)} className="flex h-10 w-full items-center justify-center gap-1.5 text-sm font-semibold text-late">
              <Trash2 className="h-4 w-4" />
              {t('delete')}
            </button>
          )
        ) : (
          <button
            onClick={async () => {
              onClose();
              await store.act(issue.id, (who) => flag(who));
            }}
            className="flex h-10 w-full items-center justify-center gap-1.5 text-xs font-semibold text-faint"
          >
            <Flag className="h-3.5 w-3.5" />
            {t('flag')}
          </button>
        )}
      </div>

      <AnimatePresence>
        {fixing && <FixSheet key="fix" issue={issue} onClose={() => setFixing(false)} />}
        {rejecting && <RejectSheet key="rej" issue={issue} onClose={() => setRejecting(false)} />}
      </AnimatePresence>
    </Sheet>
  );
};

/** File → wait → remind → escalate. The message is written for the person; they send it. */
const Official: React.FC<{ issue: Issue; photo?: string }> = ({ issue, photo }) => {
  const store = useStore();
  const { t, lang } = useT();
  const [ref, setRef] = useState('');
  const [copied, setCopied] = useState(false);

  const who = store.who(issue.id);
  const step = nextStep(issue, who.id);
  if (!step) return null;

  const channelId: ChannelId = step.channel;
  const channel = CHANNELS[channelId];
  const kind: Filing['kind'] = step.kind === 'wait' ? 'reminder' : step.kind;
  const text = complaintText(issue, kind, who.name, lang, who.id);
  const day = (at: number) => new Date(at).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short' });
  const sub =
    step.kind === 'wait'
      ? t('off_wait_sub', { date: day(step.last.at), due: day(step.dueAt) })
      : t(`off_${step.kind}_sub` as Key, { channel: channel.label[lang], number: channel.display });
  // Lights have a helpline and the Authority's WhatsApp; offer both for the first filing.
  const alternative = step.kind === 'file' && firstChannel(issue.category) === 'streetlight';

  const record = async (to: ChannelId) => {
    const value = ref;
    setRef('');
    await store.act(issue.id, (w) => addFiling(w, to, kind, value));
  };

  return (
    <section className="rounded-2xl border-2 border-brand-600 bg-card p-3.5">
      <h2 className="text-[17px] font-extrabold">{t('off_h')}</h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">{sub}</p>

      {issue.filings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-xl bg-paper p-2.5 text-xs text-muted">
          {issue.filings.map((f, idx) => (
            <li key={idx}>
              <b className="text-ink">{t(`kind_${f.kind}`)}</b> · {day(f.at)} · {CHANNELS[f.channel].label[lang]}
              {f.ref && ` · ${t('off_ref', { ref: f.ref })}`}
            </li>
          ))}
        </ul>
      )}

      {step.kind !== 'wait' && (
        <div className="mt-3 space-y-2">
          <details className="rounded-xl bg-paper p-2.5 text-[13px]">
            <summary className="cursor-pointer font-semibold">{t('off_edit_h')}</summary>
            <p className="mt-2 whitespace-pre-wrap break-words text-muted">{text}</p>
          </details>
          <PrimaryButton onClick={() => openExternal(channelUrl(channel, text))}>
            {channel.kind === 'whatsapp' ? <MessageCircle className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
            {channel.kind === 'whatsapp' ? t('off_send_wa') : t('off_call', { number: channel.display })}
          </PrimaryButton>
          {alternative && (
            <PrimaryButton tone="plain" onClick={() => openExternal(channelUrl(CHANNELS.noida_wa, text))}>
              <MessageCircle className="h-4 w-4" />
              {CHANNELS.noida_wa.label[lang]}
            </PrimaryButton>
          )}
          <div className="flex gap-2">
            <PrimaryButton
              tone="plain"
              className="h-10 text-[13px]"
              onClick={() =>
                navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})
              }
            >
              <Copy className="h-4 w-4" />
              {copied ? t('off_copied') : t('off_copy')}
            </PrimaryButton>
            {photo && (
              <PrimaryButton tone="plain" className="h-10 text-[13px]" onClick={() => sharePhoto(photo, text)}>
                <ImageUp className="h-4 w-4" />
                {t('off_photo')}
              </PrimaryButton>
            )}
          </div>
          {channel.website && (
            <button onClick={() => openExternal(channel.website!)} className="flex h-9 w-full items-center justify-center gap-1.5 text-[13px] font-semibold text-brand-700">
              <Globe className="h-4 w-4" />
              {t('off_web')}
            </button>
          )}
          <div className="border-t border-line pt-3">
            <p className="text-[13px] font-semibold">{t('off_done_h')}</p>
            <input
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              maxLength={40}
              placeholder={t('off_ref_ph')}
              className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3.5 text-sm outline-none focus:border-brand-600"
            />
            {alternative ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {([channelId, 'noida_wa'] as ChannelId[]).map((c) => (
                  <PrimaryButton key={c} tone="plain" className="h-auto min-h-11 py-2 text-[13px]" onClick={() => record(c)}>
                    {t('off_mark')}: {CHANNELS[c].label[lang]}
                  </PrimaryButton>
                ))}
              </div>
            ) : (
              <PrimaryButton tone="plain" className="mt-2 border-brand-600 text-brand-700" onClick={() => record(channelId)}>
                <CheckCircle2 className="h-4 w-4" />
                {t('off_mark')}
              </PrimaryButton>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-faint">{t('off_check')}</p>
        </div>
      )}
    </section>
  );
};

const CheckFix: React.FC<{ issue: Issue; onReject: () => void }> = ({ issue, onReject }) => {
  const store = useStore();
  const { t } = useT();
  const fix = issue.fix;
  if (!fix) return null;
  const me = store.who(issue.id).id;
  const proof =
    fix.distanceM === null
      ? { text: t('proof_nogps'), ok: false }
      : fix.distanceM <= PROOF_RADIUS_M
        ? { text: t('proof_near', { n: fix.distanceM }), ok: true }
        : { text: t('proof_far', { n: fix.distanceM }), ok: false };
  const voted = fix.confirms.includes(me) || fix.rejects.includes(me);
  const waiting = t('waiting_confirm', { n: fix.confirms.length, m: CONFIRM_THRESHOLD });

  return (
    <div className="rounded-2xl border border-check/25 bg-check-bg p-4">
      <h2 className="text-[17px] font-extrabold text-ink">{t('q_fixed')}</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink/70">{t('q_fixed_sub', { name: fix.byName })}</p>
      {fix.note && <p className="mt-1 text-sm text-ink">“{fix.note}”</p>}
      <p className={cn('mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold', proof.ok ? 'text-brand-700' : 'text-open')}>
        {proof.ok ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        {proof.text}
      </p>
      {fix.byId === me ? (
        <div className="mt-3 space-y-1.5">
          <p className="text-sm font-semibold text-check">{waiting}</p>
          <p className="text-[13px] text-ink/70">{t('own_fix_note')}</p>
        </div>
      ) : voted ? (
        <p className="mt-3 text-sm font-semibold text-check">
          {t('you_voted')} · {waiting}
        </p>
      ) : (
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <PrimaryButton onClick={() => store.act(issue.id, (who) => confirmFix(who))}>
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
};

const EVENT_STYLE: Record<TimelineEvent['type'], string> = {
  reported: 'bg-open',
  seen: 'bg-open',
  filed: 'bg-work',
  reminder: 'bg-work',
  escalation: 'bg-work',
  fix: 'bg-check',
  resolved: 'bg-brand-600',
  reopened: 'bg-late',
  comment: 'bg-faint',
};

const TimelineRow: React.FC<{ e: TimelineEvent; last: boolean }> = ({ e, last }) => {
  const { t, ago } = useT();
  return (
    <li className="relative flex gap-3 pb-4">
      {!last && <span className="absolute left-[7px] top-4 h-full w-px bg-line" />}
      <span className={cn('relative z-[1] mt-1 h-[15px] w-[15px] shrink-0 rounded-full ring-4 ring-paper', EVENT_STYLE[e.type])} />
      <div className="min-w-0 flex-1">
        <p className="break-words text-sm font-semibold text-ink">{e.type === 'comment' ? e.text : t(`ev_${e.type}`)}</p>
        {e.type !== 'comment' && e.text && <p className="mt-0.5 text-[13px] text-muted">{e.text}</p>}
        <p className="mt-0.5 text-xs text-faint">
          {e.name} · {ago(e.at)}
        </p>
      </div>
    </li>
  );
};

/** Before / after. With two photos it becomes a drag-to-compare slider. */
const BeforeAfter: React.FC<{ issue: Issue }> = ({ issue }) => {
  const { t } = useT();
  const [x, setX] = useState(50);
  const before = usePhoto(issue, 'before');
  const after = usePhoto(issue, 'after');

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
          <Photo src={p.src} category={issue.category} className="aspect-square w-full" iconClass="h-9 w-9" />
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
    await store.act(issue.id, (who) => submitFix(who, note, d, !!photo), photo);
    onClose();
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

const RejectSheet: React.FC<{ issue: Issue; onClose: () => void }> = ({ issue, onClose }) => {
  const store = useStore();
  const { t } = useT();
  const [reason, setReason] = useState('');
  return (
    <Sheet
      title={t('reject_title')}
      onClose={onClose}
      z={60}
      footer={
        <div className="pb-2">
          <PrimaryButton
            tone="danger"
            onClick={async () => {
              onClose();
              await store.act(issue.id, (who) => rejectFix(who, reason));
            }}
          >
            <ThumbsDown className="h-4 w-4" />
            {t('not_fixed')}
          </PrimaryButton>
        </div>
      }
    >
      <div className="p-4">
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={140}
          rows={3}
          placeholder={t('reject_ph')}
          className="w-full rounded-xl border border-line bg-card px-4 py-3 text-[15px] outline-none focus:border-brand-600"
        />
      </div>
    </Sheet>
  );
};
