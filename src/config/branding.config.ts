import type { BrandId } from '../types';

export interface BrandPreset {
  id: BrandId;
  name: string;
  tagline: string;
  watermarkText: string;
  accentColorVar: string;
  hookTintVar: string;
  badgeColorVar: string;
  onBadgeColorVar: string;
  endCardCta: string;
}

export const BRAND_PRESETS: Record<BrandId, BrandPreset> = {
  none: {
    id: 'none',
    name: 'None',
    tagline: 'No station overlay or end card',
    watermarkText: '',
    accentColorVar: '--color-canvas-accent',
    hookTintVar: '',
    badgeColorVar: '--color-primary',
    onBadgeColorVar: '--color-on-primary',
    endCardCta: '',
  },
  'lepak-fm': {
    id: 'lepak-fm',
    name: 'Lepak FM',
    tagline: 'Violet caption accent, corner badge & 2s end card',
    watermarkText: 'LEPAK FM',
    accentColorVar: '--brand-lepak-accent',
    hookTintVar: '--brand-lepak-tint',
    badgeColorVar: '--brand-lepak-badge',
    onBadgeColorVar: '--brand-lepak-on-badge',
    endCardCta: 'Listen now',
  },
  'kopi-radio': {
    id: 'kopi-radio',
    name: 'Kopi Radio',
    tagline: 'Warm amber caption accent, corner badge & 2s end card',
    watermarkText: 'KOPI RADIO',
    accentColorVar: '--brand-kopi-accent',
    hookTintVar: '--brand-kopi-tint',
    badgeColorVar: '--brand-kopi-badge',
    onBadgeColorVar: '--brand-kopi-on-badge',
    endCardCta: 'Listen now',
  },
};

export const BRAND_PRESET_LIST: BrandPreset[] = [
  BRAND_PRESETS.none,
  BRAND_PRESETS['lepak-fm'],
  BRAND_PRESETS['kopi-radio'],
];
