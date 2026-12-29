/**
 * Official complaint channels for Noida and the follow-up logic around them.
 *
 * The numbers below come from public directories and news explainers (checked 29 Dec 2026).
 * The Noida Authority website did not load at that time, so confirm each one before wide use.
 */
import { categoryById, sectorName } from './noida';
import type { CategoryId, ChannelId, Filing, Issue, Lang } from './types';

export interface Channel {
  id: ChannelId;
  label: Record<Lang, string>;
  kind: 'whatsapp' | 'call';
  /** WhatsApp: full international number. Call: number to dial. */
  number: string;
  /** How the number is shown to the person. */
  display: string;
  website?: string;
}

export const CHANNELS: Record<ChannelId, Channel> = {
  noida_wa: {
    id: 'noida_wa',
    label: { en: 'Noida Authority on WhatsApp', hi: 'नोएडा प्राधिकरण (WhatsApp)' },
    kind: 'whatsapp',
    number: '919205559204',
    display: '92055 59204',
  },
  streetlight: {
    id: 'streetlight',
    label: { en: 'Streetlight helpline', hi: 'स्ट्रीट लाइट हेल्पलाइन' },
    kind: 'call',
    number: '18001029574',
    display: '1800 102 9574',
  },
  power: {
    id: 'power',
    label: { en: 'Electricity helpline (PVVNL)', hi: 'बिजली हेल्पलाइन (PVVNL)' },
    kind: 'call',
    number: '1912',
    display: '1912',
  },
  jansunwai: {
    id: 'jansunwai',
    label: { en: 'UP Jansunwai (CM helpline)', hi: 'यूपी जनसुनवाई (मुख्यमंत्री हेल्पलाइन)' },
    kind: 'call',
    number: '1076',
    display: '1076',
    website: 'https://jansunwai.up.nic.in/',
  },
};

export const firstChannel = (category: CategoryId): ChannelId =>
  category === 'light' ? 'streetlight' : category === 'power' ? 'power' : 'noida_wa';

const DAY = 86400000;

export type NextStep =
  | { kind: 'file'; channel: ChannelId }
  | { kind: 'wait'; channel: ChannelId; dueAt: number; last: Filing }
  | { kind: 'reminder'; channel: ChannelId; last: Filing }
  | { kind: 'escalation'; channel: 'jansunwai'; last: Filing }
  | null;

/**
 * What the person who filed should do now.
 * File → wait one target period → remind once → wait again → take it to Jansunwai.
 * On Jansunwai, keep reminding once per target period.
 */
export function nextStep(issue: Issue, userId: string, now = Date.now()): NextStep {
  if (issue.status !== 'open') return null;
  // Count only filings made since the last time it was reopened.
  const reopenedAt = [...issue.timeline].reverse().find((e) => e.type === 'reopened')?.at ?? 0;
  const mine = issue.filings.filter((f) => f.by === userId);
  if (!mine.length) return { kind: 'file', channel: firstChannel(issue.category) };
  const last = mine[mine.length - 1];
  const period = categoryById(issue.category).slaDays * DAY;
  // A fix that failed the check needs a follow-up straight away.
  const dueAt = reopenedAt > last.at ? reopenedAt : last.at + period;
  if (now < dueAt) return { kind: 'wait', channel: last.channel, dueAt, last };
  if (last.channel === 'jansunwai') return { kind: 'reminder', channel: 'jansunwai', last };
  if (last.kind === 'file') return { kind: 'reminder', channel: last.channel, last };
  return { kind: 'escalation', channel: 'jansunwai', last };
}

export const mapLink = (lat: number, lng: number) => `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

const date = (at: number, lang: Lang) =>
  new Date(at).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** The complaint, written out so it can be sent or read to the operator. */
export function complaintText(
  issue: Issue,
  kind: Filing['kind'],
  userName: string,
  lang: Lang,
  userId: string,
  now = Date.now(),
): string {
  const hi = lang === 'hi';
  const cat = categoryById(issue.category).label[lang];
  const place = [issue.landmark, sectorName(issue.sectorId, lang), hi ? 'नोएडा' : 'Noida'].filter(Boolean).join(', ');
  const first = issue.filings.find((f) => f.by === userId && f.ref) ?? issue.filings.find((f) => f.ref);
  const days = Math.max(1, Math.floor((now - issue.createdAt) / DAY));
  const head =
    kind === 'file'
      ? hi ? `शिकायत: ${cat}` : `Complaint: ${cat}`
      : kind === 'reminder'
        ? hi ? `अनुस्मारक: ${cat} की शिकायत अभी हल नहीं हुई` : `Reminder: ${cat} complaint still not resolved`
        : hi ? `शिकायत आगे बढ़ाने का अनुरोध: ${cat}` : `Escalation request: ${cat} complaint not resolved`;
  const lines = [
    head,
    '',
    issue.title,
    issue.note,
    '',
    `${hi ? 'जगह' : 'Location'}: ${place}`,
    `${hi ? 'नक्शा' : 'Map'}: ${mapLink(issue.lat, issue.lng)}`,
    `${hi ? 'पहली बार दर्ज' : 'First noted'}: ${date(issue.createdAt, lang)} (${days} ${hi ? 'दिन पहले' : days === 1 ? 'day ago' : 'days ago'})`,
    issue.seenBy.length
      ? hi ? `${issue.seenBy.length} और लोगों ने पुष्टि की है` : `Also confirmed by ${issue.seenBy.length} other ${issue.seenBy.length === 1 ? 'person' : 'people'}`
      : '',
    kind !== 'file' && first
      ? `${hi ? 'पिछली शिकायत संख्या' : 'Earlier complaint number'}: ${first.ref} (${CHANNELS[first.channel].label[lang]}, ${date(first.at, lang)})`
      : '',
    '',
    hi ? 'कृपया कार्रवाई करें और शिकायत संख्या बताएँ।' : 'Please take action and share the complaint number.',
    userName,
  ];
  // Drop empty optional lines but keep single blank separators.
  return lines.filter((l, i) => l !== '' || (lines[i - 1] !== '' && i > 0)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export const channelUrl = (c: Channel, text: string) =>
  c.kind === 'whatsapp' ? `https://wa.me/${c.number}?text=${encodeURIComponent(text)}` : `tel:${c.number}`;
