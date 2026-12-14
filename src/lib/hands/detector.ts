'use client';

/**
 * The real tracker: Google's MediaPipe Hand Landmarker, running in this browser. Its engine and
 * model are served by this site (public/hands), and the pictures it looks at go nowhere.
 */
import type { Detector } from './camera';

export async function loadDetector(): Promise<Detector> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks('/hands/wasm');
  const make = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/hands/hand_landmarker.task', delegate },
    runningMode: 'VIDEO',
    // Two, so both hands can stretch a 3D picture.
    numHands: 2,
  });
  // Some older phones have no graphics support for it; the processor does the work instead.
  const tracker = await make('GPU').catch(() => make('CPU'));
  return {
    detect: (video, at) => tracker.detectForVideo(video, at).landmarks,
    close: () => tracker.close(),
  };
}
