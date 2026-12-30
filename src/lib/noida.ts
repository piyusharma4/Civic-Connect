import type { CategoryId, Issue, Lang } from './types';

export interface Sector {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/** Sectors that are not in the pilot list yet. Reports there are kept, but no listed sector is blamed for them. */
export const OTHER_SECTOR: Sector = { id: 'other', name: 'Rest of Noida', lat: 28.566, lng: 77.356 };
/** A pin further than this from every listed centre belongs to OTHER_SECTOR. */
const SECTOR_RADIUS_M = 1500;

/**
 * Pilot sectors with approximate centre points. A pin is assigned to the nearest centre.
 * Production needs the real sector / work-circle boundary polygons from Noida Authority GIS.
 */
export const SECTORS: Sector[] = [
  { id: '12', name: 'Sector 12', lat: 28.5975, lng: 77.342 },
  { id: '15', name: 'Sector 15', lat: 28.5855, lng: 77.3105 },
  { id: '18', name: 'Sector 18', lat: 28.5706, lng: 77.326 },
  { id: '37', name: 'Sector 37', lat: 28.565, lng: 77.344 },
  { id: '44', name: 'Sector 44', lat: 28.554, lng: 77.338 },
  { id: '50', name: 'Sector 50', lat: 28.572, lng: 77.364 },
  { id: '62', name: 'Sector 62', lat: 28.621, lng: 77.365 },
  { id: '76', name: 'Sector 76', lat: 28.569, lng: 77.383 },
  { id: '93', name: 'Sector 93', lat: 28.528, lng: 77.383 },
  { id: '104', name: 'Sector 104', lat: 28.539, lng: 77.368 },
  { id: '125', name: 'Sector 125', lat: 28.544, lng: 77.333 },
  { id: '137', name: 'Sector 137', lat: 28.511, lng: 77.408 },
];

export const NOIDA_CENTER = { lat: 28.566, lng: 77.356 };
const BOUNDS = { minLat: 28.4, maxLat: 28.66, minLng: 77.28, maxLng: 77.52 };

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

export function nearestSector(lat: number, lng: number): Sector {
  let best = OTHER_SECTOR;
  let bestD = SECTOR_RADIUS_M;
  for (const s of SECTORS) {
    const d = distanceM(lat, lng, s.lat, s.lng);
    if (d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export const sectorById = (id: string) => SECTORS.find((s) => s.id === id) ?? OTHER_SECTOR;

export interface Category {
  id: CategoryId;
  label: Record<Lang, string>;
  /** Short default title used when the reporter does not type anything. */
  defaultTitle: Record<Lang, string>;
  /** Department that would normally own this kind of work. Routing here is illustrative. */
  dept: Record<Lang, string>;
  /** Target number of days to fix. These are product targets, not official SLAs. */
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
    id: 'other',
    label: { en: 'Something else', hi: 'कुछ और' },
    defaultTitle: { en: 'Civic problem', hi: 'नागरिक समस्या' },
    dept: { en: 'General', hi: 'सामान्य' },
    slaDays: 7,
    color: '#475569',
    tint: '#EAEEF2',
  },
];

export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[6];

const DAY = 86400000;

/** Community threshold after which a report counts as verified. */
export const VERIFY_THRESHOLD = 3;
/** Independent confirmations needed to close a fix when the reporter has not answered. */
export const CONFIRM_THRESHOLD = 2;
/** A proof photo taken further than this from the spot is flagged. */
export const PROOF_RADIUS_M = 150;

export interface Sla {
  dueAt: number;
  daysLeft: number;
  overdueDays: number;
  /** 0 = on time, 1–3 = escalation level reached. */
  level: 0 | 1 | 2 | 3;
}

/** Deadline and escalation level. Each further SLA period missed moves the issue one level up. */
export function slaOf(issue: Issue, now = Date.now()): Sla {
  const sla = categoryById(issue.category).slaDays;
  const dueAt = issue.createdAt + sla * DAY;
  // The clock stops when a fix is posted: waiting for neighbours to check it is not the fixer's delay.
  // If they say "not fixed", the fix is cleared and the clock runs on.
  const end = issue.fix?.at ?? issue.resolvedAt ?? now;
  const overdueDays = Math.max(0, Math.floor((end - dueAt) / DAY));
  const daysLeft = Math.max(0, Math.ceil((dueAt - end) / DAY));
  const late = end > dueAt;
  const level = !late ? 0 : (Math.min(3, 1 + Math.floor(overdueDays / sla)) as 1 | 2 | 3);
  return { dueAt, daysLeft, overdueDays, level };
}

export const ESCALATION: Record<1 | 2 | 3, Record<Lang, string>> = {
  1: { en: 'Level 1 · Junior Engineer', hi: 'स्तर 1 · जूनियर इंजीनियर' },
  2: { en: 'Level 2 · Senior Manager', hi: 'स्तर 2 · वरिष्ठ प्रबंधक' },
  3: { en: 'Level 3 · Head of department', hi: 'स्तर 3 · विभाग प्रमुख' },
};

export const isVerified = (i: Issue) => i.seenBy.length >= VERIFY_THRESHOLD;
export const isOverdue = (i: Issue, now = Date.now()) => i.status !== 'resolved' && slaOf(i, now).level > 0;
