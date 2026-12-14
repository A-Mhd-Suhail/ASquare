'use client';

/**
 * The real tracker: Google's MediaPipe Hand Landmarker, running in this browser. Its engine and
 * model are served by this site (public/hands), and the pictures it looks at go nowhere.
 * It runs in a worker (public/hands/worker.js); a browser that cannot do that runs it in the page.
 */
import type { Hand, Point } from './gestures';

export interface Detector {
  /** The hands in the picture as it is now. */
  look(video: HTMLVideoElement, at: number): Promise<Hand[]>;
  /** One hand is twice as quick as looking for two, so two are asked for only when both are used. */
  setHands(count: number): void;
  close(): void;
  /** The shortest time between two looks. */
  every: number;
}

const withWorld = (points: Point[][], world: Point[][]): Hand[] => points.map((p, i) => Object.assign(p, { world: world[i] }));

async function inWorker(hands: number): Promise<Detector> {
  const worker = new Worker('/hands/worker.js');
  type Reply = { type: 'ready' } | { type: 'seen'; points: Point[][]; world: Point[][] } | { type: 'error'; message: string };
  let waiting: { done(reply: Reply): void; fail(error: Error): void } | null = null;
  const next = () => new Promise<Reply>((done, fail) => { waiting = { done, fail }; });
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if (data.type === 'error') waiting?.fail(new Error(data.message));
    else waiting?.done(data);
    waiting = null;
  };
  worker.onerror = (event) => { waiting?.fail(new Error(event.message || 'The hand tracker could not load.')); waiting = null; };
  const ready = next();
  worker.postMessage({ type: 'start', hands });
  try { await ready; } catch (error) { worker.terminate(); throw error; }
  return {
    every: 12,
    async look(video, at) {
      const bitmap = await createImageBitmap(video);
      const reply = next();
      worker.postMessage({ type: 'frame', bitmap, at }, [bitmap]);
      const seen = await reply;
      return seen.type === 'seen' ? withWorld(seen.points, seen.world) : [];
    },
    setHands: (count) => worker.postMessage({ type: 'hands', hands: count }),
    // A look still in flight is simply dropped with the worker.
    close: () => worker.terminate(),
  };
}

async function inPage(hands: number): Promise<Detector> {
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks('/hands/wasm');
  const make = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/hands/hand_landmarker.task', delegate },
    runningMode: 'VIDEO',
    numHands: hands,
  });
  const tracker = await make('GPU').catch(() => make('CPU'));
  return {
    // It holds up the screen here, so it looks less often.
    every: 60,
    async look(video, at) {
      const found = tracker.detectForVideo(video, at);
      return withWorld(found.landmarks, found.worldLandmarks);
    },
    setHands: (count) => void tracker.setOptions({ numHands: count }),
    close: () => tracker.close(),
  };
}

export async function loadDetector(hands: number): Promise<Detector> {
  if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
    try { return await inWorker(hands); } catch (error) { console.warn('Hand tracking beside the page failed, so it runs in the page:', error); }
  }
  return inPage(hands);
}
