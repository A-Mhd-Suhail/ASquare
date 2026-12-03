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

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId));
  }, []);

  // The list is read when the page opens and whenever a camera is plugged in, switched on or taken away.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the camera list is the point of this effect.
    void refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
  }, [refreshDevices]);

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
      await refreshDevices();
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

  // Three sources, always listed: this Mac's camera, its Desk View camera, and the phone.
  // Desk View is a camera macOS offers to the browser; it is listed here when the browser can see it.
  const desk = devices.find((d) => /desk view/i.test(d.label));
  const own = devices.filter((d) => d !== desk);
  const picker = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 font-bold">Camera
        <select className="field w-auto" data-testid="camera-select" value={chosen} onChange={(e) => { setChosen(e.target.value); if (on) void start(e.target.value); }}>
          <option value={own[0]?.deviceId ?? ''}>MacBook Camera</option>
          {own.slice(1).map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `Camera ${i + 2}`}</option>)}
          {desk ? <option value={desk.deviceId}>MacBook Desk View Camera</option> : <option value="no-desk-view" disabled>MacBook Desk View Camera (not found)</option>}
          {phoneStream ? <option value={PHONE}>Phone Camera</option> : <option value="no-phone" disabled>Phone Camera (not connected)</option>}
        </select>
      </label>
      <button type="button" className="btn btn-tool" onClick={() => void refreshDevices()}>Refresh cameras</button>
      {!desk && <p className="basis-full text-sm opacity-80" data-testid="desk-view-tip">Desk View not listed? On the Mac, open the Desk View app, then press Refresh cameras. It needs a MacBook with a Center Stage camera.</p>}
    </div>
  );

  // While the camera is on, it gets a whole screen of its own: picture first, one big shutter button.
  // It is the same page and the same video element, so nothing restarts when it opens.
  return (
    <div className="space-y-3">
      {!on && (
        <div className="panel flex flex-wrap items-center gap-3" data-testid="camera-start">
          <button type="button" className="btn btn-sun btn-big" disabled={starting} onClick={() => void start(chosen === PHONE && !phoneStream ? undefined : chosen || undefined)}>{starting ? 'Starting…' : 'Start camera'}</button>
          {starting && <button type="button" className="btn btn-danger" onClick={stop}>Stop camera</button>}
          {picker}
        </div>
      )}
      <div className={on ? 'camera-mode' : 'hidden'} role={on ? 'dialog' : undefined} aria-modal={on || undefined} aria-label="Camera" data-testid={on ? 'camera-mode' : undefined}>
        {on && (
        <div className="camera-mode-top">
          <p className="flex items-center gap-2 font-bold" role="status" data-testid="camera-on" data-source={chosen === PHONE ? 'phone' : 'device'}>
            <span aria-hidden="true" className="h-3 w-3 animate-pulse rounded-full bg-red-500 motion-reduce:animate-none" />Camera is on
          </p>
          {picker}
          <button type="button" className="btn btn-danger !bg-transparent !text-red-300" onClick={stop}>Stop camera</button>
        </div>
        )}
        <div className="camera-mode-stage">
          <video ref={video} muted playsInline className={`block ${upsideDown ? 'rotate-180' : ''}`} aria-label="Live camera picture" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-[7%] rounded-xl border-4 border-dashed border-marigold/80" />
        </div>
        {on && (
        <div className="camera-mode-bottom">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--marigold)]" checked={upsideDown} onChange={(e) => setUpsideDown(e.target.checked)} /> Turn the picture upside down</label>
          <button type="button" className="shutter" onClick={() => void take()} aria-label="Capture" />
          <p role="status" data-testid="camera-hint" className="max-w-xs text-sm">{hint ? HINTS[hint] : 'Put the paper inside the dashed frame.'}</p>
        </div>
        )}
        {on && problem && <p role="alert" className="absolute inset-x-4 top-20 rounded-xl bg-red-950/90 p-3 text-red-100" data-testid="camera-problem">{problem}</p>}
      </div>
      {!on && problem && <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger" data-testid="camera-problem">{problem}</p>}
    </div>
  );
}
