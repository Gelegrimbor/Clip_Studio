import type { CaptionStyleId } from '../types';

export interface CaptionStylePreset {
  id: CaptionStyleId;
  name: string;
  description: string;
  fontScale: number;
  fontWeight: number;
  hasOutline: boolean;
  hasBox: boolean;
  karaokeHighlight: boolean;
  shadowBlur: number;
  boxAlpha: number;
  boxCornerRadius: number;
}

export const CAPTION_STYLES: Record<CaptionStyleId, CaptionStylePreset> = {
  'bold-pop': {
    id: 'bold-pop',
    name: 'Bold Pop',
    description: 'Bold outlined text in brand accent colour',
    fontScale: 1,
    fontWeight: 700,
    hasOutline: true,
    hasBox: false,
    karaokeHighlight: false,
    shadowBlur: 14,
    boxAlpha: 0,
    boxCornerRadius: 0,
  },
  karaoke: {
    id: 'karaoke',
    name: 'Karaoke',
    description: 'Active word highlighted in brand accent',
    fontScale: 1,
    fontWeight: 700,
    hasOutline: true,
    hasBox: false,
    karaokeHighlight: true,
    shadowBlur: 14,
    boxAlpha: 0,
    boxCornerRadius: 0,
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    description: 'Smaller clean type with soft drop shadow',
    fontScale: 0.82,
    fontWeight: 500,
    hasOutline: false,
    hasBox: false,
    karaokeHighlight: false,
    shadowBlur: 18,
    boxAlpha: 0,
    boxCornerRadius: 0,
  },
  boxed: {
    id: 'boxed',
    name: 'Boxed',
    description: 'Crisp text on a rounded semi-transparent backdrop',
    fontScale: 0.9,
    fontWeight: 700,
    hasOutline: false,
    hasBox: true,
    karaokeHighlight: false,
    shadowBlur: 4,
    boxAlpha: 0.68,
    boxCornerRadius: 20,
  },
};

export const CAPTION_STYLE_LIST: CaptionStylePreset[] = [
  CAPTION_STYLES['bold-pop'],
  CAPTION_STYLES.karaoke,
  CAPTION_STYLES.minimal,
  CAPTION_STYLES.boxed,
];
