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
    <svg viewBox={`0 0 ${path.size} ${path.size}`} className="mx-auto block h-64 w-64 rounded-xl bg-white" role="img" aria-label="QR code for connecting a phone" data-testid="phone-qr" data-link={text} shapeRendering="crispEdges">
      <path d={path.d} fill="#000" />
    </svg>
  );
}

const STEPS = { waiting: 'Waiting for phone', paired: 'Phone connected', ready: 'Camera ready' } as const;

/** The "Connect Phone Camera" button and its window. */
export function PhoneCameraConnect({ phone }: { phone: PhoneCamera }) {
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
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="font-bold text-leaf" data-testid="phone-connected">📱 {status === 'ready' ? 'Phone camera connected' : 'Phone connecting…'}</p>
          <button type="button" className="btn btn-quiet" onClick={disconnect}>Disconnect phone</button>
        </div>
      ) : (
        <button type="button" className="btn btn-quiet" onClick={() => { setOpen(true); void start(); }}>📱 Connect Phone Camera</button>
      )}
      {status === 'ended' && !open && problem && <p role="status" className="rounded-xl bg-marigold-soft p-3">{problem}</p>}
      <dialog ref={dialog} className="m-auto w-[min(92vw,26rem)] rounded-2xl p-6 backdrop:bg-black/50" aria-labelledby="phone-title" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
        <div className="space-y-4 text-center">
          <h2 id="phone-title" className="text-2xl font-bold">Connect Phone Camera</h2>
          {status === 'starting' && <p role="status">Making your code…</p>}
          {link && status === 'waiting' && (
            <>
              <Qr text={link} />
              <p className="text-lg font-bold">Scan this QR code with your phone.</p>
              {!reachable && <p className="rounded-xl bg-marigold-soft p-3 text-left text-sm" data-testid="phone-unreachable">A phone far away cannot open this computer’s own address. Open NEBULA from its public https address (or set <code>PHONE_CAMERA_BASE_URL</code>) so the code works on a phone.</p>}
            </>
          )}
          {(status === 'waiting' || connected) && (
            <ol className="flex justify-center gap-2 text-sm" aria-label="Progress">
              {(['waiting', 'paired', 'ready'] as const).map((s) => (
                <li key={s} data-testid={`phone-step-${s}`} aria-current={s === step ? 'step' : undefined} className={`rounded-full px-3 py-1 ${s === step ? 'bg-[var(--pen)] font-bold text-white' : 'bg-paper text-soft'}`}>{STEPS[s]}</li>
              ))}
            </ol>
          )}
          {status === 'ready' && <p role="status" className="text-lg font-bold text-leaf">Your phone camera is ready. Choose “Phone Camera” in the Camera list.</p>}
          {status === 'waiting' && <p className="text-soft" data-testid="phone-timer">The code works for {left} more seconds.</p>}
          {status === 'expired' && <p role="alert" className="rounded-xl bg-marigold-soft p-3" data-testid="phone-expired">This code ran out of time.</p>}
          {(status === 'error' || status === 'ended') && problem && <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger">{problem}</p>}
          <div className="flex flex-wrap justify-center gap-3">
            {(status === 'waiting' || status === 'expired' || status === 'error' || status === 'ended') && <button type="button" className="btn btn-sun" onClick={() => void start()}>Make a new code</button>}
            <button type="button" className="btn btn-quiet" onClick={() => { setOpen(false); if (status !== 'ready' && status !== 'paired') disconnect(); }}>{status === 'ready' ? 'Done' : connected ? 'Close' : 'Cancel'}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
