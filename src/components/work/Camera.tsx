'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { capture, HINTS, judgeFrame, type PictureHint } from './frame';

const PROBLEMS: Record<string, string> = {
  NotAllowedError: 'The camera was not allowed. Allow it in the browser’s address bar (and on a Mac in System Settings > Privacy & Security > Camera), then press Start camera again.',
  NotFoundError: 'No camera was found.',
  NotReadableError: 'The camera is busy or could not start. Close other apps that use it and try again.',
  OverconstrainedError: 'That camera is no longer available. Choose another.',
};

/** The live camera. It runs only between Start camera and Stop camera. */
export const PHONE = 'phone-camera';

const SOURCE_ICON = {
  laptop: 'M5 6h14v9H5zM2.5 19h19',
  desk: 'M4 8l8-4 8 4M12 4v9M6 20h12M9 16l-2 4M15 16l2 4',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
} as const;
const SourceIcon = ({ kind }: { kind: keyof typeof SOURCE_ICON }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SOURCE_ICON[kind]} /></svg>
);

export function Camera({ onCapture, phoneStream = null, phoneConnect = null, inline = false, onVideo, stageOverlay = null, footer = null, onFlip }: { /** Whether the picture is shown upside down, so the page can be read the right way up. */ onFlip?(upsideDown: boolean): void; onCapture?(picture: Blob): void; /** Live Test: the camera stays in the page, with no shutter, and the page reads the video itself. */ inline?: boolean; /** The video element while the camera is on, otherwise null. */ onVideo?(video: HTMLVideoElement | null): void; /** Drawn over the picture, never into it. */ stageOverlay?: ReactNode; /** Shown under the picture while the camera is on (inline only). */ footer?: ReactNode; /** The phone's live picture, when a phone is connected. It is an in-app source, not a system camera. */ phoneStream?: MediaStream | null; /** The Connect Phone Camera control, shown in the phone's own row. It can ask for the phone's picture to be shown. */ phoneConnect?: ReactNode | ((show: () => void) => ReactNode) }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  /** Counts starts and stops, so a camera that opens late is closed at once. */
  const turn = useRef(0);
  const usingPhone = useRef(false);
  /** Raised when the connect window asks for the phone's picture to be shown. */
  const [asked, setAsked] = useState(0);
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

  useEffect(() => {
    if (asked && phoneStream) queueMicrotask(() => showPhone(phoneStream));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it is asked for.
  }, [asked]);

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

  useEffect(() => { onFlip?.(upsideDown); }, [upsideDown, onFlip]);

  useEffect(() => {
    onVideo?.(on ? video.current : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- "onVideo" is read when the camera turns on or off.
  }, [on]);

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
    onCapture?.(picture);
  }

  // Three sources, always listed: this Mac's camera, its Desk View camera, and the phone.
  // Desk View is a camera macOS offers to the browser; it is listed here when the browser can see it.
  const desk = devices.find((d) => /desk view/i.test(d.label));
  const own = devices.filter((d) => d !== desk);
  const firstOwn = own[0]?.deviceId ?? '';
  const sources: { id: string; label: string; note: string; ok: boolean; icon: keyof typeof SOURCE_ICON; chosen: boolean }[] = [
    { id: firstOwn, label: 'MacBook Camera', note: 'The camera above the screen', ok: true, icon: 'laptop', chosen: chosen === '' || (Boolean(firstOwn) && chosen === firstOwn) },
    ...own.slice(1).map((d, i) => ({ id: d.deviceId, label: d.label || `Camera ${i + 2}`, note: 'Another camera', ok: true, icon: 'laptop' as const, chosen: chosen === d.deviceId })),
    { id: desk?.deviceId ?? 'no-desk-view', label: 'MacBook Desk View Camera', note: desk ? 'Looks down at the desk' : 'Not found', ok: Boolean(desk), icon: 'desk', chosen: Boolean(desk) && chosen === desk?.deviceId },
    { id: PHONE, label: 'Phone Camera', note: phoneStream ? 'Connected' : 'Not connected', ok: Boolean(phoneStream), icon: 'phone', chosen: chosen === PHONE },
  ];
  const picker = (compact: boolean) => (
    <div className={compact ? 'flex flex-wrap items-center gap-2' : 'space-y-3'}>
      {!compact && <h3 id="camera-sources" className="text-lg font-bold">Choose a camera</h3>}
      <div role="radiogroup" aria-label="Camera" aria-labelledby={compact ? undefined : 'camera-sources'} data-testid="camera-select" className={compact ? 'flex flex-wrap gap-2' : 'source-list'}>
        {sources.map((src) => {
          const isPhone = src.id === PHONE;
          const pick = () => { setChosen(src.id); if (on) void start(src.id); };
          return (
            <div key={src.label} className={compact ? undefined : 'flex flex-wrap items-stretch gap-2'}>
              <button type="button" role="radio" aria-checked={src.chosen} disabled={!src.ok} data-compact={compact || undefined} onClick={pick}
                className={`source ${compact ? '!min-h-11 !w-auto !px-3' : 'min-w-0 flex-1'} disabled:cursor-not-allowed disabled:opacity-60`}>
                {!compact && <span className="source-icon"><SourceIcon kind={src.icon} /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold leading-tight">{src.label}</span>
                  {!compact && <span className="block text-sm text-soft">{src.note}</span>}
                </span>
                {src.chosen && <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
              </button>
              {isPhone && !compact && (typeof phoneConnect === 'function' ? phoneConnect(() => setAsked((n) => n + 1)) : phoneConnect)}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-3">
        <button type="button" className="btn btn-tool" onClick={() => void refreshDevices()}>Refresh cameras</button>
        {!desk && <p className="basis-full text-sm text-soft" data-testid="desk-view-tip">Desk View not listed? On the Mac, open the Desk View app, then press Refresh cameras. It needs a MacBook with a Center Stage camera.</p>}
      </div>
    </div>
  );

  // While the camera is on, it gets a whole screen of its own: picture first, one big shutter button.
  // It is the same page and the same video element, so nothing restarts when it opens.
  return (
    <div className="space-y-3">
      {!on && (
        <div className="space-y-5" data-testid="camera-start">
          {picker(false)}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-sun btn-big" disabled={starting} onClick={() => void start(chosen === PHONE && !phoneStream ? undefined : chosen || undefined)}>{starting ? 'Starting…' : 'Start camera'}</button>
            {starting && <button type="button" className="btn btn-danger" onClick={stop}>Stop camera</button>}
          </div>
        </div>
      )}
      <div className={on ? (inline ? 'camera-inline' : 'camera-mode') : 'hidden'} role={on && !inline ? 'dialog' : undefined} aria-modal={on && !inline ? true : undefined} aria-label="Camera" data-testid={on ? (inline ? 'camera-inline' : 'camera-mode') : undefined}>
        {on && (
        <div className="camera-mode-top">
          <p className="status !text-base" data-tone="live" role="status" data-testid="camera-on" data-source={chosen === PHONE ? 'phone' : 'device'}>Camera is on</p>
          {picker(true)}
          <button type="button" className="btn btn-quiet" onClick={stop}>Stop camera</button>
        </div>
        )}
        <div className={inline ? 'camera-inline-stage' : 'camera-mode-stage'}>
          <video ref={video} muted playsInline className={`block ${upsideDown ? 'rotate-180' : ''}`} aria-label="Live camera picture" />
          {!inline && <div aria-hidden="true" className="pointer-events-none absolute inset-[7%] rounded-lg border-2 border-dashed border-marigold/80" />}
          {on && stageOverlay}
        </div>
        {on && inline && (
        <div className="camera-inline-bottom">
          {footer}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-[var(--marigold)]" checked={upsideDown} onChange={(e) => setUpsideDown(e.target.checked)} /> Turn the picture upside down</label>
          <p role="status" data-testid="camera-hint" className="text-sm">{hint ? (hint === 'good' ? 'Looks clear.' : HINTS[hint]) : ''}</p>
        </div>
        )}
        {on && !inline && (
        <div className="camera-mode-bottom">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--marigold)]" checked={upsideDown} onChange={(e) => setUpsideDown(e.target.checked)} /> Turn the picture upside down</label>
          <button type="button" className="shutter" onClick={() => void take()} aria-label="Capture" />
          <p role="status" data-testid="camera-hint" className="max-w-xs text-sm">{hint ? HINTS[hint] : 'Put the paper inside the dashed frame.'}</p>
        </div>
        )}
        {on && problem && <p role="alert" className="absolute inset-x-4 top-20 rounded-lg bg-red-950/90 p-3 text-red-100" data-testid="camera-problem">{problem}</p>}
      </div>
      {!on && problem && <p role="alert" className="notice" data-tone="bad" data-testid="camera-problem">{problem}</p>}
    </div>
  );
}
