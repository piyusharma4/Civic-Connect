/**
 * Two pretend phones against the local Firebase emulators, using the real app code and rules.
 * Run: npm run test:rules
 */
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addComment, addFiling, confirmFix, flag, newIssue, rejectFix, reopen, submitFix, toggleSeen } from '../src/lib/actions';
import { connectShared } from '../src/lib/backend/firebase';
import type { Backend } from '../src/lib/backend/types';
import type { Issue } from '../src/lib/types';

const PROJECT = 'demo-civic';
const PHOTO = 'data:image/jpeg;base64,' + 'A'.repeat(2000);

let env: RulesTestEnvironment;
type Phone = { userId: string; backend: Backend; who: { id: string; name: string } };
let asha: Phone, bala: Phone, chetan: Phone;

const phone = async (name: string): Promise<Phone> => {
  const { userId, backend } = await connectShared({
    config: { apiKey: 'demo-key', projectId: PROJECT, appId: 'demo' },
    emulator: { firestorePort: 8085, authPort: 9099 },
    name,
  });
  return { userId, backend, who: { id: userId, name } };
};

/** What the server holds, read past the rules. */
const read = async (_p: Phone, id: string) => {
  let out: Issue | undefined;
  await env.withSecurityRulesDisabled(async (ctx) => {
    const snap = await ctx.firestore().doc(`reports/${id}`).get();
    out = snap.exists ? ({ ...(snap.data() as Issue), id }) : undefined;
  });
  return out;
};

const report = async (p: Phone, id: string, photo?: string) => {
  await p.backend.create(
    newIssue(p.who, {
      id, category: 'road', title: 'Pothole', note: 'Deep', landmark: 'Gate 2', lat: 28.62, lng: 77.36,
      sectorId: '62', hasPhoto: !!photo,
    }),
    photo,
  );
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8085 },
  });
  await env.clearFirestore();
  [asha, bala, chetan] = await Promise.all([phone('Asha'), phone('Bala'), phone('Chetan')]);
});

afterAll(() => env.cleanup());

describe('shared reports between phones', () => {
  it('shows one person’s report and photo to another', async () => {
    await report(asha, 'r1', PHOTO);
    expect((await read(bala, 'r1'))?.title).toBe('Pothole');
    expect(await bala.backend.photo('r1', 'before')).toBe(PHOTO);
  });

  it('counts neighbours, comments and filings', async () => {
    expect(await bala.backend.apply('r1', toggleSeen(bala.who))).toBe(true);
    expect(await chetan.backend.apply('r1', toggleSeen(chetan.who))).toBe(true);
    expect(await chetan.backend.apply('r1', toggleSeen(chetan.who))).toBe(true); // undo
    expect(await chetan.backend.apply('r1', addComment(chetan.who, 'Still there'))).toBe(true);
    expect(await asha.backend.apply('r1', addFiling(asha.who, 'noida_wa', 'file', 'NA-1'))).toBe(true);
    expect(await asha.backend.apply('r1', addFiling(asha.who, 'noida_wa', 'reminder', ''))).toBe(true);
    const r = (await read(asha, 'r1'))!;
    expect(r.seenBy).toEqual([bala.userId]);
    expect(r.filings).toHaveLength(2);
  });

  it('needs the reporter or two others to close a fix', async () => {
    expect(await bala.backend.apply('r1', submitFix(bala.who, 'Filled', 12, true), PHOTO)).toBe(true);
    expect(await chetan.backend.photo('r1', 'after')).toBe(PHOTO);
    expect(await bala.backend.apply('r1', confirmFix(bala.who))).toBe(false); // own fix
    expect(await chetan.backend.apply('r1', confirmFix(chetan.who))).toBe(true);
    expect((await read(asha, 'r1'))?.status).toBe('fix_submitted');
    expect(await asha.backend.apply('r1', confirmFix(asha.who))).toBe(true);
    expect((await read(asha, 'r1'))?.status).toBe('resolved');
    expect(await chetan.backend.apply('r1', reopen(chetan.who))).toBe(true);
    expect((await read(asha, 'r1'))?.status).toBe('open');
  });

  it('reopens when two others reject, or the reporter does', async () => {
    const dev = await phone('Dev');
    await report(asha, 'r2');
    await bala.backend.apply('r2', submitFix(bala.who, '', null, true), PHOTO);
    await chetan.backend.apply('r2', rejectFix(chetan.who, 'half done'));
    expect((await read(asha, 'r2'))?.status).toBe('fix_submitted');
    await dev.backend.apply('r2', rejectFix(dev.who, 'still broken'));
    expect((await read(asha, 'r2'))?.status).toBe('open');
    // A second person can post a new fix over the old photo.
    expect(await chetan.backend.apply('r2', submitFix(chetan.who, '', null, true), PHOTO)).toBe(true);
    expect(await asha.backend.apply('r2', rejectFix(asha.who, 'no'))).toBe(true);
    expect((await read(asha, 'r2'))?.status).toBe('open');
  });

  it('two others confirming closes it without the reporter', async () => {
    await report(asha, 'r3');
    await asha.backend.apply('r3', submitFix(asha.who, '', null, false));
    await bala.backend.apply('r3', confirmFix(bala.who));
    await chetan.backend.apply('r3', confirmFix(chetan.who));
    expect((await read(asha, 'r3'))?.status).toBe('resolved');
  });

  it('flags a post and lets only the owner delete it', async () => {
    await report(asha, 'r4', PHOTO);
    expect(await bala.backend.apply('r4', flag(bala.who))).toBe(true);
    const r = (await read(asha, 'r4'))!;
    await expect(bala.backend.remove(r)).rejects.toThrow();
    await asha.backend.remove(r);
    expect(await read(bala, 'r4')).toBeUndefined();
    expect(await bala.backend.photo('r4', 'before')).toBeUndefined();
  });
});

describe('the server refuses cheating', () => {
  const db = (uid: string) => env.authenticatedContext(uid).firestore();
  const base = () => {
    const { id: _id, ...d } = newIssue({ id: 'mallory', name: 'M' }, {
      id: 'x', category: 'road', title: 'T', note: '', landmark: '', lat: 28.6, lng: 77.36, sectorId: '62', hasPhoto: false,
    });
    return d;
  };

  beforeAll(async () => {
    await assertSucceeds(db('mallory').doc('reports/m1').set(base()));
    await assertSucceeds(db('mallory').doc('reports/m2').set(base()));
  });

  it('refuses signed-out reads and unknown collections', async () => {
    await assertFails(env.unauthenticatedContext().firestore().doc('reports/m1').get());
    await assertFails(db('eve').doc('users/eve').set({ role: 'admin' }));
  });

  it('refuses posting as someone else or already resolved', async () => {
    await assertFails(db('eve').doc('reports/e1').set(base()));
    await assertFails(db('mallory').doc('reports/e2').set({ ...base(), status: 'resolved', resolvedAt: Date.now() }));
    await assertFails(db('mallory').doc('reports/e3').set({ ...base(), seenBy: ['a', 'b', 'c'] }));
    await assertFails(db('mallory').doc('reports/e4').set({ ...base(), lat: 19.07 }));
    await assertFails(db('mallory').doc('reports/e5').set({ ...base(), title: 'x'.repeat(500) }));
  });

  it('refuses rewriting, padding votes and self-confirming', async () => {
    await assertFails(db('eve').doc('reports/m1').update({ title: 'Changed' }));
    await assertFails(db('eve').doc('reports/m1').update({ status: 'resolved', resolvedAt: Date.now() }));
    await assertFails(db('eve').doc('reports/m1').update({ seenBy: ['a', 'b', 'c'] }));
    await assertFails(db('mallory').doc('reports/m1').update({ seenBy: ['mallory'] }));
    await assertFails(db('eve').doc('reports/m1').update({ flags: ['a', 'b', 'c'] }));
    await assertFails(db('eve').doc('reports/m1').update({ timeline: [] }));
    await assertFails(db('eve').doc('reports/m1').delete());
    await assertFails(db('eve').doc('photos/m1_before').set({ ownerId: 'eve', reportId: 'm1', data: PHOTO }));
  });

  it('refuses closing a fix alone', async () => {
    const issue = (await read(asha, 'm2'))!;
    const posted = submitFix({ id: 'eve', name: 'E' }, '', null, false)(issue)!;
    const { id: _a, ...fixed } = posted;
    await assertSucceeds(db('eve').doc('reports/m2').set(fixed));
    const self = { ...fixed.fix!, confirms: ['eve'] };
    await assertFails(db('eve').doc('reports/m2').update({ fix: self }));
    await assertFails(
      db('frank').doc('reports/m2').update({
        fix: { ...fixed.fix!, confirms: ['frank'] }, status: 'resolved', resolvedAt: Date.now(),
      }),
    );
  });
});

describe('connection handling', () => {
  it('can connect again under the same name', async () => {
    const again = await phone('Asha');
    expect(again.userId).toBe(asha.userId);
  });

  it('does not call an unreachable server connected', async () => {
    const { backend } = await connectShared({
      config: { apiKey: 'demo-key', projectId: PROJECT, appId: 'demo' },
      emulator: { firestorePort: 8999, authPort: 9099 },
      name: 'offline',
    });
    const answers: boolean[] = [];
    const stop = backend.subscribe((_i, confirmed) => answers.push(confirmed), () => {});
    await new Promise((r) => setTimeout(r, 12000));
    stop();
    expect(answers).not.toContain(true);
  });
});
