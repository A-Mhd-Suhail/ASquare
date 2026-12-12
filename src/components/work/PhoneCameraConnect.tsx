'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import type { PhoneCamera } from '@/lib/phone-camera/useHostCamera';

/** The QR code is drawn here, on this computer. The address (with its one-time code) is never sent to a drawing service. */
function Qr({ text }: { text: string }) {
  const path = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(text);
    code.make();
    const n = code.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { d, size: n + 8 };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${path.size} ${path.size}`} className="block h-56 w-56 bg-white sm:h-64 sm:w-64" role="img" aria-label="QR code for connecting a phone" data-testid="phone-qr" data-link={text} shapeRendering="crispEdges">
      <path d={path.d} fill="#000" />
    </svg>
  );
}

const STEPS = { waiting: 'Waiting for phone', paired: 'Phone connected', ready: 'Camera ready' } as const;

/** The "Connect Phone Camera" button and its window. */
export function PhoneCameraConnect({ phone, onDone }: { phone: PhoneCamera; /** Shows the phone's picture at once when Done is pressed. */ onDone?(): void }) {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const { status, link, expiresAt, reachable, problem, start, disconnect } = phone;
  const connected = status === 'paired' || status === 'ready';

  useEffect(() => {
    if (!open || status !== 'waiting') return;
    const tick = () => setLeft(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [open, status, expiresAt]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const step = status === 'ready' ? 'ready' : status === 'paired' ? 'paired' : 'waiting';
  return (
    <>
      {status === 'ready' || status === 'paired' ? (
        <div className="flex flex-wrap items-center gap-3 px-1">
          <p role="status" className="status" data-tone={status === 'ready' ? 'ok' : 'wait'} data-testid="phone-connected">{status === 'ready' ? 'Phone camera connected' : 'Phone connecting…'}</p>
          <button type="button" className="btn btn-quiet !min-h-11" onClick={disconnect}>Disconnect phone</button>
        </div>
      ) : (
        <button type="button" className="btn btn-quiet" onClick={() => { setOpen(true); void start(); }}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2" /></svg>
          Connect Phone Camera
        </button>
      )}
      {status === 'ended' && !open && problem && <p role="status" className="notice basis-full">{problem}</p>}
      <dialog ref={dialog} className="m-auto w-[min(94vw,27rem)] rounded-[var(--radius-card)] border border-line bg-surface p-0 text-ink shadow-[var(--shadow-float)] backdrop:bg-[#10261f]/60" aria-labelledby="phone-title" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <div className="space-y-5 p-5 sm:p-6">
          <h2 id="phone-title" className="text-2xl font-bold">Connect Phone Camera</h2>
          {status === 'starting' && <p role="status" className="status" data-tone="wait">Making your code…</p>}
          {link && status === 'waiting' && (
            <div className="space-y-4">
              <div className="flex justify-center"><div className="qr-frame"><Qr text={link} /></div></div>
              <ol className="space-y-1.5 text-base">
                <li><span className="font-semibold">1.</span> Open the camera on your phone.</li>
                <li><span className="font-semibold">2.</span> Point it at this code and tap the link.</li>
                <li><span className="font-semibold">3.</span> Tap <strong>Start Camera</strong> on your phone.</li>
              </ol>
              {!reachable && <p className="notice text-sm" data-testid="phone-unreachable">A phone far away cannot open this computer’s own address. Open Nebula from its public https address (or set <code>PHONE_CAMERA_BASE_URL</code>) so the code works on a phone.</p>}
            </div>
          )}
          {(status === 'waiting' || connected) && (
            <ol className="flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="Progress">
              {(['waiting', 'paired', 'ready'] as const).map((s) => (
                <li key={s} data-testid={`phone-step-${s}`} aria-current={s === step ? 'step' : undefined} className={`status ${s === step ? '!font-bold' : 'text-soft'}`} data-tone={s === step ? (s === 'ready' ? 'ok' : 'wait') : undefined}>{STEPS[s]}</li>
              ))}
            </ol>
          )}
          {status === 'paired' && <p className="notice" data-testid="phone-next">Now tap <strong>Start Camera</strong> on your phone, if you have not. Keep the phone and this computer on the same Wi-Fi.</p>}
          {status === 'ready' && <p role="status" className="notice" data-tone="ok">Your phone camera is ready. {onDone ? 'Press Done to see it.' : 'Choose “Phone Camera” in the Camera list.'}</p>}
          {status === 'waiting' && <p className="text-sm text-soft tnum" data-testid="phone-timer">The code works for {left} more seconds.</p>}
          {status === 'expired' && <p role="alert" className="notice" data-testid="phone-expired">This code ran out of time.</p>}
          {(status === 'error' || status === 'ended') && problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          <div className="flex flex-wrap gap-3">
            {(status === 'waiting' || status === 'expired' || status === 'error' || status === 'ended') && <button type="button" className="btn btn-sun" onClick={() => void start()}>Make a new code</button>}
            <button type="button" className="btn btn-quiet" onClick={() => { setOpen(false); if (status === 'ready') onDone?.(); else if (status !== 'paired') disconnect(); }}>{status === 'ready' ? 'Done' : connected ? 'Close' : 'Cancel'}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
