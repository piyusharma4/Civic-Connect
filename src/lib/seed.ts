import { categoryById, SECTORS } from './noida';
import type { Actor, CategoryId, Issue, Status, TimelineEvent } from './types';

/**
 * Sample data so the app is not empty on first launch.
 * Everything here is illustrative — names, groups and outcomes are invented.
 */

const DAY = 86400000;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CITIZENS = [
  'Ananya Verma', 'Rohit Gupta', 'Sunita Yadav', 'Imran Khan', 'Neha Bansal', 'Arvind Tiwari',
  'Pooja Mishra', 'Harpreet Singh', 'Kavita Joshi', 'Manoj Chauhan', 'Ritu Agarwal', 'Deepak Rawat',
  'Farah Siddiqui', 'Sanjay Bhatia', 'Meera Nair', 'Vikas Tyagi',
];

const NGOS = ['Safai Saathi (sample NGO)', 'Green Sector Volunteers (sample)', 'RWA volunteers (sample)'];

const TEMPLATES: Record<CategoryId, { titles: string[]; notes: string[] }> = {
  road: {
    titles: ['Deep pothole near the turn', 'Broken road after cable digging', 'Footpath tiles missing', 'Speed breaker broken'],
    notes: ['Two-wheelers are slipping here, especially at night.', 'Dug up weeks ago and never repaired.', 'Elderly people are forced to walk on the road.'],
  },
  garbage: {
    titles: ['Garbage dump at the corner', 'Dustbin overflowing for days', 'Construction waste left on road', 'Garbage being burnt in open'],
    notes: ['Not collected for many days, bad smell and stray dogs.', 'Collection van is skipping this lane.', 'Smoke is entering nearby houses.'],
  },
  light: {
    titles: ['Streetlight not working', 'Whole lane is dark at night', 'Streetlight flickering', 'Light pole wire exposed'],
    notes: ['Three poles in a row are off. Unsafe for women walking home.', 'Has been off since last week.', 'Open wire at child height — dangerous.'],
  },
  water: {
    titles: ['Water pipe leaking on road', 'No water supply since morning', 'Dirty water in tap', 'Tanker water wasted daily'],
    notes: ['Clean water has been flowing onto the road for days.', 'Whole block is affected.', 'Water is yellow and smells.'],
  },
  drain: {
    titles: ['Drain overflowing onto road', 'Open manhole cover missing', 'Waterlogging after rain', 'Sewer blocked in back lane'],
    notes: ['Sewage water outside houses, mosquitoes breeding.', 'Open manhole on a busy road — very risky.', 'Road goes under water after 20 minutes of rain.'],
  },
  park: {
    titles: ['Park swings broken', 'Fallen tree blocking path', 'Park lights not working', 'Park full of weeds and litter'],
    notes: ['Children are getting hurt on the broken swing.', 'Tree fell in the storm and is still lying there.', 'Nobody has cleaned the park this month.'],
  },
  other: {
    titles: ['Stray cattle on main road', 'Illegal parking blocking gate', 'Hoarding about to fall'],
    notes: ['Causing jams every evening.', 'Ambulance could not enter last week.'],
  },
};

const LANDMARKS = [
  'Near main market', 'Opposite community centre', 'Near metro station gate', 'Behind the mandir',
  'Near government school', 'Block C main road', 'Near mother dairy booth', 'Opposite petrol pump',
  'Near bus stand', 'Park gate no. 2', 'Near gurudwara', 'Block A back lane', 'Near sabzi mandi',
];

const CAT_WEIGHTS: [CategoryId, number][] = [
  ['road', 24], ['garbage', 24], ['light', 16], ['drain', 14], ['water', 10], ['park', 8], ['other', 4],
];

/** How responsive each sample sector is — gives the scoreboard a believable spread. */
const PERFORMANCE: Record<string, number> = {
  '12': 0.38, '15': 0.66, '18': 0.58, '37': 0.74, '44': 0.82, '50': 0.62,
  '62': 0.52, '76': 0.45, '93': 0.7, '104': 0.3, '125': 0.78, '137': 0.42,
};

const authority = (dept: string): Actor => ({ id: 'auth-sample', name: `${dept} team (sample)`, role: 'authority', org: 'Authority' });

export function seedIssues(now = Date.now()): Issue[] {
  const r = rng(20261126);
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  const pickCat = (): CategoryId => {
    let x = r() * 100;
    for (const [c, w] of CAT_WEIGHTS) {
      if ((x -= w) < 0) return c;
    }
    return 'other';
  };
  const citizen = (): Actor => {
    const i = Math.floor(r() * CITIZENS.length);
    return { id: `u${i}`, name: CITIZENS[i], role: 'citizen' };
  };
  const seen = (n: number) => Array.from({ length: n }, (_, i) => `n${i}`);

  const out: Issue[] = [];
  let n = 0;

  for (const s of SECTORS) {
    const count = 5 + Math.floor(r() * 3);
    for (let k = 0; k < count; k++) {
      const category = pickCat();
      const cat = categoryById(category);
      const tpl = TEMPLATES[category];
      const ageDays = 1 + r() * 38;
      const createdAt = Math.round(now - ageDays * DAY);
      const reporter = citizen();
      const timeline: TimelineEvent[] = [{ at: createdAt, type: 'reported', actor: reporter.name, role: 'citizen' }];
      const seenCount = Math.floor(r() * 16);
      if (seenCount >= 3) timeline.push({ at: createdAt + 0.2 * DAY, type: 'verified', actor: '' });

      const roll = r();
      const who = r();
      const fixer: Actor =
        who < 0.55 ? authority(cat.dept.en) : who < 0.8 ? { id: `ngo${Math.floor(r() * 3)}`, name: pick(NGOS), role: 'ngo' } : citizen();

      let status: Status = 'open';
      let resolvedAt: number | undefined;
      let assignee: Actor | undefined;
      let fix: Issue['fix'];

      if (roll < PERFORMANCE[s.id]) {
        // Resolved — some on time, some late.
        const took = cat.slaDays * (0.25 + r() * 1.5) * DAY;
        resolvedAt = Math.min(now - 0.1 * DAY, createdAt + took);
        const takenAt = createdAt + (resolvedAt - createdAt) * 0.3;
        const fixAt = createdAt + (resolvedAt - createdAt) * 0.85;
        status = 'resolved';
        assignee = fixer;
        fix = { by: fixer, at: fixAt, distanceM: Math.round(4 + r() * 40), confirms: [reporter.id, 'n1'], rejects: [] };
        timeline.push(
          { at: takenAt, type: 'taken', actor: fixer.name, role: fixer.role },
          { at: fixAt, type: 'fix', actor: fixer.name, role: fixer.role },
          { at: resolvedAt, type: 'resolved', actor: reporter.name, role: 'citizen' },
        );
      } else if (ageDays > 2 && r() < 0.18) {
        status = 'fix_submitted';
        assignee = fixer;
        const fixAt = now - r() * 1.5 * DAY;
        fix = { by: fixer, at: fixAt, distanceM: Math.round(4 + r() * 60), confirms: r() < 0.4 ? ['n1'] : [], rejects: [] };
        timeline.push(
          { at: createdAt + (fixAt - createdAt) * 0.4, type: 'taken', actor: fixer.name, role: fixer.role },
          { at: fixAt, type: 'fix', actor: fixer.name, role: fixer.role },
        );
      } else if (ageDays > 1.5 && r() < 0.3) {
        status = 'in_progress';
        assignee = fixer;
        timeline.push({ at: createdAt + Math.min(ageDays * 0.5, 3) * DAY, type: 'taken', actor: fixer.name, role: fixer.role });
      }

      out.push({
        id: `s${++n}`,
        category,
        title: pick(tpl.titles),
        note: pick(tpl.notes),
        landmark: pick(LANDMARKS),
        lat: s.lat + (r() - 0.5) * 0.011,
        lng: s.lng + (r() - 0.5) * 0.013,
        sectorId: s.id,
        createdAt,
        reporter,
        seenBy: seen(seenCount),
        status,
        assignee,
        fix,
        resolvedAt,
        reopenCount: status !== 'resolved' && r() < 0.08 ? 1 : 0,
        timeline: timeline.sort((a, b) => a.at - b.at),
        sample: true,
      });
    }
  }

  return out.sort((a, b) => b.createdAt - a.createdAt);
}
