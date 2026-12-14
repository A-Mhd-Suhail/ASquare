/**
 * Puts the hand tracker's engine where the app serves it from, so no other site is ever contacted.
 * The files come from the installed @mediapipe/tasks-vision package (Apache 2.0). The model,
 * public/hands/hand_landmarker.task, is kept in the project.
 */
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const from = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const to = path.join(root, 'public', 'hands', 'wasm');
await mkdir(to, { recursive: true });
for (const name of ['vision_wasm_internal', 'vision_wasm_nosimd_internal']) {
  for (const type of ['js', 'wasm']) await copyFile(path.join(from, `${name}.${type}`), path.join(to, `${name}.${type}`));
}
// The worker (public/hands/worker.js) loads the package's script build from here. It is renamed to .js
// because browsers refuse to run a script served with the .cjs type.
await copyFile(path.join(from, '..', 'vision_bundle.cjs'), path.join(to, 'vision_bundle.js'));
