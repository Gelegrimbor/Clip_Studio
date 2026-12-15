import { useMemo } from 'react';

export interface BrowserSupportResult {
  supported: boolean;
  missingApis: string[];
}

export function useBrowserSupport(): BrowserSupportResult {
  return useMemo(() => {
    const missingApis: string[] = [];

    const hasCanvasCapture =
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function';

    if (!hasCanvasCapture) {
      missingApis.push('canvas.captureStream');
    }

    if (typeof window === 'undefined' || typeof window.MediaRecorder === 'undefined') {
      missingApis.push('MediaRecorder');
    }

    return {
      supported: missingApis.length === 0,
      missingApis,
    };
  }, []);
}
