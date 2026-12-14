'use client';

/**
 * One camera and one hand tracker for the whole app. It runs only while the student has turned
 * hand control on, everything happens on this device, and no picture is stored or sent.
 */
import type { Hand } from './gestures';

export interface Detector { detect(video: HTMLVideoElement, at: number): Hand[]; close(): void }
export type HandStatus = 'off' | 'starting' | 'on' | 'error';
export interface HandSnapshot { status: HandStatus; problem: string }
type Listener = (hands: Hand[], at: number) => void;

/** Browser tests put this on the window to stand in for a camera and a person's hands. */
export interface HandDouble { push?: (hands: Hand[] | null) => void; fail?: string }
declare global { interface Window { __handDouble?: HandDouble } }

const OFF: HandSnapshot = { status: 'off', problem: '' };
const PROBLEMS: Record<string, string> = {
  NotAllowedError: 'The camera was not allowed. Allow it in the browser’s address bar, then try again.',
  NotFoundError: 'No camera was found.',
  NotReadableError: 'The camera is busy. Close other apps that use it and try again.',
};
/** Looking about twenty times a second is smooth enough and kind to an old phone. */
const EVERY_MS = 45;

let snapshot = OFF;
const watchers = new Set<() => void>();
const listeners = new Set<Listener>();
let video: HTMLVideoElement | null = null;
let stream: MediaStream | null = null;
let detector: Detector | null = null;
let frame = 0;
/** Counts starts and stops, so a camera that opens late is closed at once. */
let turn = 0;

function set(next: HandSnapshot) { snapshot = next; watchers.forEach((w) => w()); }
const emit = (hands: Hand[], at: number) => listeners.forEach((l) => l(hands, at));

export const handState = {
  get: () => snapshot,
  server: () => OFF,
  subscribe(watch: () => void) { watchers.add(watch); return () => { watchers.delete(watch); }; },
};
/** Every look at the camera, with the hands seen in it (none is an empty list). */
export function onHands(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
/** The camera's picture, for showing the student their own hand. Null when off or in a test. */
export const handStream = () => stream;

export async function startHands() {
  if (snapshot.status === 'starting' || snapshot.status === 'on') return;
  const mine = ++turn;
  set({ status: 'starting', problem: '' });
  const double = window.__handDouble;
  if (double) {
    if (double.fail) return set({ status: 'error', problem: double.fail });
    double.push = (hands) => emit(hands ?? [], performance.now());
    return set({ status: 'on', problem: '' });
  }
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
    const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
    if (mine !== turn) return opened.getTracks().forEach((t) => t.stop());
    stream = opened;
    opened.getVideoTracks()[0]?.addEventListener('ended', () => { stopHands(); set({ status: 'error', problem: 'The camera stopped. Turn hand control on again.' }); });
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = opened;
    await video.play();
    const made = await (await import('./detector')).loadDetector();
    if (mine !== turn) return made.close();
    detector = made;
    set({ status: 'on', problem: '' });
    let looked = 0, seenTime = -1;
    const loop = (now: number) => {
      if (mine !== turn) return;
      frame = requestAnimationFrame(loop);
      if (now - looked < EVERY_MS || !video || video.readyState < 2 || video.currentTime === seenTime || document.hidden) return;
      looked = now;
      seenTime = video.currentTime;
      try { emit(detector!.detect(video, now), now); }
      catch (error) { console.error('Hand tracking failed:', error); stopHands(); set({ status: 'error', problem: 'Hand control stopped working on this device. Use touch or the mouse.' }); }
    };
    frame = requestAnimationFrame(loop);
  } catch (error) {
    if (mine !== turn) return;
    release();
    console.error('Hand control could not start:', error);
    set({ status: 'error', problem: PROBLEMS[(error as Error).name] ?? 'Hand control could not start on this device. Use touch or the mouse.' });
  }
}

function release() {
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  if (video) video.srcObject = null;
  video = null;
  detector?.close();
  detector = null;
  if (typeof window !== 'undefined' && window.__handDouble) delete window.__handDouble.push;
}

export function stopHands() {
  turn++;
  release();
  set(OFF);
}
