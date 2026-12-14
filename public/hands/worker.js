/**
 * The hand tracker, running beside the page instead of in it, so looking at the camera never makes
 * the screen stutter. Only this site's own files are loaded, and no picture leaves the device.
 * A plain script (not bundled): the tracker's engine can only be loaded with importScripts.
 */
self.module = { exports: {} };
self.exports = self.module.exports;
importScripts('/hands/wasm/vision_bundle.js');
const { FilesetResolver, HandLandmarker } = self.module.exports;
delete self.module;
delete self.exports;

let tracker = null;

async function start(hands) {
  const files = await FilesetResolver.forVisionTasks('/hands/wasm');
  const make = (delegate) => HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/hands/hand_landmarker.task', delegate },
    canvas: delegate === 'GPU' ? new OffscreenCanvas(1, 1) : undefined,
    runningMode: 'VIDEO',
    numHands: hands,
  });
  // Some older phones have no graphics support for it; the processor does the work instead.
  tracker = await make('GPU').catch(() => make('CPU'));
}

async function handle(data) {
  try {
    if (data.type === 'start') {
      await start(data.hands);
      self.postMessage({ type: 'ready' });
    } else if (data.type === 'hands') {
      await tracker.setOptions({ numHands: data.hands });
    } else if (data.type === 'frame') {
      const found = tracker.detectForVideo(data.bitmap, data.at);
      data.bitmap.close();
      self.postMessage({ type: 'seen', points: found.landmarks, world: found.worldLandmarks });
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String((error && error.message) || error) });
  }
}

// One message at a time, so a picture is never looked at while the tracker is being changed.
let queue = Promise.resolve();
self.onmessage = ({ data }) => { queue = queue.then(() => handle(data)); };
