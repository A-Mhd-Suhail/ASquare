/** Shared by the Mac page, the phone page and the server. No secrets live here. */

/** An unused QR code stops working after this long. */
export const PAIRING_MS = 2 * 60_000;
/** A connected session ends after this long, however it is used. */
export const SESSION_MS = 2 * 60 * 60_000;
/** A session whose two sides have both gone quiet for this long is over. */
export const QUIET_MS = 45_000;

export type Role = 'host' | 'phone';
export type SignalType = 'offer' | 'answer' | 'ice' | 'need-offer' | 'bye';

export interface Signal { n: number; type: SignalType; data: string }

export type SessionState = 'waiting' | 'paired' | 'closed' | 'expired';

export interface PollReply {
  state: SessionState;
  /** True when the other side has asked the server for news recently. */
  peerHere: boolean;
  signals: Signal[];
}

export const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** STUN only: free, and enough for most home and mobile networks. There is deliberately no paid TURN relay. */
export const ICE_SERVERS: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

/** A modest picture: sharp enough to read handwriting, light enough for ordinary phones and mobile data. */
export const PHONE_VIDEO: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 1280 },
  height: { ideal: 960 },
  frameRate: { ideal: 15, max: 24 },
};

/** Asks for an error message the child can understand. */
export function friendlyProblem(name: string): string {
  switch (name) {
    case 'NotAllowedError': return 'The camera was not allowed. Tap the lock icon in the address bar, allow the camera, then try again.';
    case 'NotFoundError': return 'This phone has no camera we can use.';
    case 'NotReadableError': return 'The camera is busy. Close other apps that use it, then try again.';
    case 'OverconstrainedError': return 'That camera is not available. Try the other one.';
    default: return 'The camera could not start. Please try again.';
  }
}
