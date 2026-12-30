import React, { useRef, useState } from 'react';
import {
  AlertTriangle, Camera, CheckCircle2, ChevronLeft, CircleAlert, Clock, Construction, Droplets, Eye,
  Lightbulb, Loader2, Trash2, Trees, Waves, Wrench, X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useT } from '../lib/i18n';
import { categoryById, isOverdue, isVerified, sectorById, slaOf } from '../lib/noida';
import type { CategoryId, Issue } from '../lib/types';
import { cn, compressImage } from '../lib/utils';

export const CAT_ICON: Record<CategoryId, React.ElementType> = {
  road: Construction,
  garbage: Trash2,
  light: Lightbulb,
  water: Droplets,
  drain: Waves,
  park: Trees,
  other: CircleAlert,
};

export const STATUS_COLOR = {
  open: '#c26a05',
  late: '#c8331f',
  in_progress: '#2158d0',
  fix_submitted: '#6d3fd6',
  resolved: '#0e7c66',
};

export const pinColor = (i: Issue) => (isOverdue(i) && i.status !== 'fix_submitted' ? STATUS_COLOR.late : STATUS_COLOR[i.status]);

export const StatusPill: React.FC<{ issue: Issue; className?: string }> = ({ issue, className }) => {
  const { t } = useT();
  const map = {
    open: { cls: 'bg-open-bg text-open', icon: Clock, label: isVerified(issue) ? t('st_verified') : t('st_open') },
    in_progress: { cls: 'bg-work-bg text-work', icon: Wrench, label: t('st_in_progress') },
    fix_submitted: { cls: 'bg-check-bg text-check', icon: Eye, label: t('st_fix_submitted') },
    resolved: { cls: 'bg-brand-50 text-brand-700', icon: CheckCircle2, label: t('st_resolved') },
  }[issue.status];
  const Icon = map.icon;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold', map.cls, className)}>
      <Icon className="h-3 w-3" />
      {map.label}
    </span>
  );
};

export const OverdueChip: React.FC<{ issue: Issue }> = ({ issue }) => {
  const { t } = useT();
  if (!isOverdue(issue)) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-late-bg px-2 py-0.5 text-[11px] font-semibold text-late">
      <AlertTriangle className="h-3 w-3" />
      {t('overdue_by', { n: Math.max(1, slaOf(issue).overdueDays) })}
    </span>
  );
};

/** Photo, or a calm category tile when there is no photo (sample data has none). */
export const Photo: React.FC<{ src?: string; category: CategoryId; className?: string; iconClass?: string }> = ({
  src, category, className, iconClass,
}) => {
  const cat = categoryById(category);
  const Icon = CAT_ICON[category];
  if (src) return <img src={src} alt="" className={cn('object-cover', className)} />;
  return (
    <div className={cn('flex items-center justify-center', className)} style={{ background: cat.tint }}>
      <Icon className={cn('h-7 w-7', iconClass)} style={{ color: cat.color }} strokeWidth={1.75} />
    </div>
  );
};

export const IssueRow: React.FC<{ issue: Issue; onClick: () => void }> = ({ issue, onClick }) => {
  const { t, ago } = useT();
  return (
    <button
      onClick={onClick}
      className="flex w-full items-stretch gap-3 rounded-2xl border border-line bg-card p-2.5 text-left transition active:scale-[0.99]"
    >
      <Photo src={issue.photo} category={issue.category} className="h-[76px] w-[76px] shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill issue={issue} />
          <OverdueChip issue={issue} />
          {issue.hidden && <span className="rounded-full bg-late-bg px-2 py-0.5 text-[11px] font-semibold text-late">{t('under_review')}</span>}
        </div>
        <p className="mt-1.5 truncate text-[15px] font-semibold leading-tight text-ink">{issue.title}</p>
        <p className="mt-1 truncate text-xs text-muted">
          {sectorById(issue.sectorId).name}
          {issue.landmark ? ` · ${issue.landmark}` : ''}
        </p>
        <p className="mt-1 flex items-center gap-2 text-[11px] text-faint">
          <span>{ago(issue.createdAt)}</span>
          {issue.seenBy.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" />
              {t('seen_n', { n: issue.seenBy.length })}
            </span>
          )}
        </p>
      </div>
    </button>
  );
};

/** Full-height panel that slides up inside the app frame. */
export const Sheet: React.FC<{
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onBack?: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  z?: number;
}> = ({ title, subtitle, onClose, onBack, children, footer, z = 40 }) => (
  <motion.div
    initial={{ y: '100%' }}
    animate={{ y: 0 }}
    exit={{ y: '100%' }}
    transition={{ type: 'tween', duration: 0.26, ease: [0.32, 0.72, 0, 1] }}
    className="absolute inset-0 flex flex-col bg-paper"
    style={{ zIndex: z }}
    role="dialog"
    aria-modal="true"
  >
    <header className="safe-top flex shrink-0 items-center gap-2 border-b border-line bg-card px-3 py-2.5">
      <button
        onClick={onBack ?? onClose}
        aria-label={onBack ? 'Back' : 'Close'}
        className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-paper"
      >
        {onBack ? <ChevronLeft className="h-5 w-5" /> : <X className="h-5 w-5" />}
      </button>
      <div className="min-w-0 flex-1">
        {title && <h2 className="truncate text-base font-bold leading-tight">{title}</h2>}
        {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
      </div>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    {footer && <div className="safe-bottom shrink-0 border-t border-line bg-card px-4 pt-3">{footer}</div>}
  </motion.div>
);

export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'brand' | 'plain' | 'danger' }> = ({
  className, tone = 'brand', ...props
}) => (
  <button
    {...props}
    className={cn(
      'flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition active:scale-[0.98] disabled:opacity-45',
      tone === 'brand' && 'bg-brand-600 text-white hover:bg-brand-700',
      tone === 'plain' && 'border border-line bg-card text-ink hover:bg-paper',
      tone === 'danger' && 'border border-late/25 bg-late-bg text-late',
      className,
    )}
  />
);

/** Opens the phone camera (or a file picker on desktop) and returns a compressed JPEG. */
export const PhotoButton: React.FC<{
  onPhoto: (dataUrl: string) => void;
  camera?: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ onPhoto, camera = true, children, className }) => {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        {...(camera ? { capture: 'environment' as const } : {})}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setBusy(true);
          try {
            onPhoto(await compressImage(file));
          } catch {
            // Unreadable file — leave the form as it was.
          } finally {
            setBusy(false);
          }
        }}
      />
      <button type="button" onClick={() => ref.current?.click()} className={className} disabled={busy}>
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : children}
      </button>
    </>
  );
};

export const CameraTile: React.FC<{ photo?: string; onPhoto: (p: string) => void; label: string; retake: string }> = ({
  photo, onPhoto, label, retake,
}) =>
  photo ? (
    <div className="relative overflow-hidden rounded-2xl">
      <img src={photo} alt="" className="aspect-[4/3] w-full object-cover" />
      <PhotoButton
        onPhoto={onPhoto}
        className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-ink/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur"
      >
        <Camera className="h-3.5 w-3.5" />
        {retake}
      </PhotoButton>
    </div>
  ) : (
    <PhotoButton
      onPhoto={onPhoto}
      className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50 text-brand-700"
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/25">
        <Camera className="h-7 w-7" />
      </span>
      <span className="text-[15px] font-semibold">{label}</span>
    </PhotoButton>
  );

export const Logo: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <img src="/icon-192.png" alt="" width={size} height={size} className="rounded-[28%]" />
);
