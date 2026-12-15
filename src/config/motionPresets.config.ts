import type { HookAnimationId, MotionPresetId } from '../types';

export interface MotionPreset {
  id: MotionPresetId;
  name: string;
  description: string;
  zoomDelta: number;
  punchDurationSec: number;
  driftRangeMultiplier: number;
  minZoom: number;
}

export const MOTION_PRESETS: Record<MotionPresetId, MotionPreset> = {
  none: {
    id: 'none',
    name: 'None',
    description: 'Static crop and zoom',
    zoomDelta: 0,
    punchDurationSec: 0,
    driftRangeMultiplier: 0,
    minZoom: 1,
  },
  'slow-push': {
    id: 'slow-push',
    name: 'Slow push-in',
    description: 'Smoothly zooms +8% over the clip',
    zoomDelta: 0.08,
    punchDurationSec: 0,
    driftRangeMultiplier: 0,
    minZoom: 1,
  },
  'punch-in': {
    id: 'punch-in',
    name: 'Punch-in',
    description: 'Quick +12% zoom in first 0.4s, then hold',
    zoomDelta: 0.12,
    punchDurationSec: 0.4,
    driftRangeMultiplier: 0,
    minZoom: 1,
  },
  drift: {
    id: 'drift',
    name: 'Drift',
    description: 'Slow horizontal pan within crop bounds',
    zoomDelta: 0,
    punchDurationSec: 0,
    driftRangeMultiplier: 1,
    minZoom: 1.08,
  },
};

export const MOTION_PRESET_LIST: MotionPreset[] = [
  MOTION_PRESETS.none,
  MOTION_PRESETS['slow-push'],
  MOTION_PRESETS['punch-in'],
  MOTION_PRESETS.drift,
];

export interface HookAnimationPreset {
  id: HookAnimationId;
  name: string;
  durationSec: number;
  slideOffsetPx: number;
  popStartScale: number;
}

export const HOOK_ANIMATIONS: Record<HookAnimationId, HookAnimationPreset> = {
  none: {
    id: 'none',
    name: 'None',
    durationSec: 0,
    slideOffsetPx: 0,
    popStartScale: 1,
  },
  'slide-down': {
    id: 'slide-down',
    name: 'Slide down',
    durationSec: 0.6,
    slideOffsetPx: 52,
    popStartScale: 1,
  },
  pop: {
    id: 'pop',
    name: 'Pop',
    durationSec: 0.6,
    slideOffsetPx: 0,
    popStartScale: 0.72,
  },
};

export const HOOK_ANIMATION_LIST: HookAnimationPreset[] = [
  HOOK_ANIMATIONS.none,
  HOOK_ANIMATIONS['slide-down'],
  HOOK_ANIMATIONS.pop,
];
