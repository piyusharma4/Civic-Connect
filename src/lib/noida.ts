import type { CategoryId, Issue, Lang } from './types';

export interface Sector {
  id: string;
  lat: number;
  lng: number;
}

/**
 * Approximate centre points of a few sectors, used only to suggest a sector number.
 * The person can always correct it. Production needs real boundary polygons.
 */
export const SECTOR_POINTS: Sector[] = [
  { id: '12', lat: 28.5975, lng: 77.342 },
  { id: '15', lat: 28.5855, lng: 77.3105 },
  { id: '18', lat: 28.5706, lng: 77.326 },
  { id: '37', lat: 28.565, lng: 77.344 },
  { id: '44', lat: 28.554, lng: 77.338 },
  { id: '50', lat: 28.572, lng: 77.364 },
  { id: '62', lat: 28.621, lng: 77.365 },
  { id: '76', lat: 28.569, lng: 77.383 },
  { id: '93', lat: 28.528, lng: 77.383 },
  { id: '104', lat: 28.539, lng: 77.368 },
  { id: '125', lat: 28.544, lng: 77.333 },
  { id: '137', lat: 28.511, lng: 77.408 },
];

export const NOIDA_CENTER = { lat: 28.566, lng: 77.356 };
export const BOUNDS = { minLat: 28.4, maxLat: 28.66, minLng: 77.28, maxLng: 77.52 };
export const MAX_SECTOR = 168;

export const inNoida = (lat: number, lng: number) =>
  lat >= BOUNDS.minLat && lat <= BOUNDS.maxLat && lng >= BOUNDS.minLng && lng <= BOUNDS.maxLng;

export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Suggested sector for a pin, or null when no known centre is within 1.5 km. */
export function suggestSector(lat: number, lng: number): string | null {
  let best: string | null = null;
  let bestD = 1500;
  for (const s of SECTOR_POINTS) {
    const d = distanceM(lat, lng, s.lat, s.lng);
    if (d < bestD) {
      bestD = d;
      best = s.id;
    }
  }
  return best;
}

export const isSector = (s: string) => /^\d{1,3}$/.test(s) && +s >= 1 && +s <= MAX_SECTOR;
export const sectorName = (id: string, lang: Lang = 'en') => (lang === 'hi' ? `सेक्टर ${id}` : `Sector ${id}`);
export const sectorCentre = (id: string) => SECTOR_POINTS.find((s) => s.id === id) ?? NOIDA_CENTER;

export interface Category {
  id: CategoryId;
  label: Record<Lang, string>;
  /** Short default title used when the reporter does not type anything. */
  defaultTitle: Record<Lang, string>;
  /** Department that would normally own this kind of work. Routing here is illustrative. */
  dept: Record<Lang, string>;
  /** Days after which the app suggests following up. Our own targets, not official SLAs. */
  slaDays: number;
  color: string;
  tint: string;
}

export const CATEGORIES: Category[] = [
  {
    id: 'road',
    label: { en: 'Road & pothole', hi: 'सड़क / गड्ढा' },
    defaultTitle: { en: 'Pothole on the road', hi: 'सड़क पर गड्ढा' },
    dept: { en: 'Civil / Roads', hi: 'सिविल / सड़क विभाग' },
    slaDays: 7,
    color: '#B45309',
    tint: '#FBF0DE',
  },
  {
    id: 'garbage',
    label: { en: 'Garbage', hi: 'कचरा' },
    defaultTitle: { en: 'Garbage not collected', hi: 'कचरा नहीं उठा' },
    dept: { en: 'Public Health / Sanitation', hi: 'जन स्वास्थ्य / सफ़ाई' },
    slaDays: 2,
    color: '#4D7C0F',
    tint: '#EEF5DF',
  },
  {
    id: 'light',
    label: { en: 'Streetlight', hi: 'स्ट्रीट लाइट' },
    defaultTitle: { en: 'Streetlight not working', hi: 'स्ट्रीट लाइट बंद है' },
    dept: { en: 'Electrical & Mechanical', hi: 'विद्युत विभाग' },
    slaDays: 3,
    color: '#A16207',
    tint: '#FBF4D5',
  },
  {
    id: 'water',
    label: { en: 'Water supply', hi: 'पानी' },
    defaultTitle: { en: 'Water pipe leaking', hi: 'पानी की पाइप लीक' },
    dept: { en: 'Jal / Water', hi: 'जल विभाग' },
    slaDays: 2,
    color: '#0369A1',
    tint: '#E1F1FB',
  },
  {
    id: 'drain',
    label: { en: 'Drain & sewer', hi: 'नाली / सीवर' },
    defaultTitle: { en: 'Drain blocked or overflowing', hi: 'नाली जाम / ओवरफ़्लो' },
    dept: { en: 'Jal / Sewer', hi: 'जल / सीवर विभाग' },
    slaDays: 3,
    color: '#57534E',
    tint: '#EFEDEA',
  },
  {
    id: 'park',
    label: { en: 'Park & trees', hi: 'पार्क / पेड़' },
    defaultTitle: { en: 'Park needs attention', hi: 'पार्क की देखभाल चाहिए' },
    dept: { en: 'Horticulture', hi: 'उद्यान विभाग' },
    slaDays: 10,
    color: '#15803D',
    tint: '#E2F4E7',
  },
  {
    id: 'power',
    label: { en: 'Electricity', hi: 'बिजली' },
    defaultTitle: { en: 'Power cut or electrical fault', hi: 'बिजली कटौती या खराबी' },
    dept: { en: 'Electricity distributor', hi: 'बिजली वितरण कंपनी' },
    slaDays: 1,
    color: '#B91C1C',
    tint: '#FDE8E8',
  },
  {
    id: 'other',
    label: { en: 'Something else', hi: 'कुछ और' },
    defaultTitle: { en: 'Civic problem', hi: 'नागरिक समस्या' },
    dept: { en: 'General', hi: 'सामान्य' },
    slaDays: 7,
    color: '#475569',
    tint: '#EAEEF2',
  },
];

export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

const DAY = 86400000;

/** Community threshold after which a report counts as verified. */
export const VERIFY_THRESHOLD = 3;
/** Independent confirmations needed to close a fix when the reporter has not answered. */
export const CONFIRM_THRESHOLD = 2;
/** A proof photo taken further than this from the spot is flagged. */
export const PROOF_RADIUS_M = 150;

export interface Sla {
  daysLeft: number;
  overdueDays: number;
  late: boolean;
}

export function slaOf(issue: Issue, now = Date.now()): Sla {
  const dueAt = issue.createdAt + categoryById(issue.category).slaDays * DAY;
  const end = issue.status === 'resolved' && issue.resolvedAt ? issue.resolvedAt : now;
  return {
    daysLeft: Math.max(0, Math.ceil((dueAt - end) / DAY)),
    overdueDays: Math.max(0, Math.floor((end - dueAt) / DAY)),
    late: end > dueAt,
  };
}

export const isOverdue = (i: Issue, now = Date.now()) => i.status !== 'resolved' && slaOf(i, now).late;
export const isVerified = (i: Issue) => i.seenBy.length >= VERIFY_THRESHOLD;
