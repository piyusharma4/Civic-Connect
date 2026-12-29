/**
 * Shared reports in Cloud Firestore with anonymous sign-in: no phone number, no password.
 * Photos are small JPEGs kept in their own documents, so the free plan is enough
 * (Cloud Storage now needs a billing account).
 */
import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  connectAuthEmulator, indexedDBLocalPersistence, inMemoryPersistence, initializeAuth, signInAnonymously,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, initializeFirestore, limit, onSnapshot, orderBy,
  persistentLocalCache, query, runTransaction, writeBatch,
} from 'firebase/firestore';
import type { Issue } from '../types';
import type { Backend, PhotoKind } from './types';

export interface SharedOptions {
  config: FirebaseOptions & { firestoreDatabaseId?: string };
  /** Tests point this at the local emulators. */
  emulator?: { firestorePort: number; authPort: number };
  /** Name of the Firebase app instance; tests use one per pretend phone. */
  name?: string;
}

const REPORTS = 'reports';
const PHOTOS = 'photos';

const toDoc = ({ id: _id, ...data }: Issue) => data;

/** Firestore queues writes while offline and only answers once the server has them. */
const sentOrQueued = (write: Promise<unknown>, ms = 5000) =>
  Promise.race([write, new Promise((resolve) => setTimeout(resolve, ms))]);

/** The SDK can only be set up once per app, so a retry has to reuse what the first try made. */
const services = new Map<string, ReturnType<typeof setUp>>();

function setUp({ config, emulator, name }: SharedOptions) {
  const app = initializeApp(config, name);
  const hasIdb = typeof indexedDB !== 'undefined';
  const auth = initializeAuth(app, { persistence: hasIdb ? indexedDBLocalPersistence : inMemoryPersistence });
  if (emulator) connectAuthEmulator(auth, `http://127.0.0.1:${emulator.authPort}`, { disableWarnings: true });

  const databaseId = emulator ? '(default)' : config.firestoreDatabaseId || '(default)';
  const db = initializeFirestore(app, hasIdb ? { localCache: persistentLocalCache() } : {}, databaseId);
  if (emulator) connectFirestoreEmulator(db, '127.0.0.1', emulator.firestorePort);
  return { auth, db };
}

export async function connectShared(options: SharedOptions): Promise<{ userId: string; backend: Backend }> {
  const key = options.name ?? '';
  const made = services.get(key) ?? setUp(options);
  services.set(key, made);
  const { auth, db } = made;

  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  const userId = user.uid;

  const reportRef = (id: string) => doc(db, REPORTS, id);
  const photoRef = (id: string, kind: PhotoKind) => doc(db, PHOTOS, `${id}_${kind}`);

  const backend: Backend = {
    subscribe(onData, onError) {
      return onSnapshot(
        query(collection(db, REPORTS), orderBy('createdAt', 'desc'), limit(200)),
        { includeMetadataChanges: true },
        // An empty answer from the cache proves nothing: the server may be out of reach.
        (snap) =>
          onData(
            snap.docs.map((d) => ({ ...(d.data() as Omit<Issue, 'id'>), id: d.id })),
            !snap.metadata.fromCache || !snap.empty,
          ),
        onError,
      );
    },

    async create(issue, photo) {
      const batch = writeBatch(db);
      batch.set(reportRef(issue.id), toDoc(issue));
      if (photo) batch.set(photoRef(issue.id, 'before'), { ownerId: userId, reportId: issue.id, data: photo });
      await sentOrQueued(batch.commit());
    },

    async apply(id, action, afterPhoto) {
      return runTransaction(db, async (tx) => {
        const snap = await tx.get(reportRef(id));
        if (!snap.exists()) return false;
        const next = action({ ...(snap.data() as Omit<Issue, 'id'>), id });
        if (!next) return false;
        tx.set(reportRef(id), toDoc(next));
        if (afterPhoto) tx.set(photoRef(id, 'after'), { ownerId: userId, reportId: id, data: afterPhoto });
        return true;
      });
    },

    async remove(issue) {
      // Photos go first: the rules look at the report to decide who may remove them.
      for (const kind of ['before', 'after'] as const) {
        const has = kind === 'before' ? issue.hasPhoto : !!issue.fix?.hasPhoto;
        if (has) await deleteDoc(photoRef(issue.id, kind)).catch(() => {});
      }
      await deleteDoc(reportRef(issue.id));
    },

    async photo(id, kind) {
      const snap = await getDoc(photoRef(id, kind));
      return snap.exists() ? (snap.data().data as string) : undefined;
    },
  };

  return { userId, backend };
}
