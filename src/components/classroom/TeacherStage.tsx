'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { SHOULDER } from '@/components/characters/figures';
import { boxOf, obstacleBoxes, stepTargets } from '@/components/characters/boardGeometry';
import { advance, centre, choosePlacement, pointAngle, spokenNumber, targetForNumber, union, type Box, type Placement } from '@/lib/characters/placement';
import { onSpeechWord } from '@/lib/speech/pulse';
import { asTeacher } from '@/lib/ui-text';
import { CHARACTERS, type CharacterId, type CharacterState } from '@/lib/characters/registry';

export type TeacherMood = 'speaking' | 'explaining' | 'listening' | 'thinking' | 'waiting' | 'paused';

interface Props {
  id: CharacterId;
  mood: TeacherMood;
  /** After a right answer: a happy face while no voice plays. */
  celebrate?: boolean;
  /** What the teacher is doing, in the learner's language ("Listening…"). */
  words: Record<TeacherMood, string>;
  /** The scrolling board, where the things being taught are drawn. */
  board: RefObject<HTMLDivElement | null>;
  /** Changes whenever the board shows a new step or the lesson's phase changes: aim again. */
  step: string;
  /** Changes only when the lesson moves to another step: the count starts again. */
  stepKey: string;
  /** What the teacher is saying in this step. The numbers it counts are matched to the drawn things. */
  say: string;
}

const STATE: Record<TeacherMood, CharacterState> = { speaking: 'speaking', explaining: 'explaining', listening: 'listening', thinking: 'thinking', waiting: 'idle', paused: 'paused' };

const WIDE = '(min-width: 768px)';
const subscribeWide = (notify: () => void) => { const q = window.matchMedia(WIDE); q.addEventListener('change', notify); return () => q.removeEventListener('change', notify); };

interface Look {
  place: Placement | null;
  angle: number | null;
  anchor: string | null;
  n: number | null;
  ring: Box | null;
}
const NONE: Look = { place: null, angle: null, anchor: null, n: null, ring: null };

const same = (a: Look, b: Look) => a.angle === b.angle && a.anchor === b.anchor && a.n === b.n
  && a.place?.left === b.place?.left && a.place?.top === b.place?.top && a.place?.h === b.place?.h && a.place?.facing === b.place?.facing
  && a.ring?.left === b.ring?.left && a.ring?.top === b.ring?.top && a.ring?.right === b.ring?.right;

/** The figure's height on a board of this height: a helper, never the star. */
const figureHeight = (boardHeight: number) => Math.max(104, Math.min(168, Math.round(boardHeight * 0.3)));

/**
 * The selected cartoon teacher, teaching with the board. On a wide screen it walks to the
 * thing being taught and stands beside it, never on it; on a phone it stays in a small strip and
 * points. It aims only at things the lesson itself has drawn (their data-anchor marks), and when
 * the voice counts it points at the thing each spoken number belongs to, never ahead of the voice.
 * It only ever reads the board: it cannot change a number, a count or a colour.
 */
export function TeacherStage({ id, mood, celebrate = false, words, board, step, stepKey, say }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const overlay = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => false);
  const [look, setLook] = useState<Look>(NONE);
  const [motion, setMotion] = useState<'still' | 'walking' | 'hopping'>('still');
  const [hop, setHop] = useState(0);
  // Which target the voice has reached, and which of several groups is being pointed at: both belong to one step.
  const [counted, setCounted] = useState({ key: '', i: -1 });
  const [turn, setTurn] = useState({ key: '', i: 0 });
  const index = counted.key === stepKey ? counted.i : -1;
  const round = turn.key === stepKey ? turn.i : 0;

  const info = useRef({ count: 0, counting: false, numbers: [] as number[] });
  const last = useRef<{ left: number; top: number; anchor: string | null }>({ left: 0, top: 0, anchor: null });
  const moving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const state: CharacterState = celebrate && mood !== 'speaking' ? 'happy' : STATE[mood];
  const engaged = mood === 'speaking' || mood === 'explaining';

  useEffect(() => () => clearTimeout(moving.current), []);

  useEffect(() => {
    let frame = 0;
    const moveFor = (ms: number, kind: 'walking' | 'hopping') => {
      clearTimeout(moving.current);
      setMotion(kind);
      moving.current = setTimeout(() => setMotion('still'), ms);
    };
    const aim = () => {
      const view = board.current;
      const actor = root.current;
      const shell = actor?.parentElement;
      const section = view?.querySelector<HTMLElement>('[data-section][data-active]');
      if (!view || !actor || !shell || !section) { info.current = { count: 0, counting: false, numbers: [] }; return setLook((l) => (same(l, NONE) ? l : NONE)); }

      const found = stepTargets(section, say);
      info.current = { count: found.list.length, counting: found.counting, numbers: found.numbers };
      const viewBox = view.getBoundingClientRect();
      const visible = found.list.filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > viewBox.top && r.top < viewBox.bottom; });

      // The thing being pointed at now: the one the voice has counted to, the next of several groups, or the whole.
      const several = visible.length > 1 && visible.length <= 12;
      const focus: Element | null = found.counting
        ? (index >= 0 ? visible[Math.min(index, visible.length - 1)] ?? null : null)
        : several ? visible[round % visible.length] ?? null : null;
      const named = focus ?? (visible.length === 1 ? visible[0]! : null);
      const anchor = named?.getAttribute('data-anchor') ?? named?.closest('[data-element]')?.getAttribute('data-element') ?? visible[0]?.closest('[data-element]')?.getAttribute('data-element') ?? null;
      const n = focus?.getAttribute('data-n') ? Number(focus.getAttribute('data-n')) : null;

      const origin = shell.getBoundingClientRect();
      const wholeBox = (list: Element[]) => union(list.map((el) => boxOf(el, origin)));
      const pointBox = focus ? boxOf(focus, origin) : wholeBox(visible);

      if (!overlay) {
        // A small strip under the board: only the arm moves.
        const art = figure.current?.querySelector('svg')?.getBoundingClientRect();
        if (!art || !pointBox) return setLook((l) => { const next = { ...NONE }; return same(l, next) ? l : next; });
        const [sx, sy] = SHOULDER[id];
        const from = { x: art.left - origin.left + (sx / 200) * art.width, y: art.top - origin.top + (sy / 300) * art.height };
        const next: Look = { place: null, angle: pointAngle(from, centre(pointBox), 'right'), anchor, n, ring: null };
        return setLook((l) => (same(l, next) ? l : next));
      }

      const bounds: Box = { left: 0, top: 0, right: origin.width, bottom: origin.height };
      const pill = shell.parentElement?.querySelector('[role="group"][aria-label="Board zoom"]');
      // A number line is walked along tick by tick; a group of things is stood beside as a whole.
      const follow = found.counting && focus?.getAttribute('data-anchor-kind') === 'tick';
      // Walking a line, the other ticks are things to keep clear of; beside a group, the whole group is.
      const obstacles = obstacleBoxes(view, follow && focus ? [focus] : visible, origin, bounds, pill ? [pill] : []);
      const bodyTarget = follow || !found.counting ? pointBox : wholeBox(visible);
      // Older students get a smaller helper, so the lesson itself holds the screen.
      const h = shell.closest('[data-level="upper"]') ? Math.max(84, Math.min(112, Math.round(origin.height * 0.2))) : figureHeight(origin.height);
      const place = choosePlacement({ target: bodyTarget, obstacles, bounds, h, shoulder: SHOULDER[id][1] / 300 });
      const [sx, sy] = SHOULDER[id];
      const from = { x: place.left + (place.facing === 'right' ? sx / 200 : 1 - sx / 200) * place.w, y: place.top + (sy / 300) * place.h };
      const ring = found.counting && focus ? (() => { const b = boxOf(focus, origin); const c = centre(b); const r = Math.max(b.right - b.left, b.bottom - b.top) / 2 + 6; return { left: c.x - r, top: c.y - r, right: c.x + r, bottom: c.y + r }; })() : null;
      const next: Look = { place, angle: pointBox ? pointAngle(from, centre(pointBox), place.facing) : null, anchor, n, ring };

      const moved = Math.hypot(place.left - last.current.left, place.top - last.current.top);
      if (anchor !== last.current.anchor && anchor && (found.counting || several)) { setHop((v) => v + 1); moveFor(450, 'hopping'); }
      else if (moved > 24) moveFor(760, 'walking');
      last.current = { left: place.left, top: place.top, anchor };
      setLook((l) => (same(l, next) ? l : next));
    };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(aim); };
    // The board draws in the same frame as the step changes; aim once it has painted.
    const settle = setTimeout(soon, 120);
    // Things that fall or fly into place are measured again once they have landed.
    const landed = setTimeout(soon, 2400);
    soon();
    const box = board.current;
    box?.addEventListener('scroll', soon, { passive: true });
    window.addEventListener('resize', soon);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); clearTimeout(landed); box?.removeEventListener('scroll', soon); window.removeEventListener('resize', soon); };
  }, [board, id, step, say, index, round, overlay]);

  // While the voice counts, the teacher follows it: each spoken number moves to its own target, forward only.
  useEffect(() => {
    if (mood !== 'speaking') return;
    let anyWord = false;
    const stop = onSpeechWord((word) => {
      anyWord = true;
      const k = targetForNumber(info.current.numbers, spokenNumber(word));
      if (info.current.counting && k !== null) setCounted((c) => ({ key: stepKey, i: advance(c.key === stepKey ? c.i : -1, k) }));
    });
    // A voice that reports no words still counts, by an estimate of its pace: never before the voice could have said the number.
    const lead = say.search(/\b(one|1)\b/i);
    let tick: ReturnType<typeof setInterval> | undefined;
    const estimate = setTimeout(() => {
      if (anyWord || !info.current.counting) return;
      tick = setInterval(() => setCounted((c) => {
        const now = c.key === stepKey ? c.i : -1;
        return { key: stepKey, i: Math.min(info.current.count - 1, now + 1) };
      }), 900);
    }, Math.max(700, (Math.max(0, lead) / 15) * 1000));
    // Several things drawn at once (two groups to add): point at each in turn.
    const cycle = setInterval(() => { if (info.current.count > 1 && !info.current.counting) setTurn((t) => ({ key: stepKey, i: (t.key === stepKey ? t.i : 0) + 1 })); }, 1_400);
    return () => { stop(); clearTimeout(estimate); clearInterval(tick); clearInterval(cycle); };
  }, [mood, stepKey, say]);

  const name = CHARACTERS[id].name;
  const place = overlay ? look.place : null;
  return (
    <div
      ref={root}
      className="board-stage"
      data-layout={overlay ? 'overlay' : 'strip'}
      data-testid="teacher"
      data-teacher={mood}
      data-character={id}
      data-motion={motion === 'still' ? undefined : motion}
      data-side={place?.side}
      data-target={look.anchor ?? undefined}
      data-target-n={look.n ?? undefined}
      data-index={index >= 0 ? index : undefined}
    >
      <div
        className="board-stage-body"
        style={place ? { transform: `translate3d(${place.left}px, ${place.top}px, 0)`, width: place.w, height: place.h } : undefined}
      >
        <div ref={figure} className="board-stage-figure" data-facing={place?.facing} data-hop={hop % 2 ? 'a' : 'b'}>
          <CharacterFigure id={id} state={state} point={engaged ? look.angle : null} motion={motion} className="h-full w-auto" />
        </div>
      </div>
      {overlay && look.ring && engaged && (
        <div className="board-ring" data-testid="teacher-ring" data-n={look.n ?? undefined} aria-hidden="true"
          style={{ left: look.ring.left, top: look.ring.top, width: look.ring.right - look.ring.left, height: look.ring.bottom - look.ring.top }} />
      )}
      <p className="board-stage-label" role="status">{asTeacher(words[mood], name)}</p>
    </div>
  );
}
