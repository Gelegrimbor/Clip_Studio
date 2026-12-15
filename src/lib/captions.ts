import { APP_CONFIG } from '../config/app.config';
import type { CaptionLine } from '../types';

export function getActiveCaption(
  captions: CaptionLine[],
  relativeSec: number
): CaptionLine | null {
  return (
    captions.find((line) => relativeSec >= line.startSec && relativeSec <= line.endSec) ??
    null
  );
}

export function nudgeCaptionTimestamps(
  captions: CaptionLine[],
  deltaSec: number
): CaptionLine[] {
  return captions.map((line) => {
    const startSec = Math.max(0, Number((line.startSec + deltaSec).toFixed(2)));
    const endSec = Math.max(startSec + 0.5, Number((line.endSec + deltaSec).toFixed(2)));
    return { ...line, startSec, endSec };
  });
}

export function sliceCaptionsForTrim(
  sourceCaptions: CaptionLine[],
  trimStartSec: number,
  trimEndSec: number
): CaptionLine[] {
  const clipDuration = Math.max(
    APP_CONFIG.MIN_TRIM_DURATION_SEC,
    trimEndSec - trimStartSec
  );

  return sourceCaptions
    .filter((line) => line.endSec > trimStartSec && line.startSec < trimEndSec)
    .map((line, idx) => {
      const relStart = Math.max(0, Number((line.startSec - trimStartSec).toFixed(2)));
      const relEnd = Math.min(
        clipDuration,
        Math.max(relStart + 0.5, Number((line.endSec - trimStartSec).toFixed(2)))
      );
      return {
        id: `trim-cap-${idx}-${Date.now()}`,
        startSec: relStart,
        endSec: relEnd,
        text: line.text,
      };
    });
}
