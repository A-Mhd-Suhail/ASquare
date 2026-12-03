'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, listen, send } from '@/lib/phone-camera/client';
import { friendlyProblem, ICE_SERVERS, PHONE_VIDEO, type PollReply } from '@/lib/phone-camera/protocol';

type Phase = 'opening' | 'ready' | 'starting' | 'live' | 'ended' | 'invalid';

const KEEP = (id: string) => `avt:phone-camera:${id}`;
/** Opening the same link twice (React development mode does) must not spend the one-time code twice. */
const claims = new Map<string, Promise<{ phoneSecret: string }>>();

/** The page that opens when the QR code is scanned. Big, simple and nothing else. */
export function PhoneCameraPage() {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const pairing = useRef<{ id: string; secret: string } | null>(null);
  const pending = useRef<RTCIceCandidateInit[]>([]);
  const stopListening = useRef<() => void>(() => undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tries = useRef(0);
  const hostGoneAt = useRef(0);
  /** The newest `offer`, so a retry started from inside it calls the current one. */
  const retry = useRef<() => Promise<void>>(async () => undefined);
  const facing = useRef<'environment' | 'user'>('environment');
  const [phase, setPhase] = useState<Phase>('opening');
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');
  const [linked, setLinked] = useState(false);
  const [canFlip, setCanFlip] = useState(false);

  const stopCamera = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);

  const finish = useCallback((message: string, tellComputer: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    stopListening.current();
    pc.current?.close();
    pc.current = null;
    stopCamera();
    const p = pairing.current;
    if (p && tellComputer) void api({ op: 'close', id: p.id, secret: p.secret }).catch(() => undefined);
    if (p) try { sessionStorage.removeItem(KEEP(p.id)); } catch { /* storage may be blocked */ }
    pairing.current = null;
    setLinked(false);
    setNote(message);
    setPhase('ended');
  }, [stopCamera]);

  // 1. Join with the one-time code in the address, then remove it from the address bar.
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const id = params.get('s') ?? '';
    const token = params.get('t') ?? '';
    let kept: string | null = null;
    try { kept = id ? sessionStorage.getItem(KEEP(id)) : null; } catch { /* storage may be blocked */ }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only readable in the browser, after the page opens.
    if (kept) { pairing.current = { id, secret: kept }; setPhase('ready'); return; }
    if (!id || !token) { setPhase('invalid'); return; }
    const claim = claims.get(id + token) ?? api<{ phoneSecret: string }>({ op: 'claim', id, token });
    claims.set(id + token, claim);
    claim.then(({ phoneSecret }) => {
      pairing.current = { id, secret: phoneSecret };
      try { sessionStorage.setItem(KEEP(id), phoneSecret); } catch { /* storage may be blocked */ }
      history.replaceState(null, '', `${window.location.pathname}#s=${id}`);
      setPhase('ready');
    }).catch((error) => { setNote(error instanceof ApiError ? error.message : 'Could not open this code.'); setPhase('invalid'); });
  }, []);

  /** Sends the picture to the computer: a fresh connection every time, so a retry starts clean. */
  const offer = useCallback(async () => {
    const p = pairing.current;
    const media = stream.current;
    if (!p || !media) return;
    pc.current?.close();
    pending.current = [];
    const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    pc.current = connection;
    for (const track of media.getVideoTracks()) {
      track.contentHint = 'detail';
      connection.addTrack(track, media);
    }
    // Keeps the picture light enough for mobile data.
    for (const sender of connection.getSenders()) {
      const params = sender.getParameters();
      params.encodings = [{ ...(params.encodings?.[0] ?? {}), maxBitrate: 1_200_000, maxFramerate: 20 }];
      await sender.setParameters(params).catch(() => undefined);
    }
    connection.onicecandidate = (event) => { if (event.candidate && pc.current === connection) void send(p.id, p.secret, 'ice', JSON.stringify(event.candidate)).catch(() => undefined); };
    connection.onconnectionstatechange = () => {
      if (pc.current !== connection) return;
      const state = connection.connectionState;
      if (state === 'connected') { tries.current = 0; setLinked(true); setNote(''); }
      if (state === 'disconnected' || state === 'failed') {
        setLinked(false);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          if (pc.current !== connection || connection.connectionState === 'connected') return;
          if (++tries.current > 3) return finish('Could not connect to the computer. Both devices need the internet; some networks block this. Try another network.', true);
          setNote('Reconnecting…');
          void retry.current();
        }, state === 'failed' ? 500 : 4000);
      }
    };
    const description = await connection.createOffer();
    await connection.setLocalDescription(description);
    await send(p.id, p.secret, 'offer', JSON.stringify(connection.localDescription));
  }, [finish]);
  useEffect(() => { retry.current = offer; }, [offer]);

  // 2. Listen for the computer's answer and its requests.
  const listenToComputer = useCallback(() => {
    const p = pairing.current!;
    stopListening.current();
    hostGoneAt.current = 0;
    stopListening.current = listen(p.id, p.secret, async (reply: PollReply) => {
      if (reply.peerHere) hostGoneAt.current = 0;
      else if (!hostGoneAt.current) hostGoneAt.current = Date.now();
      else if (Date.now() - hostGoneAt.current > 30_000) return finish('The computer went away, so the camera was turned off.', false);
      for (const signal of reply.signals) {
        if (signal.type === 'answer' && pc.current && !pc.current.currentRemoteDescription) {
          await pc.current.setRemoteDescription(JSON.parse(signal.data) as RTCSessionDescriptionInit).catch(() => undefined);
          for (const c of pending.current.splice(0)) await pc.current.addIceCandidate(c).catch(() => undefined);
        } else if (signal.type === 'ice') {
          const candidate = JSON.parse(signal.data) as RTCIceCandidateInit;
          if (pc.current?.remoteDescription) await pc.current.addIceCandidate(candidate).catch(() => undefined);
          else pending.current.push(candidate);
        } else if (signal.type === 'need-offer' && stream.current) await offer().catch((e) => console.error('phone camera:', e));
        else if (signal.type === 'bye') return finish('The computer disconnected.', false);
      }
    }, (why) => finish(why === 'offline' ? 'The internet connection was lost.' : 'This connection has ended.', false), () => 1500);
  }, [finish, offer]);

  async function open(mode: 'environment' | 'user') {
    const constraints = { audio: false, video: { ...PHONE_VIDEO, facingMode: { ideal: mode } } };
    try { return await navigator.mediaDevices.getUserMedia(constraints); }
    catch (error) {
      if ((error as Error).name !== 'OverconstrainedError') throw error;
      return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    }
  }

  async function startCamera() {
    setProblem('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      return setProblem('This browser cannot share the camera. Open this page in Chrome.');
    }
    setPhase('starting');
    try {
      const media = await open(facing.current);
      stream.current = media;
      media.getVideoTracks()[0]?.addEventListener('ended', () => { if (stream.current === media) finish('The camera stopped.', true); });
      if (video.current) { video.current.srcObject = media; await video.current.play().catch(() => undefined); }
      setPhase('live');
      setCanFlip((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput').length > 1);
      tries.current = 0;
      listenToComputer();
      await offer();
    } catch (error) {
      stopCamera();
      setPhase('ready');
      setProblem(error instanceof ApiError ? error.message : friendlyProblem((error as Error).name));
    }
  }

  async function flip() {
    const next = facing.current === 'environment' ? 'user' : 'environment';
    try {
      const media = await open(next);
      facing.current = next;
      const track = media.getVideoTracks()[0];
      track.contentHint = 'detail';
      for (const sender of pc.current?.getSenders() ?? []) await sender.replaceTrack(track);
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = media;
      track.addEventListener('ended', () => { if (stream.current === media) finish('The camera stopped.', true); });
      if (video.current) { video.current.srcObject = media; await video.current.play().catch(() => undefined); }
    } catch (error) { setProblem(friendlyProblem((error as Error).name)); }
  }

  // The camera goes off when the page goes away. After a refresh the phone needs one new tap on Start Camera,
  // and the computer picks the picture up again by itself.
  useEffect(() => () => { stopListening.current(); if (timer.current) clearTimeout(timer.current); pc.current?.close(); stopCamera(); }, [stopCamera]);

  const live = phase === 'live';
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 p-4" data-testid="phone-page" data-phase={phase} data-linked={linked}>
      <header className="flex items-center gap-2 pt-2">
        <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--pen)] text-xl font-bold text-white">N</span>
        <p className="text-xl font-bold">NEBULA <span className="font-normal text-soft">Phone Camera</span></p>
      </header>

      {phase === 'opening' && <p role="status" className="text-lg">Connecting…</p>}

      {phase === 'invalid' && (
        <div className="panel space-y-2" role="alert" data-testid="phone-invalid">
          <p className="text-2xl font-bold">This code does not work</p>
          <p>{note || 'It may have run out of time or been used already.'} On the computer, press <strong>Connect Phone Camera</strong> to get a new code, and scan it.</p>
        </div>
      )}

      {phase === 'ended' && (
        <div className="panel space-y-2" role="status" data-testid="phone-ended">
          <p className="text-2xl font-bold">Camera is off</p>
          <p>{note || 'You are disconnected.'}</p>
          <p className="text-soft">To connect again, scan a new code on the computer.</p>
        </div>
      )}

      {(phase === 'ready' || phase === 'starting' || live) && (
        <>
          <div className={live ? 'relative overflow-hidden rounded-2xl bg-black' : 'hidden'}>
            <video ref={video} muted playsInline autoPlay className="block max-h-[60dvh] w-full object-contain" aria-label="What your phone camera sees" data-testid="phone-preview" />
            <p className={`absolute left-2 top-2 rounded-full px-3 py-1 text-sm font-bold text-white ${linked ? 'bg-leaf' : 'bg-danger'}`} role="status" data-testid="phone-status">{linked ? 'Connected' : 'Connecting…'}</p>
          </div>
          {phase !== 'live' && (
            <>
              <p className="text-lg">Point the camera at your notebook, then tap the button.</p>
              <button type="button" className="btn btn-sun w-full !py-6 !text-2xl" disabled={phase === 'starting'} onClick={() => void startCamera()}>{phase === 'starting' ? 'Starting…' : 'Start Camera'}</button>
            </>
          )}
          {live && (
            <>
              {note && <p role="status" className="rounded-xl bg-marigold-soft p-3">{note}</p>}
              <p className="text-lg">{linked ? 'Your camera is showing on the computer.' : 'Waiting for the computer…'}</p>
              {canFlip && <button type="button" className="btn btn-quiet w-full" onClick={() => void flip()}>Switch camera</button>}
              <button type="button" className="btn btn-danger w-full" onClick={() => finish('You turned the camera off.', true)}>Disconnect</button>
            </>
          )}
        </>
      )}
      {problem && <p role="alert" className="rounded-xl bg-red-50 p-3 text-danger" data-testid="phone-problem">{problem}</p>}
    </main>
  );
}
