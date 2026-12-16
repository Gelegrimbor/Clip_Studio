import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { APP_CONFIG } from '../config/app.config';
import type { SavedProject, SessionExport } from '../types';
import {
  buildProjectRecord,
  sanitizeFirebaseId,
  type SaveProjectDraft,
} from './storage';

interface FirebaseAppletConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type FirebaseAuthStatus =
  | 'unconfigured'
  | 'loading'
  | 'signed-in'
  | 'anonymous-disabled'
  | 'unavailable';

export interface FirebaseAuthState {
  authReady: boolean;
  status: FirebaseAuthStatus;
  user: User | null;
}

const configModules = import.meta.glob<{ default?: FirebaseAppletConfig } & FirebaseAppletConfig>(
  '../../firebase-applet-config.json',
  { eager: true }
);

function resolveFirebaseConfig(): FirebaseAppletConfig | null {
  const firstModule = Object.values(configModules)[0];
  const fileConfig: FirebaseAppletConfig = firstModule?.default ?? firstModule ?? {};

  const projectId = (
    fileConfig.projectId ||
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    ''
  ).trim();
  const apiKey = (
    fileConfig.apiKey ||
    import.meta.env.VITE_FIREBASE_API_KEY ||
    ''
  ).trim();
  const appId = (
    fileConfig.appId ||
    import.meta.env.VITE_FIREBASE_APP_ID ||
    ''
  ).trim();
  const authDomain = (
    fileConfig.authDomain ||
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    (projectId ? `${projectId}.firebaseapp.com` : '')
  ).trim();
  const firestoreDatabaseId = (
    fileConfig.firestoreDatabaseId ||
    import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ||
    ''
  ).trim();
  const storageBucket = (
    fileConfig.storageBucket ||
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    ''
  ).trim();
  const messagingSenderId = (
    fileConfig.messagingSenderId ||
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    ''
  ).trim();

  if (
    !projectId ||
    !apiKey ||
    !appId ||
    projectId === 'remixed-project-id'
  ) {
    return null;
  }

  return {
    projectId,
    apiKey,
    appId,
    authDomain,
    firestoreDatabaseId: firestoreDatabaseId || undefined,
    storageBucket: storageBucket || undefined,
    messagingSenderId: messagingSenderId || undefined,
    measurementId: fileConfig.measurementId || undefined,
  };
}

const resolvedConfig = resolveFirebaseConfig();

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (resolvedConfig) {
  app = initializeApp({
    apiKey: resolvedConfig.apiKey,
    authDomain: resolvedConfig.authDomain,
    projectId: resolvedConfig.projectId,
    storageBucket: resolvedConfig.storageBucket,
    messagingSenderId: resolvedConfig.messagingSenderId,
    appId: resolvedConfig.appId,
    measurementId: resolvedConfig.measurementId,
  });
  auth = getAuth(app);
  db = resolvedConfig.firestoreDatabaseId
    ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
    : getFirestore(app);
}

export function isFirebaseConfigured(): boolean {
  return Boolean(app && auth && db);
}

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function subscribeToAuthReady(
  onChange: (state: FirebaseAuthState) => void
): () => void {
  if (!auth) {
    onChange({ authReady: true, status: 'unconfigured', user: null });
    return () => {};
  }

  let attemptedAnonSignIn = false;
  let disposed = false;

  const unsubscribe = onAuthStateChanged(auth, (user) => {
    if (disposed) return;

    if (user) {
      onChange({ authReady: true, status: 'signed-in', user });
      return;
    }

    if (attemptedAnonSignIn) {
      onChange({ authReady: true, status: 'unavailable', user: null });
      return;
    }

    attemptedAnonSignIn = true;
    onChange({ authReady: false, status: 'loading', user: null });

    signInAnonymously(auth!).catch((err: unknown) => {
      if (disposed) return;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        console.warn(
          'Anonymous authentication is not enabled in Firebase Console; using local device storage.'
        );
        onChange({ authReady: true, status: 'anonymous-disabled', user: null });
        return;
      }
      console.warn('Anonymous sign-in unavailable; using local device storage:', code || err);
      onChange({ authReady: true, status: 'unavailable', user: null });
    });
  });

  return () => {
    disposed = true;
    unsubscribe();
  };
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  return Date.now();
}

export async function loadCloudProjects(uid: string): Promise<SavedProject[]> {
  if (!db) return [];
  const path = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(APP_CONFIG.CLOUD_LIST_LIMIT)
    );
    const snap = await getDocs(q);
    const projects: SavedProject[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        title: String(data.title ?? 'Untitled clip'),
        sourceFileName: String(data.sourceFileName ?? 'video.mp4'),
        sourceDurationSec: Number(data.sourceDurationSec ?? 1),
        trim: (data.trim as SavedProject['trim']) ?? { start: 0, end: 30 },
        cropOffset: Number(data.cropOffset ?? APP_CONFIG.CROP_OFFSET_DEFAULT),
        zoom: Number(data.zoom ?? APP_CONFIG.ZOOM_DEFAULT),
        backgroundBlur: Number(data.backgroundBlur ?? APP_CONFIG.BACKGROUND_BLUR_PX),
        backgroundDim: Number(data.backgroundDim ?? APP_CONFIG.BACKGROUND_DIM_DEFAULT),
        audioBoostDb: Number(data.audioBoostDb ?? APP_CONFIG.GAIN_DB_DEFAULT),
        hook: String(data.hook ?? ''),
        captions: Array.isArray(data.captions)
          ? (data.captions as SavedProject['captions'])
          : [],
        captionStyle:
          (data.captionStyle as SavedProject['captionStyle']) ??
          APP_CONFIG.DEFAULT_CAPTION_STYLE,
        motionPreset:
          (data.motionPreset as SavedProject['motionPreset']) ??
          APP_CONFIG.DEFAULT_MOTION_PRESET,
        hookIntro:
          (data.hookIntro as SavedProject['hookIntro']) ??
          APP_CONFIG.DEFAULT_HOOK_ANIMATION,
        progressBar: Boolean(data.progressBar ?? APP_CONFIG.DEFAULT_SHOW_PROGRESS_BAR),
        brandId: (data.brandId as SavedProject['brandId']) ?? 'none',
        aspect:
          (data.aspect as SavedProject['aspect']) ?? APP_CONFIG.DEFAULT_ASPECT_RATIO,
        postCopy: (data.postCopy as SavedProject['postCopy']) ?? null,
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });

    return projects
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudProject(
  uid: string,
  existingProjectId: string | null,
  draft: SaveProjectDraft
): Promise<SavedProject> {
  if (!db) {
    throw new Error('Firestore is not initialized.');
  }
  const projectId = sanitizeFirebaseId(
    existingProjectId || `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    'proj'
  );
  const path = `users/${uid}/projects/${projectId}`;
  const docRef = doc(db, 'users', uid, 'projects', projectId);

  const now = Date.now();
  const record = buildProjectRecord(projectId, draft, now, now);

  const mutableFields = {
    title: record.title,
    sourceFileName: record.sourceFileName,
    sourceDurationSec: record.sourceDurationSec,
    trim: record.trim,
    cropOffset: record.cropOffset,
    zoom: record.zoom,
    backgroundBlur: record.backgroundBlur,
    backgroundDim: record.backgroundDim,
    audioBoostDb: record.audioBoostDb,
    hook: record.hook,
    captions: record.captions.map((cap) => ({
      id: sanitizeFirebaseId(cap.id, 'cap'),
      startSec: cap.startSec,
      endSec: Math.max(cap.startSec + 0.1, cap.endSec),
      text: cap.text,
    })),
    captionStyle: record.captionStyle,
    motionPreset: record.motionPreset,
    hookIntro: record.hookIntro,
    progressBar: record.progressBar,
    brandId: record.brandId,
    aspect: record.aspect,
    postCopy: record.postCopy,
    updatedAt: serverTimestamp(),
  };

  let existsInCloud = false;
  if (existingProjectId) {
    try {
      const existingSnap = await getDoc(docRef);
      existsInCloud = existingSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  try {
    if (existsInCloud) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existsInCloud ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }

  return record;
}

export async function deleteCloudProject(
  uid: string,
  projectId: string
): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirebaseId(projectId, 'proj');
  const path = `users/${uid}/projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudExports(uid: string): Promise<SessionExport[]> {
  if (!db) return [];
  const path = `users/${uid}/exports`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(APP_CONFIG.CLOUD_LIST_LIMIT)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        projectId: typeof data.projectId === 'string' ? data.projectId : null,
        title: String(data.title ?? 'Exported short'),
        fileName: String(data.fileName ?? 'short.mp4'),
        durationSec: Number(data.durationSec ?? 1),
        format: (data.format as SessionExport['format']) ?? 'MP4',
        aspect: (data.aspect as SessionExport['aspect']) ?? '9:16',
        brandId: (data.brandId as SessionExport['brandId']) ?? 'none',
        sizeBytes: Number(data.sizeBytes ?? 0),
        blobUrl: '',
        createdAtLabel: String(data.createdAtLabel ?? ''),
        cloudOnly: true,
        _createdAtMs: timestampToMs(data.createdAt),
      };
    });

    return list
      .sort((a, b) => b._createdAtMs - a._createdAtMs)
      .slice(0, APP_CONFIG.CLOUD_LIST_LIMIT)
      .map(({ _createdAtMs: _ignored, ...rest }) => rest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordCloudExport(
  uid: string,
  item: SessionExport
): Promise<void> {
  if (!db) return;
  const safeId = sanitizeFirebaseId(item.id, 'exp');
  const path = `users/${uid}/exports/${safeId}`;
  const safeProjectId = item.projectId
    ? sanitizeFirebaseId(item.projectId, 'proj')
    : null;
  const safeDuration = Math.max(
    0.1,
    Math.min(65, Number.isFinite(item.durationSec) ? item.durationSec : 1)
  );
  const safeTitle =
    item.title.trim().slice(0, APP_CONFIG.PROJECT_TITLE_MAX_CHARS) ||
    'Exported short';
  const safeFileName =
    item.fileName.trim().slice(0, APP_CONFIG.SOURCE_FILENAME_MAX_CHARS) ||
    'short.mp4';

  try {
    await setDoc(doc(db, 'users', uid, 'exports', safeId), {
      ownerId: uid,
      projectId: safeProjectId,
      title: safeTitle,
      fileName: safeFileName,
      durationSec: safeDuration,
      format: item.format === 'WebM' ? 'WebM' : 'MP4',
      aspect: item.aspect ?? APP_CONFIG.DEFAULT_ASPECT_RATIO,
      brandId: item.brandId ?? 'none',
      sizeBytes: Math.max(0, Math.round(item.sizeBytes || 0)),
      createdAtLabel: String(item.createdAtLabel ?? 'Just now').slice(0, 64),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
