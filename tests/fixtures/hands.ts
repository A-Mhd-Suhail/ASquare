import type { Hand } from '@/lib/hands/gestures';

/**
 * A made-up hand with the 21 points a hand tracker gives, as the camera sees it (not mirrored).
 * x, y is where the index fingertip is when the hand is open.
 */
export function hand({ x, y, pinch = false, fist = false, point = false }: { x: number; y: number; pinch?: boolean; fist?: boolean; point?: boolean }): Hand {
  const wrist = { x, y: y + 0.3 };
  const points = Array.from({ length: 21 }, () => ({ x: wrist.x, y: wrist.y, z: 0 }));
  const put = (i: number, dx: number, dy: number) => { points[i] = { x: wrist.x + dx, y: wrist.y + dy, z: 0 }; };
  // The thumb.
  put(1, -0.04, -0.03); put(2, -0.07, -0.07); put(3, -0.09, -0.11); put(4, -0.1, -0.15);
  // Index, middle, ring and little fingers: knuckle, two joints, tip.
  ([[5, -0.04], [9, 0], [13, 0.035], [17, 0.065]] as const).forEach(([base, dx], finger) => {
    const reach = fist || (point && finger > 0) ? [-0.15, -0.19, -0.16, -0.12] : [-0.15, -0.21, -0.26, finger === 0 ? -0.3 : -0.29];
    reach.forEach((dy, joint) => put(base + joint, dx, dy));
  });
  if (pinch) {
    // Thumb and index tips meet part of the way up.
    const meet = { x: wrist.x - 0.06, y: wrist.y - 0.22, z: 0 };
    points[4] = { ...meet };
    points[8] = { ...meet, x: meet.x + 0.01 };
  }
  return points;
}
