'use client';

export interface DeviceSettings {
  /** How the teacher is heard on this device. */
  narrator: 'browser' | 'server' | 'captions';
  /** How questions are heard. */
  listen: 'auto' | 'browser' | 'server';
  /** Languages a grown-up has checked this device can recognise by itself. */
  onDevice: string[];
}

const KEY = 'avt:v1:settings';
export const DEFAULT_SETTINGS: DeviceSettings = { narrator: 'browser', listen: 'auto', onDevice: [] };

export function readSettings(): DeviceSettings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULT_SETTINGS; }
}

export function writeSettings(settings: DeviceSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}
