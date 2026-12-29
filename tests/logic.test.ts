import { describe, expect, it } from 'vitest';
import { addFiling, confirmFix, newIssue, rejectFix, submitFix } from '../src/lib/actions';
import { complaintText, nextStep } from '../src/lib/channels';
import { suggestSector } from '../src/lib/noida';

const DAY = 86400000;
const me = { id: 'u1', name: 'Asha' };
const other = { id: 'u2', name: 'Bala' };
const start = Date.UTC(2026, 11, 1);
const road = newIssue(me, {
  id: 'r', category: 'road', title: 'Pothole', note: '', landmark: '', lat: 28.621, lng: 77.365, sectorId: '62', hasPhoto: false,
}, start);

describe('follow-up steps', () => {
  it('goes file, wait, reminder, escalation', () => {
    expect(nextStep(road, me.id, start)?.kind).toBe('file');
    const filed = addFiling(me, 'noida_wa', 'file', 'A1', start)(road)!;
    expect(nextStep(filed, me.id, start + DAY)?.kind).toBe('wait');
    expect(nextStep(filed, me.id, start + 8 * DAY)?.kind).toBe('reminder');
    const reminded = addFiling(me, 'noida_wa', 'reminder', '', start + 8 * DAY)(filed)!;
    expect(nextStep(reminded, me.id, start + 9 * DAY)?.kind).toBe('wait');
    const step = nextStep(reminded, me.id, start + 16 * DAY);
    expect(step?.kind).toBe('escalation');
    expect(step?.channel).toBe('jansunwai');
    const text = complaintText(reminded, 'escalation', 'Asha', 'en', me.id, start + 16 * DAY);
    expect(text).toContain('Earlier complaint number: A1');
    expect(text).toContain('16 days ago');
  });

  it('asks for a follow-up straight away when a fix is rejected', () => {
    const filed = addFiling(me, 'noida_wa', 'file', '', start)(road)!;
    const claimed = submitFix(other, '', null, false, start + DAY)(filed)!;
    expect(nextStep(claimed, me.id, start + DAY)).toBeNull();
    const back = rejectFix(me, 'not done', start + 2 * DAY)(claimed)!;
    expect(nextStep(back, me.id, start + 2 * DAY)?.kind).toBe('reminder');
  });

  it('never lets the fixer confirm their own work', () => {
    const claimed = submitFix(other, '', null, false, start)(road)!;
    expect(confirmFix(other)(claimed)).toBeNull();
    expect(confirmFix(me)(claimed)!.status).toBe('resolved');
  });
});

describe('sector suggestion', () => {
  it('only suggests a sector when the pin is close to a known one', () => {
    expect(suggestSector(28.621, 77.365)).toBe('62');
    expect(suggestSector(28.45, 77.5)).toBeNull();
  });
});
