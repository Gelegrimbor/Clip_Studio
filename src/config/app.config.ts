import type {
  AspectRatioId,
  CaptionStyleId,
  HookAnimationId,
  MotionPresetId,
} from '../types';

export interface AspectPreset {
  id: AspectRatioId;
  label: string;
  width: number;
  height: number;
}

export const ASPECT_PRESETS: Record<AspectRatioId, AspectPreset> = {
  '9:16': { id: '9:16', label: '9:16', width: 1080, height: 1920 },
  '1:1': { id: '1:1', label: '1:1', width: 1080, height: 1080 },
  '4:5': { id: '4:5', label: '4:5', width: 1080, height: 1350 },
};

export const ASPECT_PRESET_LIST: AspectPreset[] = [
  ASPECT_PRESETS['9:16'],
  ASPECT_PRESETS['1:1'],
  ASPECT_PRESETS['4:5'],
];

export const APP_CONFIG = {
  // Upload constraints
  MAX_UPLOAD_DURATION_SEC: 300, // 5 minutes
  MAX_UPLOAD_SIZE_BYTES: 500 * 1024 * 1024, // 500 MB
  ACCEPTED_VIDEO_MIME_TYPES: ['video/mp4', 'video/quicktime', 'video/webm'] as const,
  ACCEPTED_VIDEO_EXTENSIONS: ['.mp4', '.mov', '.webm'] as const,
  ACCEPTED_WATERMARK_MIME_TYPES: ['image/png'] as const,
  SAMPLE_VIDEO_PATH: '/sample.mp4',

  // Output / trim constraints
  MIN_TRIM_DURATION_SEC: 5,
  MAX_OUTPUT_DURATION_SEC: 60,
  DEFAULT_TRIM_DURATION_SEC: 30,

  // Canvas & export specs
  CANVAS_WIDTH: 1080,
  CANVAS_HEIGHT: 1920,
  EXPORT_FPS: 30,
  VIDEO_BITRATE_BPS: 4_500_000,
  PREFERRED_MP4_MIME: 'video/mp4;codecs=avc1,mp4a.40.2',
  FALLBACK_MP4_MIME: 'video/mp4',
  FALLBACK_WEBM_MIME: 'video/webm;codecs=vp9,opus',
  FALLBACK_WEBM_SIMPLE_MIME: 'video/webm',

  // Framing defaults & bounds
  CROP_OFFSET_MIN: -50,
  CROP_OFFSET_MAX: 50,
  CROP_OFFSET_STEP: 1,
  CROP_OFFSET_DEFAULT: 0,

  ZOOM_MIN: 1,
  ZOOM_MAX: 2,
  ZOOM_STEP: 0.05,
  ZOOM_DEFAULT: 1.15,

  // Audio processing (GainNode -> DynamicsCompressor)
  GAIN_DB_MIN: 0,
  GAIN_DB_MAX: 12,
  GAIN_DB_STEP: 1,
  GAIN_DB_DEFAULT: 4,
  COMPRESSOR_THRESHOLD_DB: -18,
  COMPRESSOR_KNEE_DB: 12,
  COMPRESSOR_RATIO: 6,
  COMPRESSOR_ATTACK_SEC: 0.003,
  COMPRESSOR_RELEASE_SEC: 0.2,

  // Canvas visual rendering parameters
  BACKGROUND_BLUR_PX: 28,
  BACKGROUND_BLUR_MIN_PX: 0,
  BACKGROUND_BLUR_MAX_PX: 48,
  BACKGROUND_BLUR_STEP_PX: 2,
  BACKGROUND_DIM_DEFAULT: 45,
  BACKGROUND_DIM_MIN: 0,
  BACKGROUND_DIM_MAX: 90,
  BACKGROUND_DIM_STEP: 5,
  BACKGROUND_DARKEN_ALPHA: 0.55,
  HOOK_MAX_LINES: 2,
  HOOK_MAX_FONT_PX: 64,
  HOOK_MIN_FONT_PX: 32,
  HOOK_TOP_PADDING_PX: 150,
  HOOK_HORIZONTAL_PADDING_PX: 72,
  HOOK_STROKE_WIDTH_PX: 8,
  WATERMARK_MAX_WIDTH_RATIO: 0.2,
  WATERMARK_MARGIN_PX: 48,

  // Caption rendering & editing
  CAPTION_FONT_PX: 48,
  CAPTION_STROKE_WIDTH_PX: 7,
  CAPTION_BOTTOM_OFFSET_PX: 320,
  CAPTION_HORIZONTAL_PADDING_PX: 72,
  CAPTION_NUDGE_SMALL_SEC: 0.5,
  CAPTION_NUDGE_LARGE_SEC: 1,
  CAPTION_DEFAULT_LINE_DURATION_SEC: 4,
  CAPTION_WORD_POP_DURATION_SEC: 0.18,
  CAPTION_WORD_POP_PEAK_SCALE: 1.08,

  // Phase 4 defaults
  DEFAULT_ASPECT_RATIO: '9:16' as AspectRatioId,
  DEFAULT_CAPTION_STYLE: 'bold-pop' as CaptionStyleId,
  DEFAULT_MOTION_PRESET: 'none' as MotionPresetId,
  DEFAULT_HOOK_ANIMATION: 'none' as HookAnimationId,
  DEFAULT_SHOW_PROGRESS_BAR: true,
  PROGRESS_BAR_HEIGHT_RATIO: 0.008,

  // Branding end card
  END_CARD_DURATION_SEC: 2,

  // AI & Captions config (used in Phase 2 & server)
  GEMINI_MODEL: 'gemini-4-hydrogen',
  GEMINI_FALLBACK_MODEL: 'gemini-3.5-flash-lite',
  HIGHLIGHT_COUNT_MIN: 3,
  HIGHLIGHT_COUNT_MAX: 5,
  HIGHLIGHT_MIN_SEC: 15,
  HIGHLIGHT_MAX_SEC: 60,
  HOOK_MAX_WORDS: 8,
  CAPTION_WORDS_PER_LINE_MIN: 2,
  CAPTION_WORDS_PER_LINE_MAX: 5,
  POST_COPY_MAX_CHARS: 150,
  POST_COPY_HASHTAG_COUNT: 5,

  // Server audio upload & rate limit constraints
  WAV_SAMPLE_RATE_HZ: 16000,
  WAV_CHANNELS: 1,
  ANALYZE_MAX_WAV_BYTES: 12 * 1024 * 1024, // 12 MB
  ANALYZE_PRIMARY_TIMEOUT_MS: 10_000,
  ANALYZE_TIMEOUT_MS: 60_000,
  ANALYZE_RATE_LIMIT_MAX_REQUESTS: 10,
  ANALYZE_RATE_LIMIT_WINDOW_MS: 60 * 60 * 1000, // 1 hour

  // UI timings & player controls
  TOAST_AUTO_DISMISS_MS: 4000,
  PLAYER_SEEK_STEP_SEC: 5,
  THEME_STORAGE_KEY: 'clip-studio-theme',

  // Persistence & cloud/local storage
  FIREBASE_ENABLED: true,
  SAVE_MODE: 'hybrid' as const,
  AUTOSAVE_DEBOUNCE_MS: 2000,
  CLOUD_LIST_LIMIT: 30,
  PROJECT_TITLE_MAX_CHARS: 160,
  PROJECT_HOOK_MAX_CHARS: 300,
  PROJECT_MAX_CAPTIONS: 120,
  CAPTION_TEXT_MAX_CHARS: 300,
  SOURCE_FILENAME_MAX_CHARS: 255,
  FILE_DURATION_MATCH_TOLERANCE_SEC: 1,
} as const;
