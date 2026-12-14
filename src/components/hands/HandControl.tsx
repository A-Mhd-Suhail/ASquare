'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useLearner } from '@/lib/client/learner';
import { handState, onHands, startHands, stopHands } from '@/lib/hands/camera';
import { PointerMachine } from '@/lib/hands/gestures';
import { HandPicture } from './Skeleton';

/** Which student turned it on, kept for the tab so a page reload does not switch it off. */
const REMEMBER = 'avt:v1:hands';
const remember = (student: string | null) => { try { if (student) sessionStorage.setItem(REMEMBER, student); else sessionStorage.removeItem(REMEMBER); } catch { /* private mode */ } };
const remembered = () => { try { return sessionStorage.getItem(REMEMBER); } catch { return null; } };
/** The student who is logged in and whose parent allowed the camera, or null. */
function useAllowed() {
  const { profile, signedIn } = useLearner();
  return profile && signedIn === profile.id && profile.camera ? profile.id : null;
}
export const useHands = () => useSyncExternalStore(handState.subscribe, handState.get, handState.server);

const HandIcon = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v7M14 10V5.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-3 0-4-1.5-7-6a1.5 1.5 0 0 1 2.5-1.5L8 15" /></svg>;

/** The button that turns hand control on. Shown only when the camera is allowed for this student. */
export function HandToggle({ className = 'btn btn-tool !px-3' }: { className?: string }) {
  const allowed = useAllowed();
  const { status } = useHands();
  const [asking, setAsking] = useState(false);
  if (!allowed) return null;
  const on = status === 'on' || status === 'starting';
  return (
    <>
      <button type="button" className={className} data-testid="hand-toggle" aria-pressed={on} aria-label={on ? 'Turn hand control off' : 'Control with my hand'} title="Control with my hand"
        onClick={() => { if (on) { remember(null); stopHands(); } else setAsking(true); }}><HandIcon /></button>
      {/* Put on the page itself: inside the header bar it would be boxed into the bar. */}
      {asking && createPortal(
        <div className="hand-ask" role="dialog" aria-modal="true" aria-labelledby="hand-ask-title" data-testid="hand-ask" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setAsking(false); } }}>
          <div className="panel max-w-md space-y-3 !p-5 text-left">
            <h2 id="hand-ask-title" className="font-display text-2xl font-bold">Use your hand?</h2>
            <p>The camera will watch your hand. The picture stays on this device. It is not saved or sent anywhere.</p>
            <ul className="list-disc space-y-1 pl-5">
              <li><strong>Point</strong> with one finger to move.</li>
              <li><strong>Pinch</strong> (thumb and finger together) to click.</li>
              <li><strong>Pinch and pull</strong> up or down to scroll.</li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" autoFocus className="btn btn-sun" data-testid="hand-start" onClick={() => { setAsking(false); remember(allowed); void startHands(); }}>Turn on the camera</button>
              <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>Not now</button>
            </div>
          </div>
        </div>, document.body)}
    </>
  );
}

const CLICKABLE = 'button, a[href], summary, label, input, select, textarea, [role="button"], [role="radio"], [role="tab"], [role="checkbox"]';
/** Areas that read the hand themselves (the 3D picture and the air-writing board). */
const OWN = '[data-hand-own]';
/** A writing board: a pinch over it is a pen touching paper. */
const DRAW = '[data-hand-draw]';

function stroke(target: Element, type: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerType: 'pen', pointerId: 1000, isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1 }));
}

function scrollable(from: Element | null): Element {
  for (let at = from; at && at !== document.body; at = at.parentElement) {
    const style = getComputedStyle(at);
    if (/(auto|scroll)/.test(style.overflowY + style.overflowX) && (at.scrollHeight > at.clientHeight + 4 || at.scrollWidth > at.clientWidth + 4)) return at;
  }
  return document.scrollingElement ?? document.documentElement;
}

function press(target: Element, x: number, y: number) {
  const at = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, view: window };
  target.dispatchEvent(new PointerEvent('pointerdown', { ...at, pointerType: 'mouse', isPrimary: true, buttons: 1 }));
  target.dispatchEvent(new MouseEvent('mousedown', { ...at, buttons: 1 }));
  if (target instanceof HTMLElement) target.focus({ preventScroll: true });
  target.dispatchEvent(new PointerEvent('pointerup', { ...at, pointerType: 'mouse', isPrimary: true }));
  target.dispatchEvent(new MouseEvent('mouseup', at));
  target.dispatchEvent(new MouseEvent('click', at));
}

/** A drop-down list cannot be opened by a page, so the hand gets its own list of big buttons. */
function Picker({ select, onDone }: { select: HTMLSelectElement; onDone(): void }) {
  const choose = (value: string) => {
    // React only notices a change made through the element's own setter.
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, value);
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    onDone();
  };
  return (
    <div className="hand-ask" role="dialog" aria-modal="true" aria-label="Choose one" data-testid="hand-picker">
      <div className="panel flex max-h-[80dvh] w-[min(24rem,92vw)] flex-col gap-2 overflow-auto !p-4">
        {[...select.options].filter((o) => !o.disabled).map((o) => <button key={o.value} type="button" className={`btn ${o.value === select.value ? 'btn-primary' : 'btn-quiet'}`} onClick={() => choose(o.value)}>{o.label}</button>)}
        <button type="button" className="link" onClick={onDone}>Close</button>
      </div>
    </div>
  );
}

/** The hand's pointer and its small control bar, over every page while hand control is on. */
export function HandControl() {
  const allowed = useAllowed();
  const { ready } = useLearner();
  const router = useRouter();
  const { status, problem } = useHands();
  const layer = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [picker, setPicker] = useState<HTMLSelectElement | null>(null);

  // Logging out, a parent turning the camera off, or leaving the app stops the camera at once.
  // It comes back only for the student who turned it on.
  useEffect(() => {
    if (!ready) return;
    const follow = () => {
      if (!allowed || document.visibilityState === 'hidden') { if (handState.get().status !== 'off') stopHands(); }
      else if (remembered() === allowed && handState.get().status === 'off') void startHands();
    };
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => document.removeEventListener('visibilitychange', follow);
  }, [allowed, ready]);

  // The pointer stays above open windows: the top layer is re-entered each time it is shown.
  const raise = useCallback(() => {
    const el = layer.current;
    if (!el?.showPopover) return;
    try { el.hidePopover(); el.showPopover(); } catch { /* not connected yet */ }
  }, []);

  const on = status === 'on';
  // Shown in every state, so "starting" and what went wrong are seen too.
  useEffect(() => { if (status !== 'off') raise(); }, [status, raise]);
  useEffect(() => {
    if (!on) return;
    raise();
    const machine = new PointerMachine();
    let over: Element | null = null;
    let dragging: Element | null = null;
    let pen: Element | null = null;
    let penAt = { x: 0, y: 0 };
    let wasPinching = false;
    let was = false;
    const hover = (next: Element | null) => {
      if (next === over) return;
      over?.removeAttribute('data-hand-over');
      next?.setAttribute('data-hand-over', '');
      over = next;
    };
    const stop = onHands((hands, at) => {
      const state = machine.update(hands[0] ?? null, at);
      if (state.visible !== was) { was = state.visible; setSeen(was); }
      const x = state.x * (window.innerWidth - 1), y = state.y * (window.innerHeight - 1);
      const dot = cursor.current;
      if (dot) {
        dot.hidden = !state.visible;
        dot.style.transform = `translate(${x}px, ${y}px)`;
        dot.toggleAttribute('data-pinch', state.pinching);
      }
      if (!state.visible) { hover(null); return; }
      const under = document.elementFromPoint(x, y);
      // Writing: the pen goes down where the pinch starts, and stays on that board until the fingers open.
      const began = state.pinching && !wasPinching;
      wasPinching = state.pinching;
      if (pen && (!state.pinching || !state.visible || !pen.isConnected)) { stroke(pen, 'pointerup', penAt.x, penAt.y); pen = null; }
      if (began) {
        const board = under?.closest(DRAW);
        if (board) { pen = board; penAt = { x, y }; stroke(board, 'pointerdown', x, y); }
      } else if (pen) {
        penAt = { x: state.pen.x * (window.innerWidth - 1), y: state.pen.y * (window.innerHeight - 1) };
        stroke(pen, 'pointermove', penAt.x, penAt.y);
        if (dot) dot.style.transform = `translate(${penAt.x}px, ${penAt.y}px)`;
      }
      const own = under?.closest(`${OWN}, ${DRAW}`);
      hover(own || pen ? null : under?.closest(CLICKABLE) ?? null);
      if (!state.pinching) dragging = null;
      for (const event of state.events) {
        const px = event.x * (window.innerWidth - 1), py = event.y * (window.innerHeight - 1);
        const there = document.elementFromPoint(px, py);
        if (!there || there.closest(`${OWN}, ${DRAW}`)) continue;
        if (event.type === 'scroll') {
          dragging ??= scrollable(there);
          dragging.scrollBy({ left: -event.dx * window.innerWidth * 1.5, top: -event.dy * window.innerHeight * 1.5, behavior: 'instant' });
          continue;
        }
        const target = there.closest(CLICKABLE) ?? there;
        if (target instanceof HTMLSelectElement) { if (!target.disabled) setPicker(target); }
        else press(target, px, py);
        // A window that has just opened is put under the pointer again.
        setTimeout(raise, 50);
      }
    });
    return () => { stop(); hover(null); setSeen(false); };
  }, [on, raise]);

  if (status === 'off') return null;
  return (
    <div ref={layer} popover="manual" className="hand-layer" data-testid="hand-layer" data-status={status}>
      <div ref={cursor} className="hand-cursor" data-testid="hand-cursor" hidden />
      {picker && <Picker select={picker} onDone={() => setPicker(null)} />}
      <div className="hand-bar" role="group" aria-label="Hand control">
        {on && <HandPicture />}
        <p role={status === 'error' ? 'alert' : 'status'} className="text-sm font-bold">{status === 'starting' ? 'Starting the camera…' : status === 'error' ? problem : seen ? 'Pinch to click' : 'Show me your hand'}</p>
        <div className="flex gap-2">
          {on && <button type="button" className="btn btn-quiet" data-testid="hand-back" onClick={() => router.back()}>Back</button>}
          <button type="button" className="btn btn-quiet" data-testid="hand-stop" onClick={() => { remember(null); stopHands(); }}>{status === 'error' ? 'Close' : 'Stop'}</button>
        </div>
      </div>
    </div>
  );
}
