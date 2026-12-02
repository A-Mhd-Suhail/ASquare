'use client';

export interface DeviceSettings {
  /** How the teacher is heard on this device. */
  narrator: 'browser' | 'server' | 'captions';
  /** How questions are heard. */
  listen: 'auto' | 'browser' | 'server';
  /** How fast the teacher speaks, on top of the pace suited to the class. */
  pace: Pace;
  /** Days saved lessons are kept on this device. Zero keeps them. */
  historyDays: number;
  /** Languages a grown-up has checked this device can recognise by itself. */
  onDevice: string[];
  /** The voice chosen on this device for each language tag, such as "en-IN". Automatic when absent. */
  voices: Record<string, string>;
}

export const PACES = { slow: 0.82, normal: 1, fast: 1.18 } as const;
export type Pace = keyof typeof PACES;
const NEXT: Record<Pace, Pace> = { normal: 'slow', slow: 'fast', fast: 'normal' };
export const nextPace = (pace: Pace): Pace => NEXT[pace];
const KEY = 'avt:v1:settings';
export const DEFAULT_SETTINGS: DeviceSettings = { narrator: 'browser', listen: 'auto', pace: 'normal', historyDays: 0, onDevice: [], voices: {} };

export function readSettings(): DeviceSettings {
  try {
    const saved = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as DeviceSettings;
    return { ...saved, pace: saved.pace in PACES ? saved.pace : 'normal' };
  } catch { return DEFAULT_SETTINGS; }
}

export function writeSettings(settings: DeviceSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}
