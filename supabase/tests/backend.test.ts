import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CATEGORIES, nearestSector, SECTORS } from '../../src/lib/noida';
import { as, freshDb, rpc } from './db';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [ANA, BEN, CAT, OFF, OFF2, ADM] = [1, 2, 3, 4, 5, 6].map(id);
const ISSUE = id(100);
const HERE = { p_lat: 28.572, p_lng: 77.364 };
const photo = (uid: string) => `${uid}/${id(900)}.jpg`;

let db: PGlite;
const call = (uid: string | null, fn: string, args = {}) => rpc(db, uid, fn, args);
const report = (uid = ANA, p_id = ISSUE, extra = {}) =>
  call(uid, 'add_issue', { p_id, p_category: 'road', p_title: 'Pothole', p_note: '', p_landmark: '', ...HERE, p_photo: null, ...extra });
const fix = (uid: string) => call(uid, 'submit_fix', { p_id: ISSUE, p_photo: photo(uid), p_note: '', ...HERE });
const vote = (uid: string, p_ok: boolean) => call(uid, 'vote_fix', { p_id: ISSUE, p_ok, p_reason: p_ok ? null : 'still broken' });
const issue = (uid = ANA) => call(uid, 'get_issue', { p_id: ISSUE });
const points = async (uid: string) => (await call(uid, 'get_me')).points;
const age = (days: number) => db.query(`update public.issues set created_at = now() - $1 * interval '1 day'`, [days]);

beforeAll(async () => {
  db = await freshDb();
}, 30000);

beforeEach(async () => {
  await db.exec('truncate auth.users, storage.objects, private.blocked cascade');
  for (const [n, u] of [ANA, BEN, CAT, OFF, OFF2, ADM].entries()) {
    await db.query('insert into auth.users values ($1, $2)', [u, `u${n}@example.com`]);
    await call(u, 'save_profile', { p_name: `User ${n}`, p_sector: '50' });
  }
  await db.query(`update public.profiles set role = 'authority' where id in ($1, $2)`, [OFF, OFF2]);
  await db.query(`update public.profiles set is_admin = true where id = $1`, [ADM]);
});

describe('access', () => {
  it('gives browsers no direct table access, signed in or not', async () => {
    const tables = await db.query<{ tablename: string }>(`select tablename from pg_tables where schemaname = 'public'`);
    expect(tables.rows.length).toBe(8);
    for (const { tablename } of tables.rows)
      for (const u of [null, ANA]) await expect(as(db, u, `select * from public.${tablename}`)).rejects.toThrow(/permission denied/);
  });

  it('gives signed-out visitors no functions, and nobody the private helpers', async () => {
    const fns = await db.query<{ sig: string; anon: boolean; auth: boolean; private: boolean }>(`
      select oid::regprocedure::text sig, has_function_privilege('anon', oid, 'execute') anon,
        has_function_privilege('authenticated', oid, 'execute') auth, pronamespace = 'private'::regnamespace private
      from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)`);
    for (const f of fns.rows) expect({ sig: f.sig, anon: f.anon, auth: f.auth }).toEqual({ sig: f.sig, anon: false, auth: !f.private });
  });

  it('never makes someone an officer or admin through their profile, and keeps admin tools to admins', async () => {
    await call(ANA, 'save_profile', { p_name: 'New name', p_sector: '62' });
    expect(await call(ANA, 'get_me')).toMatchObject({ name: 'New name', role: 'citizen', isAdmin: false });
    await expect(call(ANA, 'admin_set_person', { p_user: ANA, p_role: 'authority', p_org: null, p_banned: false })).rejects.toThrow('NOT_ALLOWED');
    await expect(call(OFF, 'admin_queue')).rejects.toThrow('NOT_ALLOWED');
    await expect(call(OFF, 'admin_people', { p_query: '' })).rejects.toThrow('NOT_ALLOWED');
  });
});

describe('report to confirmed fix', () => {
  it('lets the reporter alone close it, and pays the fixer only then', async () => {
    await report();
    await call(OFF, 'take_up', { p_id: ISSUE });
    await fix(OFF);
    expect(await points(OFF)).toBe(0);
    await expect(vote(OFF, true)).rejects.toThrow('NOT_ALLOWED');
    await vote(ANA, true);
    expect(await issue()).toMatchObject({ status: 'resolved', fix: { distanceM: 0, confirmCount: 1 } });
    expect([await points(OFF), await points(ANA)]).toEqual([50, 15]);
    expect((await issue()).timeline.map((e: any) => e.type)).toEqual(['reported', 'taken', 'fix', 'resolved']);
  });

  it('needs two citizens otherwise, and never lets officers sign off each other', async () => {
    await report();
    await fix(OFF);
    await expect(vote(OFF2, true)).rejects.toThrow('NOT_ALLOWED');
    await vote(BEN, true);
    await expect(vote(BEN, true)).rejects.toThrow('CHANGED');
    expect((await issue()).status).toBe('fix_submitted');
    await vote(CAT, true);
    expect((await issue()).status).toBe('resolved');
  });

  it('stops a reporter from confirming their own fix', async () => {
    await report();
    await fix(ANA);
    await expect(vote(ANA, true)).rejects.toThrow('NOT_ALLOWED');
  });

  it('reopens on "not fixed", keeps the officer on it and starts a clean vote', async () => {
    await report();
    await call(OFF, 'take_up', { p_id: ISSUE });
    await fix(OFF);
    await vote(BEN, true);
    await vote(ANA, false);
    expect(await issue()).toMatchObject({ status: 'in_progress', reopenCount: 1, fix: null });
    await fix(OFF);
    expect((await issue()).fix.confirmCount).toBe(0);
  });

  it('needs the reporter or two people to say a closed problem is back, and takes the reward back', async () => {
    await report();
    await fix(OFF);
    await vote(ANA, true);
    await vote(BEN, false);
    expect((await issue()).status).toBe('resolved');
    await vote(CAT, false);
    expect((await issue()).status).toBe('open');
    expect(await points(OFF)).toBe(0);
  });

  it('stops others taking over until the target date has passed', async () => {
    await report();
    await call(OFF, 'take_up', { p_id: ISSUE });
    await expect(fix(BEN)).rejects.toThrow('NOT_ALLOWED');
    await age(8);
    await fix(BEN);
    expect((await issue()).fix.by.name).toBe('User 1');
  });

  it('refuses a fix with no photo or with someone else’s photo', async () => {
    await report();
    await expect(call(OFF, 'submit_fix', { p_id: ISSUE, p_photo: null, p_note: '', ...HERE })).rejects.toThrow('BAD_PHOTO');
    await expect(call(OFF, 'submit_fix', { p_id: ISSUE, p_photo: photo(BEN), p_note: '', ...HERE })).rejects.toThrow('BAD_PHOTO');
  });
});

describe('limits and abuse', () => {
  it('treats a retried report as the same report', async () => {
    await report();
    await report();
    expect(await points(ANA)).toBe(10);
  });

  it('stops at ten reports a day, and outside Noida', async () => {
    await expect(report(ANA, ISSUE, { p_lat: 19.07 })).rejects.toThrow('OUTSIDE');
    for (let n = 0; n < 10; n++) await report(ANA, id(200 + n));
    await expect(report(ANA, id(300))).rejects.toThrow('DAILY_LIMIT');
    await report(BEN, id(301));
  });

  it('counts "I see this too" once per person, never from the reporter, and gives no free points', async () => {
    await report();
    await expect(call(ANA, 'toggle_seen', { p_id: ISSUE })).rejects.toThrow('NOT_ALLOWED');
    await call(BEN, 'toggle_seen', { p_id: ISSUE });
    expect(await issue(BEN)).toMatchObject({ seenCount: 1, seenByMe: true });
    await call(BEN, 'toggle_seen', { p_id: ISSUE });
    expect(await points(BEN)).toBe(0);
  });

  it('hides a report after five flags until an admin clears it, then leaves it up', async () => {
    await report();
    for (const u of [BEN, CAT, OFF, OFF2, ADM]) await call(u, 'flag_issue', { p_id: ISSUE, p_reason: 'fake' });
    await expect(issue(BEN)).rejects.toThrow('NOT_FOUND');
    expect(await call(BEN, 'get_feed')).toEqual([]);
    expect((await issue(ANA)).hidden).toBe(true);
    expect((await call(ADM, 'admin_queue'))[0].flags).toHaveLength(5);
    await call(ADM, 'admin_review', { p_id: ISSUE, p_hidden: false });
    expect((await issue(BEN)).hidden).toBe(false);
  });

  it('shuts out a blocked person, even if they delete the account and sign up again', async () => {
    await call(ADM, 'admin_set_person', { p_user: BEN, p_role: 'citizen', p_org: null, p_banned: true });
    await expect(report(BEN)).rejects.toThrow('BLOCKED');
    await call(BEN, 'delete_my_account');
    await db.query('insert into auth.users values ($1, $2)', [id(50), 'U1@example.com']);
    await expect(call(id(50), 'save_profile', { p_name: 'Back', p_sector: '50' })).rejects.toThrow('BLOCKED');
  });

  it('lets a reporter delete only while nobody relies on the report', async () => {
    await report();
    await expect(call(BEN, 'delete_issue', { p_id: ISSUE })).rejects.toThrow('NOT_ALLOWED');
    await call(BEN, 'toggle_seen', { p_id: ISSUE });
    await expect(call(ANA, 'delete_issue', { p_id: ISSUE })).rejects.toThrow('TOO_LATE');
    await call(BEN, 'toggle_seen', { p_id: ISSUE });
    await call(ANA, 'delete_issue', { p_id: ISSUE });
    expect(await points(ANA)).toBe(0);
  });

  it('removes the name but keeps the report when an account is deleted, and frees work in progress', async () => {
    await report();
    await call(OFF, 'take_up', { p_id: ISSUE });
    await call(OFF, 'delete_my_account');
    await call(ANA, 'delete_my_account');
    const i = await issue(BEN);
    expect(i).toMatchObject({ status: 'open', reporter: { name: 'Former member' }, assignee: null });
    expect(JSON.stringify(i)).not.toContain('User 0');
  });
});

describe('photos', () => {
  const upload = (uid: string | null, name: string) => as(db, uid, `insert into storage.objects (bucket_id, name) values ('photos', $1)`, [name]);
  it('go only into your own folder', async () => {
    await upload(ANA, photo(ANA));
    await expect(upload(ANA, photo(BEN))).rejects.toThrow(/row-level security/);
    await expect(upload(ANA, `${ANA}/page.html`)).rejects.toThrow(/row-level security/);
    await expect(upload(null, photo(ANA))).rejects.toThrow();
  });
  it('cannot be deleted while a report uses them', async () => {
    await upload(ANA, photo(ANA));
    await report(ANA, ISSUE, { p_photo: photo(ANA) });
    const del = () => as(db, ANA, `delete from storage.objects returning name`);
    expect(await del()).toHaveLength(0);
    await call(ANA, 'delete_issue', { p_id: ISSUE });
    expect(await del()).toHaveLength(1);
  });
});

describe('scores and shared constants', () => {
  it('judges speed by when the fix was posted, not when it was confirmed', async () => {
    await report();
    await fix(OFF);
    await vote(ANA, true);
    await db.query(`update public.issues set created_at = now() - interval '20 days', fix_at = now() - interval '15 days'`);
    const s = await call(BEN, 'get_scores');
    expect(s.sectors[0]).toMatchObject({ sectorId: '50', total: 1, resolved: 1, onTime: 1, overdue: 0 });
    expect(Math.round(s.sectors[0].medianDays)).toBe(5);
    expect(s.split).toEqual({ authority: 1, ngo: 0, citizen: 0 });
    expect(s.people.map((p: any) => p.name)).not.toContain('User 3');
  });

  it('uses the same sectors and target days as the app', async () => {
    const cats = await db.query<any>('select id, sla_days from public.categories');
    expect(Object.fromEntries(cats.rows.map((c) => [c.id, c.sla_days]))).toEqual(Object.fromEntries(CATEGORIES.map((c) => [c.id, c.slaDays])));
    const secs = await db.query<any>(`select id, lat, lng from public.sectors where id <> 'other' order by lat`);
    expect(secs.rows).toEqual([...SECTORS].sort((a, b) => a.lat - b.lat).map(({ id, lat, lng }) => ({ id, lat, lng })));
    for (const [lat, lng] of [[28.572, 77.364], [28.6, 77.341], [28.45, 77.5], [28.626, 77.378]]) {
      const r = await db.query<any>('select private.sector_at($1, $2) s', [lat, lng]);
      expect(r.rows[0].s).toBe(nearestSector(lat, lng).id);
    }
  });
});
