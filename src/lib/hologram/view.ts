/** Turning, zooming and moving a 3D picture, and where each of its points lands on the screen. */
import type { Change } from '../hands/gestures';
import type { V } from './models';
export { pickModel } from './models';

export interface View { yaw: number; pitch: number; zoom: number; panX: number; panY: number }
export const START: View = { yaw: 0, pitch: 0.35, zoom: 1, panX: 0, panY: 0 };
const within = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

export const move = (v: View, c: Change): View => ({
  yaw: v.yaw + c.yaw,
  pitch: within(v.pitch + c.pitch, 1.4),
  zoom: Math.max(0.4, Math.min(3, v.zoom * c.zoom)),
  panX: within(v.panX + c.panX, 0.5),
  panY: within(v.panY + c.panY, 0.5),
});

/** Model units run from about -1 to 1; z grows away from the viewer. */
export function project([x, y, z]: V, view: View, { width, height }: { width: number; height: number }) {
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
  const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
  const y1 = y * cp - z1 * sp, z2 = z1 * cp + y * sp;
  const scale = (3.2 / (3.2 + z2)) * view.zoom * Math.min(width, height) * 0.38;
  // In the model y points up; on the screen it points down.
  return { x: width / 2 + view.panX * width + x1 * scale, y: height / 2 + view.panY * height - y1 * scale, scale, depth: z2 };
}
