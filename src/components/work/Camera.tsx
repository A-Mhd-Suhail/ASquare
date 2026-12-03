'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { capture, HINTS, judgeFrame, type PictureHint } from './frame';

const PROBLEMS: Record<string, string> = {
  NotAllowedError: 'The camera was not allowed. Allow it in the browser’s address bar (and on a Mac in System Settings > Privacy & Security > Camera), then press Start camera again.',
  NotFoundError: 'No camera was found.',
  NotReadableError: 'The camera is busy or could not start. Close other apps that use it and try again.',
  OverconstrainedError: 'That camera is no longer available. Choose another.',
};

/** The live camera. It runs only between Start camera and Stop camera. */
export const PHONE = 'phone-camera';

export function Camera({ onCapture, phoneStream = null }: { onCapture(picture: Blob): void; /** The phone's live picture, when a phone is connected. It is an in-app source, not a system camera. */ phoneStream?: MediaStream | null }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  /** Counts starts and stops, so a camera that opens late is closed at once. */
  const turn = useRef(0);
  const usingPhone = useRef(false);
  const [on, setOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [chosen, setChosen] = useState('');
  const [hint, setHint] = useState<PictureHint | null>(null);
  const [upsideDown, setUpsideDown] = useState(false);
  const [problem, setProblem] = useState('');

  const stop = useCallback(() => {
    turn.current++;
    // The phone's picture belongs to the phone connection: only this computer's own cameras are switched off here.
    if (!usingPhone.current) stream.current?.getTracks().forEach((t) => t.stop());
    usingPhone.current = false;
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setOn(false);
    setStarting(false);
    setHint(null);
  }, []);

  function showPhone(media: MediaStream) {
    stop();
    usingPhone.current = true;
    stream.current = media;
    setProblem('');
    setChosen(PHONE);
    if (video.current) { video.current.srcObject = media; void video.current.play().catch(() => undefined); }
    setOn(true);
  }

  async function start(deviceId?: string) {
    if (deviceId === PHONE) { if (phoneStream) showPhone(phoneStream); else setProblem('The phone camera is not connected.'); return; }
    stop();
    const mine = turn.current;
    setProblem('');
    if (!navigator.mediaDevices?.getUserMedia) return setProblem('This browser cannot use a camera here. Open the app at http://localhost, or upload a photo instead.');
    setStarting(true);
    try {
      const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 }, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
      if (mine !== turn.current) return opened.getTracks().forEach((t) => t.stop());
      stream.current = opened;
      const track = opened.getVideoTracks()[0];
      track.addEventListener('ended', () => { stop(); setProblem('The camera stopped. Press Start camera to try again.'); });
      if (video.current) { video.current.srcObject = opened; await video.current.play().catch(() => undefined); }
      setOn(true);
      setChosen(track.getSettings().deviceId ?? deviceId ?? '');
      // Camera names are only given once a camera has been allowed.
      setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'));
    } catch (error) {
      if (mine === turn.current) setProblem(PROBLEMS[(error as Error).name] ?? 'The camera could not be started.');
    } finally {
      if (mine === turn.current) setStarting(false);
    }
  }

  // If the phone goes away while its picture is showing, say so and return to this computer's cameras.
  useEffect(() => {
    if (phoneStream || !usingPhone.current) return;
    stop();
    setChosen('');
    setProblem('The phone camera disconnected. Press Start camera to use this computer’s camera.');
  }, [phoneStream, stop]);

  // Never left running: not after leaving the page, and not while it is out of sight.
  useEffect(() => {
    const away = () => { if (document.visibilityState === 'hidden') stop(); };
    document.addEventListener('visibilitychange', away);
    return () => { document.removeEventListener('visibilitychange', away); stop(); };
  }, [stop]);

  useEffect(() => {
    if (!on) return;
    const small = document.createElement('canvas');
    small.width = 160; small.height = 120;
    const context = small.getContext('2d', { willReadFrequently: true });
    const timer = setInterval(() => {
      if (!context || !video.current?.videoWidth) return;
      context.drawImage(video.current, 0, 0, small.width, small.height);
      const { data } = context.getImageData(0, 0, small.width, small.height);
      const grey = new Uint8Array(small.width * small.height);
      for (let i = 0; i < grey.length; i++) grey[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
      setHint(judgeFrame(grey, small.width, small.height));
    }, 700);
    return () => clearInterval(timer);
  }, [on]);

  async function take() {
    if (!video.current) return;
    const picture = await capture(video.current, upsideDown);
    if (!picture) return setProblem('The picture is not ready yet. Wait a moment and press Capture again.');
    // One picture is enough: the camera goes off straight away.
    stop();
    onCapture(picture);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {!on && <button type="button" className="btn btn-sun" disabled={starting} onClick={() => void start(chosen === PHONE && !phoneStream ? undefined : chosen || undefined)}>{starting ? 'Starting…' : 'Start camera'}</button>}
        {(on || starting) && <button type="button" className="btn btn-danger" onClick={stop}>Stop camera</button>}
        {on && <p className="flex items-center gap-2 font-bold text-danger" role="status" data-testid="camera-on" data-source={chosen === PHONE ? 'phone' : 'device'}><span aria-hidden="true" className="h-3 w-3 animate-pulse rounded-full bg-danger motion-reduce:animate-none" />Camera is on</p>}
        {(devices.length > 1 || phoneStream) && (
          <label className="flex items-center gap-2">Camera
            <select className="field w-auto" data-testid="camera-select" value={chosen} onChange={(e) => { setChosen(e.target.value); if (on) void start(e.target.value); }}>
              {!devices.length && <option value="">This computer’s camera</option>}
              {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 1}`}</option>)}
              {phoneStream && <option value={PHONE}>Phone Camera</option>}
            </select>
          </label>
        )}
      </div>
      <div className={on ? 'relative overflow-hidden rounded-xl bg-black' : 'hidden'}>
        <video ref={video} muted playsInline className={`block w-full ${upsideDown ? 'rotate-180' : ''}`} aria-label="Live camera picture" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-[8%] rounded-lg border-4 border-dashed border-marigold" />
      </div>
      {on && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary !px-8" onClick={() => void take()}>Capture</button>
          <p role="status" data-testid="camera-hint">{hint ? HINTS[hint] : 'Put the paper inside the dashed frame.'}</p>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={upsideDown} onChange={(e) => setUpsideDown(e.target.checked)} /> Turn the picture upside down</label>
        </div>
      )}
      {problem && <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger" data-testid="camera-problem">{problem}</p>}
    </div>
  );
}
