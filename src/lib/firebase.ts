import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  type Auth,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { APP_CONFIG } from '../config/app.config';
import type {
  AspectRatioId,
  BrandId,
  CaptionLine,
  CaptionStyleId,
  ExportFormat,
  FramingSettings,
  HookAnimationId,
  MotionPresetId,
  PostCopy,
  SavedProject,
  SessionExport,
} from '../types';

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

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let initFailed = false;

try {
  if (firebaseConfig && firebaseConfig.projectId && firebaseConfig.apiKey) {
    app = initializeApp(firebaseConfig);
    db = firebaseConfig.firestoreDatabaseId
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
    auth = getAuth(app);
  } else {
    initFailed = true;
  }
} catch (err) {
  initFailed = true;
  console.warn('Firebase initialization skipped:', err);
}

export function isFirebaseConfigured(): boolean {
  return !initFailed && Boolean(app && db && auth);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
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

async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
    }
  }
}

void testConnection();

export interface FirebaseAuthState {
  authReady: boolean;
  available: boolean;
  uid: string | null;
  needsAnonymousConsoleEnable: boolean;
}

export function initAnonymousAuth(
  onChange: (state: FirebaseAuthState) => void
): () => void {
  if (!isFirebaseConfigured() || !auth) {
    onChange({
      authReady: true,
      available: false,
      uid: null,
      needsAnonymousConsoleEnable: false,
    });
    return () => {};
  }

  let attemptedSignIn = false;

  const unsubscribe = onAuthStateChanged(auth, (user) => {
    if (user) {
      onChange({
        authReady: true,
        available: true,
        uid: user.uid,
        needsAnonymousConsoleEnable: false,
      });
      return;
    }

    if (attemptedSignIn || !auth) return;
    attemptedSignIn = true;

    signInAnonymously(auth).catch((err: unknown) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const needsAnonymousConsoleEnable =
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation';
      console.warn('Anonymous sign-in unavailable:', code || err);
      onChange({
        authReady: true,
        available: false,
        uid: null,
        needsAnonymousConsoleEnable,
      });
    });
  });

  return unsubscribe;
}

export interface SaveProjectDraft {
  sourceFileName: string;
  sourceDurationSec: number;
  framing: FramingSettings;
  hookText: string;
  hookAnimation: HookAnimationId;
  captions: CaptionLine[];
  captionStyle: CaptionStyleId;
  showProgressBar: boolean;
  brand: BrandId;
  aspectRatio: AspectRatioId;
  postCopy: PostCopy | null;
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sanitizeCaptions(captions: CaptionLine[]): CaptionLine[] {
  return captions.slice(0, APP_CONFIG.PROJECT_MAX_CAPTIONS).map((line, index) => {
    const start = Math.max(0, Number(line.startSec) || 0);
    const end = Math.max(start + 0.1, Number(line.endSec) || start + 0.5);
    return {
      id: (line.id || `cap-${index}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `cap-${index}`,
      startSec: Number(start.toFixed(2)),
      endSec: Number(end.toFixed(2)),
      text: String(line.text ?? '').slice(0, APP_CONFIG.CAPTION_TEXT_MAX_CHARS),
    };
  });
}

function sanitizePostCopy(postCopy: PostCopy | null): PostCopy | null {
  if (!postCopy) return null;
  const caption = String(postCopy.caption ?? '').slice(0, APP_CONFIG.POST_COPY_MAX_CHARS);
  const hashtags = Array.isArray(postCopy.hashtags)
    ? postCopy.hashtags
        .map((tag) => String(tag ?? '').trim())
        .filter(Boolean)
        .slice(0, APP_CONFIG.POST_COPY_HASHTAG_COUNT)
        .map((tag) => (tag.startsWith('#') ? tag : `#${tag}`).slice(0, 40))
    : [];
  return { caption, hashtags };
}

function buildSanitizedProjectFields(draft: SaveProjectDraft) {
  const safeDuration = clampNum(
    Math.round(draft.sourceDurationSec) || 1,
    1,
    APP_CONFIG.MAX_UPLOAD_DURATION_SEC
  );
  const safeTrimStart = clampNum(
    Math.round(draft.framing.trimStartSec),
    0,
    Math.max(0, safeDuration - 1)
  );
  const maxTrimEnd = Math.min(
    safeDuration,
    safeTrimStart + APP_CONFIG.MAX_OUTPUT_DURATION_SEC
  );
  const safeTrimEnd = clampNum(
    Math.round(draft.framing.trimEndSec),
    safeTrimStart + 1,
    Math.max(safeTrimStart + 1, maxTrimEnd)
  );

  const safeHook = draft.hookText.slice(0, APP_CONFIG.PROJECT_HOOK_MAX_CHARS);
  const safeFileName =
    draft.sourceFileName.trim().slice(0, APP_CONFIG.SOURCE_FILENAME_MAX_CHARS) ||
    'video.mp4';
  const rawTitle = safeHook.trim() || safeFileName;
  const safeTitle =
    rawTitle.slice(0, APP_CONFIG.PROJECT_TITLE_MAX_CHARS) || 'Untitled clip';

  return {
    title: safeTitle,
    sourceFileName: safeFileName,
    sourceDurationSec: safeDuration,
    trim: {
      start: safeTrimStart,
      end: safeTrimEnd,
    },
    cropOffset: clampNum(
      draft.framing.cropOffset,
      APP_CONFIG.CROP_OFFSET_MIN,
      APP_CONFIG.CROP_OFFSET_MAX
    ),
    zoom: clampNum(draft.framing.zoom, APP_CONFIG.ZOOM_MIN, APP_CONFIG.ZOOM_MAX),
    backgroundBlur: clampNum(
      draft.framing.backgroundBlur,
      APP_CONFIG.BACKGROUND_BLUR_MIN_PX,
      APP_CONFIG.BACKGROUND_BLUR_MAX_PX
    ),
    backgroundDim: clampNum(
      draft.framing.backgroundDim,
      APP_CONFIG.BACKGROUND_DIM_MIN,
      APP_CONFIG.BACKGROUND_DIM_MAX
    ),
    audioBoostDb: clampNum(
      draft.framing.audioBoostDb,
      APP_CONFIG.GAIN_DB_MIN,
      APP_CONFIG.GAIN_DB_MAX
    ),
    hook: safeHook,
    captions: sanitizeCaptions(draft.captions),
    captionStyle: draft.captionStyle,
    motionPreset: draft.framing.motionPreset,
    hookIntro: draft.hookAnimation,
    progressBar: Boolean(draft.showProgressBar),
    brandId: draft.brand,
    aspect: draft.aspectRatio,
    postCopy: sanitizePostCopy(draft.postCopy),
  };
}

function toEpochMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

export async function fetchUserProjects(uid: string): Promise<SavedProject[]> {
  if (!db) return [];
  const path = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, path),
      orderBy('updatedAt', 'desc'),
      limit(APP_CONFIG.CLOUD_LIST_LIMIT)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const trimObj = (d.trim as { start?: number; end?: number }) ?? {};
      return {
        id: docSnap.id,
        title: String(d.title ?? 'Untitled clip'),
        sourceFileName: String(d.sourceFileName ?? 'video.mp4'),
        sourceDurationSec: Number(d.sourceDurationSec ?? 30),
        trim: {
          start: Number(trimObj.start ?? 0),
          end: Number(trimObj.end ?? 30),
        },
        cropOffset: Number(d.cropOffset ?? APP_CONFIG.CROP_OFFSET_DEFAULT),
        zoom: Number(d.zoom ?? APP_CONFIG.ZOOM_DEFAULT),
        backgroundBlur: Number(d.backgroundBlur ?? APP_CONFIG.BACKGROUND_BLUR_PX),
        backgroundDim: Number(d.backgroundDim ?? APP_CONFIG.BACKGROUND_DIM_DEFAULT),
        audioBoostDb: Number(d.audioBoostDb ?? APP_CONFIG.GAIN_DB_DEFAULT),
        hook: String(d.hook ?? ''),
        captions: Array.isArray(d.captions) ? (d.captions as CaptionLine[]) : [],
        captionStyle: (d.captionStyle as CaptionStyleId) || APP_CONFIG.DEFAULT_CAPTION_STYLE,
        motionPreset: (d.motionPreset as MotionPresetId) || APP_CONFIG.DEFAULT_MOTION_PRESET,
        hookIntro: (d.hookIntro as HookAnimationId) || APP_CONFIG.DEFAULT_HOOK_ANIMATION,
        progressBar:
          typeof d.progressBar === 'boolean'
            ? d.progressBar
            : APP_CONFIG.DEFAULT_SHOW_PROGRESS_BAR,
        brandId: (d.brandId as BrandId) || 'none',
        aspect: (d.aspect as AspectRatioId) || APP_CONFIG.DEFAULT_ASPECT_RATIO,
        postCopy: (d.postCopy as PostCopy | null) ?? null,
        createdAtMs: toEpochMs(d.createdAt),
        updatedAtMs: toEpochMs(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserProject(
  uid: string,
  existingProjectId: string | null,
  draft: SaveProjectDraft
): Promise<string> {
  if (!db) {
    throw new Error('Firestore is unavailable.');
  }
  const fields = buildSanitizedProjectFields(draft);

  if (existingProjectId) {
    const docPath = `users/${uid}/projects/${existingProjectId}`;
    const docRef = doc(db, 'users', uid, 'projects', existingProjectId);
    try {
      await updateDoc(docRef, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
      return existingProjectId;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'not-found') {
        try {
          await setDoc(docRef, {
            ...fields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return existingProjectId;
        } catch (createErr) {
          handleFirestoreError(createErr, OperationType.CREATE, docPath);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  }

  const newId = `proj-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const docPath = `users/${uid}/projects/${newId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'projects', newId), {
      ...fields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function deleteUserProject(uid: string, projectId: string): Promise<void> {
  if (!db) return;
  const docPath = `users/${uid}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export interface RecordExportInput {
  projectId: string | null;
  title: string;
  durationSec: number;
  format: ExportFormat;
  aspect: AspectRatioId;
  brandId: BrandId;
}

export async function fetchUserExports(uid: string): Promise<SessionExport[]> {
  if (!db) return [];
  const path = `users/${uid}/exports`;
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(APP_CONFIG.CLOUD_LIST_LIMIT)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const createdMs = toEpochMs(d.createdAt);
      const format = (d.format as ExportFormat) || 'MP4';
      const title = String(d.title ?? 'Exported short');
      const ext = format === 'MP4' ? 'mp4' : 'webm';
      return {
        id: docSnap.id,
        projectId: (d.projectId as string | null) ?? null,
        title,
        fileName: `${title.slice(0, 32)}.${ext}`,
        durationSec: Number(d.durationSec ?? 30),
        format,
        aspect: (d.aspect as AspectRatioId) || '9:16',
        brandId: (d.brandId as BrandId) || 'none',
        sizeBytes: 0,
        blobUrl: '',
        createdAtLabel: new Date(createdMs).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        cloudOnly: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function recordUserExport(
  uid: string,
  input: RecordExportInput
): Promise<string> {
  if (!db) {
    throw new Error('Firestore is unavailable.');
  }
  const exportId = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const docPath = `users/${uid}/exports/${exportId}`;
  const safeTitle =
    input.title.trim().slice(0, APP_CONFIG.PROJECT_TITLE_MAX_CHARS) || 'Exported short';
  const safeDuration = clampNum(Math.round(input.durationSec) || 1, 1, 65);

  try {
    await setDoc(doc(db, 'users', uid, 'exports', exportId), {
      projectId: input.projectId ? input.projectId.slice(0, 128) : null,
      title: safeTitle,
      durationSec: safeDuration,
      format: input.format,
      aspect: input.aspect,
      brandId: input.brandId,
      createdAt: serverTimestamp(),
    });
    return exportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}
