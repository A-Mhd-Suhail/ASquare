'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, listen, send } from './client';
import { ICE_SERVERS, type PollReply } from './protocol';

export type PhoneStatus = 'idle' | 'starting' | 'waiting' | 'paired' | 'ready' | 'expired' | 'ended' | 'error';

const KEEP = 'avt:phone-camera';
/** Reconnect tries in a row before saying the networks cannot reach each other. */
const GIVE_UP = 3;

interface Pairing { id: string; secret: string }

/**
 * The computer's side of the phone camera. The phone sends its picture straight to this page
 * (WebRTC); the server only passes the connection messages. Nothing is recorded or stored.
 */
export function usePhoneCamera() {
  const [status, setStatus] = useState<PhoneStatus>('idle');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [link, setLink] = useState('');
  const [expiresAt, setExpiresAt] = useState(0);
  const [reachable, setReachable] = useState(true);
  const [problem, setProblem] = useState('');
  const live = useRef<{ pairing: Pairing; pc: RTCPeerConnection | null; stop: () => void; pending: RTCIceCandidateInit[]; tries: number; timer: ReturnType<typeof setTimeout> | null } | null>(null);
  /** Counts sessions, so late answers from an old one are ignored. */
  const turn = useRef(0);

  const forget = () => { try { sessionStorage.removeItem(KEEP); } catch { /* storage may be blocked */ } };

  const teardown = useCallback((next: PhoneStatus, message = '', tellPhone = false) => {
    turn.current++;
    const current = live.current;
    live.current = null;
    if (current) {
      current.stop();
      if (current.timer) clearTimeout(current.timer);
      current.pc?.close();
      if (tellPhone) void api({ op: 'close', id: current.pairing.id, secret: current.pairing.secret }).catch(() => undefined);
    }
    forget();
    setStream(null);
    setLink('');
    setStatus(next);
    setProblem(message);
  }, []);

  const begin = useCallback((pairing: Pairing, mine: number) => {
    const state = { pairing, pc: null as RTCPeerConnection | null, stop: (() => undefined) as () => void, pending: [] as RTCIceCandidateInit[], tries: 0, timer: null as ReturnType<typeof setTimeout> | null };
    live.current = state;
    const stillMine = () => turn.current === mine && live.current === state;
    const ask = () => send(pairing.id, pairing.secret, 'need-offer').catch(() => undefined);

    const connect = async (offer: string) => {
      state.pc?.close();
      state.pending = [];
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      state.pc = pc;
      pc.ontrack = (event) => { if (stillMine() && state.pc === pc) setStream(event.streams[0] ?? new MediaStream([event.track])); };
      pc.onicecandidate = (event) => { if (event.candidate && stillMine()) void send(pairing.id, pairing.secret, 'ice', JSON.stringify(event.candidate)).catch(() => undefined); };
      pc.onconnectionstatechange = () => {
        if (!stillMine() || state.pc !== pc) return;
        if (pc.connectionState === 'connected') { state.tries = 0; setProblem(''); setStatus('ready'); }
        if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          if (state.timer) clearTimeout(state.timer);
          // A short drop often mends itself; a lasting one asks the phone to start again.
          state.timer = setTimeout(() => {
            if (!stillMine() || state.pc !== pc || pc.connectionState === 'connected') return;
            if (++state.tries > GIVE_UP) return teardown('error', 'The phone and this computer could not connect directly. Some school or office networks block this. Try another network, or use the upload button instead.', true);
            setStream(null); setStatus('paired'); setProblem('Connection lost. Trying again…');
            void ask();
          }, pc.connectionState === 'failed' ? 500 : 4000);
        }
      };
      await pc.setRemoteDescription(JSON.parse(offer) as RTCSessionDescriptionInit);
      for (const candidate of state.pending.splice(0)) await pc.addIceCandidate(candidate).catch(() => undefined);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (stillMine() && state.pc === pc) await send(pairing.id, pairing.secret, 'answer', JSON.stringify(pc.localDescription));
    };

    const onReply = async (reply: PollReply) => {
      if (!stillMine()) return;
      if (reply.state === 'paired') setStatus((s) => (s === 'waiting' ? 'paired' : s));
      for (const signal of reply.signals) {
        if (signal.type === 'offer') await connect(signal.data).catch((error) => console.error('phone camera:', error));
        else if (signal.type === 'ice') {
          const candidate = JSON.parse(signal.data) as RTCIceCandidateInit;
          if (state.pc?.remoteDescription) await state.pc.addIceCandidate(candidate).catch(() => undefined);
          else state.pending.push(candidate);
        } else if (signal.type === 'bye') return teardown('ended', 'The phone disconnected.');
      }
    };

    state.stop = listen(pairing.id, pairing.secret, onReply, (why) => {
      if (!stillMine()) return;
      teardown(why === 'offline' ? 'error' : state.pc ? 'ended' : 'expired', why === 'offline' ? 'The internet connection was lost.' : state.pc ? 'The phone camera was disconnected.' : 'This code ran out of time. Make a new one.');
    }, () => (state.pc ? 2000 : 800));
    return state;
  }, [teardown]);

  /** Makes a fresh QR code. Any earlier session is ended first. */
  const start = useCallback(async () => {
    teardown('starting');
    const mine = turn.current;
    try {
      const made = await api<{ id: string; hostSecret: string; pairToken: string; expiresAt: number; baseUrl: string; reachable: boolean }>({ op: 'create' });
      if (turn.current !== mine) return void api({ op: 'close', id: made.id, secret: made.hostSecret }).catch(() => undefined);
      // The token sits after the "#" so it is never sent to a server or written in a log.
      setLink(`${made.baseUrl}/phone-camera#s=${made.id}&t=${made.pairToken}`);
      setExpiresAt(made.expiresAt);
      setReachable(made.reachable);
      setStatus('waiting');
      setProblem('');
      try { sessionStorage.setItem(KEEP, JSON.stringify({ id: made.id, secret: made.hostSecret })); } catch { /* storage may be blocked */ }
      begin({ id: made.id, secret: made.hostSecret }, mine);
    } catch (error) {
      if (turn.current === mine) teardown('error', error instanceof Error ? error.message : 'Could not start.');
    }
  }, [begin, teardown]);

  const disconnect = useCallback(() => teardown('idle', '', true), [teardown]);

  // After a refresh, a phone that is still connected is asked to send its picture again.
  useEffect(() => {
    let saved: Pairing | null = null;
    try { saved = JSON.parse(sessionStorage.getItem(KEEP) ?? 'null') as Pairing | null; } catch { /* nothing kept */ }
    if (!saved?.id || !saved.secret) return;
    const mine = turn.current;
    const pairing = saved;
    void api<PollReply>({ op: 'poll', id: pairing.id, secret: pairing.secret, after: 0 }).then((reply) => {
      if (turn.current !== mine) return;
      if (reply.state !== 'paired') return forget();
      setStatus('paired');
      begin(pairing, mine);
      void send(pairing.id, pairing.secret, 'need-offer').catch(() => undefined);
    }).catch(forget);
  }, [begin]);

  // Leaving this page ends the session, so the phone stops sending. A refresh keeps it: the phone gives up only
  // if this page stays silent for 45 seconds.
  useEffect(() => () => {
    turn.current++;
    const current = live.current;
    live.current = null;
    if (!current) return;
    current.stop();
    current.pc?.close();
    void api({ op: 'close', id: current.pairing.id, secret: current.pairing.secret }).catch(() => undefined);
  }, []);

  return { status, stream, link, expiresAt, reachable, problem, start, disconnect };
}

export type PhoneCamera = ReturnType<typeof usePhoneCamera>;
