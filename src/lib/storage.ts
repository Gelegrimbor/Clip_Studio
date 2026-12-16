import { APP_CONFIG } from '../config/app.config';
import type {
  AspectRatioId,
  BrandId,
  CaptionLine,
  CaptionStyleId,
  FramingSettings,
  HookAnimationId,
  PostCopy,
  SavedProject,
  SessionExport,
} from '../types';

const DB_NAME = 'clip-studio-local';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';
const EXPORTS_STORE = 'exports';

const PROJECTS_LS_KEY = 'clip-studio-saved-projects';
const EXPORTS_LS_KEY = 'clip-studio-saved-exports';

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
      id:
        (line.id || `cap-${index}`)
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 64) || `cap-${index}`,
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

export function sanitizeFirebaseId(rawId: string, fallbackPrefix = 'item'): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

export function buildProjectRecord(
  id: string,
  draft: SaveProjectDraft,
  createdAtMs: number,
  updatedAtMs: number
): SavedProject {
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

  const hook = draft.hookText.slice(0, APP_CONFIG.PROJECT_HOOK_MAX_CHARS);
  const sourceFileName =
    draft.sourceFileName.trim().slice(0, APP_CONFIG.SOURCE_FILENAME_MAX_CHARS) ||
    'video.mp4';
  const title =
    (hook.trim() || sourceFileName).slice(0, APP_CONFIG.PROJECT_TITLE_MAX_CHARS) ||
    'Untitled clip';

  return {
    id,
    title,
    sourceFileName,
    sourceDurationSec: safeDuration,
    trim: { start: safeTrimStart, end: safeTrimEnd },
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
    hook,
    captions: sanitizeCaptions(draft.captions),
    captionStyle: draft.captionStyle,
    motionPreset: draft.framing.motionPreset,
    hookIntro: draft.hookAnimation,
    progressBar: Boolean(draft.showProgressBar),
    brandId: draft.brand,
    aspect: draft.aspectRatio,
    postCopy: sanitizePostCopy(draft.postCopy),
    createdAtMs,
    updatedAtMs,
  };
}

function stripExportMediaForStorage(item: SessionExport): SessionExport {
  return {
    id: item.id,
    projectId: item.projectId ?? null,
    title: item.title.slice(0, APP_CONFIG.PROJECT_TITLE_MAX_CHARS),
    fileName: item.fileName.slice(0, APP_CONFIG.SOURCE_FILENAME_MAX_CHARS),
    durationSec: item.durationSec,
    format: item.format,
    aspect: item.aspect,
    brandId: item.brandId,
    sizeBytes: item.sizeBytes,
    blobUrl: '',
    createdAtLabel: item.createdAtLabel,
  };
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
          db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(EXPORTS_STORE)) {
          db.createObjectStore(EXPORTS_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'));
    } catch (err) {
      reject(err);
    }
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openLocalDb();
  try {
    return await new Promise<T[]>((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
      } catch (err) {
        reject(err);
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

async function idbReplaceAll<T>(storeName: string, items: T[]): Promise<void> {
  const db = await openLocalDb();
  try {
    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        store.clear();
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
      } catch (err) {
        reject(err);
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

function readLsArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLsArray<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore localStorage quota/private mode errors
  }
}

export async function loadLocalProjects(): Promise<SavedProject[]> {
  try {
    const idbItems = await idbGetAll<SavedProject>(PROJECTS_STORE);
    const sorted = idbItems
      .slice()
      .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))
      .slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);
    if (sorted.length > 0) {
      return sorted;
    }
    const lsItems = readLsArray<SavedProject>(PROJECTS_LS_KEY);
    if (lsItems.length > 0) {
      await idbReplaceAll(PROJECTS_STORE, lsItems).catch(() => {});
      return lsItems
        .slice()
        .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))
        .slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);
    }
    return [];
  } catch {
    return readLsArray<SavedProject>(PROJECTS_LS_KEY)
      .slice()
      .sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0))
      .slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);
  }
}

export async function saveLocalProject(
  existingProjectId: string | null,
  draft: SaveProjectDraft
): Promise<{ savedId: string; projects: SavedProject[] }> {
  const existing = await loadLocalProjects();
  const now = Date.now();
  const prev = existingProjectId
    ? existing.find((p) => p.id === existingProjectId)
    : undefined;
  const savedId =
    existingProjectId ||
    `proj-${now}-${Math.random().toString(36).slice(2, 7)}`;

  const record = buildProjectRecord(
    savedId,
    draft,
    prev?.createdAtMs ?? now,
    now
  );

  const next = [record, ...existing.filter((p) => p.id !== savedId)].slice(
    0,
    APP_CONFIG.CLOUD_LIST_LIMIT
  );

  try {
    await idbReplaceAll(PROJECTS_STORE, next);
  } catch {
    // fallback handled below
  }
  writeLsArray(PROJECTS_LS_KEY, next);

  return { savedId, projects: next };
}

export async function deleteLocalProject(
  projectId: string
): Promise<SavedProject[]> {
  const existing = await loadLocalProjects();
  const next = existing.filter((p) => p.id !== projectId);

  try {
    await idbReplaceAll(PROJECTS_STORE, next);
  } catch {
    // fallback handled below
  }
  writeLsArray(PROJECTS_LS_KEY, next);

  return next;
}

export async function loadLocalExports(): Promise<SessionExport[]> {
  try {
    const idbItems = await idbGetAll<SessionExport>(EXPORTS_STORE);
    if (idbItems.length > 0) {
      return idbItems.slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);
    }
    const lsItems = readLsArray<SessionExport>(EXPORTS_LS_KEY);
    if (lsItems.length > 0) {
      await idbReplaceAll(EXPORTS_STORE, lsItems).catch(() => {});
      return lsItems.slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);
    }
    return [];
  } catch {
    return readLsArray<SessionExport>(EXPORTS_LS_KEY).slice(
      0,
      APP_CONFIG.CLOUD_LIST_LIMIT
    );
  }
}

export async function recordLocalExport(
  item: SessionExport
): Promise<SessionExport[]> {
  const sanitized = stripExportMediaForStorage(item);
  const existing = await loadLocalExports();
  const next = [
    sanitized,
    ...existing.filter((exp) => exp.id !== sanitized.id),
  ].slice(0, APP_CONFIG.CLOUD_LIST_LIMIT);

  try {
    await idbReplaceAll(EXPORTS_STORE, next);
  } catch {
    // fallback handled below
  }
  writeLsArray(EXPORTS_LS_KEY, next);

  return next;
}
