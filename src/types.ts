export type BrandId = 'none' | 'lepak-fm' | 'kopi-radio';

export type ExportFormat = 'MP4' | 'WebM';

export type ExportStatus = 'idle' | 'exporting' | 'done';

export interface VideoAsset {
  id: string;
  fileName: string;
  objectUrl: string;
  durationSec: number;
  width: number;
  height: number;
  isSample: boolean;
}

export interface FramingSettings {
  trimStartSec: number;
  trimEndSec: number;
  cropOffset: number;
  zoom: number;
  audioBoostDb: number;
}

export interface CaptionLine {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface HighlightSuggestion {
  id: string;
  start: number;
  end: number;
  hook: string;
  reason: string;
}

export interface SessionExport {
  id: string;
  title: string;
  fileName: string;
  durationSec: number;
  format: ExportFormat;
  sizeBytes: number;
  blobUrl: string;
  createdAtLabel: string;
  thumbnailUrl?: string;
}

export interface ToastMessage {
  id: string;
  variant: 'success' | 'error' | 'info';
  message: string;
}
