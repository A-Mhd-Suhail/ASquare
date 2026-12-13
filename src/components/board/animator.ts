import { gsap } from 'gsap';
import type { Animator, PlaybackHandle } from '@/lib/classroom/ports';

/** Longest a single new drawing may take, so it keeps pace with the narration. */
const MAX_SECONDS = 3.8;
const MAX_TRACE_SECONDS = 6;
/** Longest a whole step may take, teaching animations included. */
const MAX_STEP_SECONDS = 8;

/** Draws one path as if with chalk, with a chalk tip moving along it. */
function draw(timeline: gsap.core.Timeline, element: SVGGeometryElement) {
  let length = 0;
  try { length = element.getTotalLength(); } catch { /* not measurable */ }
  if (!length) return timeline.from(element, { opacity: 0, duration: 0.3 });
  const tip = element.dataset.anim === 'trace' ? element.ownerSVGElement?.querySelector<SVGCircleElement>('[data-tip]') : null;
  const state = { t: 0 };
  const show = () => {
    // Hidden until its turn: a fully dashed line with round ends would leave a dot.
    element.style.opacity = state.t > 0 ? '' : '0';
    element.style.strokeDashoffset = String((length + 1) * (1 - state.t));
    if (!tip) return;
    const point = element.getPointAtLength(length * state.t);
    tip.setAttribute('cx', String(point.x));
    tip.setAttribute('cy', String(point.y));
    tip.style.opacity = state.t <= 0 || state.t >= 1 ? '0' : '1';
  };
  element.style.strokeDasharray = String(length + 1);
  show();
  return timeline.to(state, {
    t: 1,
    duration: Math.min(1.5, Math.max(0.35, length / (tip ? 130 : 420))),
    // A gentle start and stop, as a hand holding chalk moves.
    ease: 'sine.inOut',
    onUpdate: show,
    // The pen's dash is taken off again, so a line designed dotted stays dotted.
    onComplete: () => { element.style.strokeDasharray = ''; element.style.strokeDashoffset = '0'; element.style.opacity = ''; },
  }, tip ? undefined : '-=0.1');
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** A hand starting and stopping, between 0 and 1. */
const smooth = (value: number) => (1 - Math.cos(Math.PI * clamp(value))) / 2;

/**
 * Jumps along a number line: each arc is drawn by the marker that flies along it,
 * and its size is written as the marker lands. One clock drives all of it, so a
 * pause or a replay can never leave the marker and its arc apart.
 */
function hop(timeline: gsap.core.Timeline, group: Element) {
  const arcs = [...group.querySelectorAll<SVGPathElement>('[data-hop]')];
  const marker = group.querySelector<SVGCircleElement>('[data-marker]');
  const sizes = [...group.querySelectorAll<SVGElement>('[data-hop-size]')];
  const lengths = arcs.map((arc) => { try { return arc.getTotalLength(); } catch { return 0; } });
  if (!arcs.length || lengths.some((length) => !length)) return timeline.from(group, { opacity: 0, duration: 0.3 });
  const state = { t: 0 };
  const show = () => {
    arcs.forEach((arc, i) => {
      const part = smooth(state.t - i);
      arc.style.opacity = part > 0 ? '' : '0';
      arc.style.strokeDasharray = part >= 1 ? '' : String(lengths[i]! + 1);
      arc.style.strokeDashoffset = String((lengths[i]! + 1) * (1 - part));
    });
    sizes.forEach((size, i) => { size.style.opacity = state.t >= i + 1 ? '' : '0'; });
    if (!marker) return;
    const i = Math.min(arcs.length - 1, Math.floor(state.t));
    // Landed for good, it sits on the line at the number reached.
    const at = state.t >= arcs.length
      ? { x: Number(marker.dataset.x), y: Number(marker.dataset.y) }
      : arcs[i]!.getPointAtLength(lengths[i]! * smooth(state.t - i));
    marker.setAttribute('cx', String(at.x));
    marker.setAttribute('cy', String(at.y));
  };
  show();
  return timeline.to(state, { t: arcs.length, duration: Math.max(0.9, Math.min(5, arcs.length * 0.6)), ease: 'none', onUpdate: show, onComplete: show });
}

/** Neighbouring objects fall into place one after another, each bouncing as it lands. */
function drop(nodes: Element[]): gsap.core.Timeline {
  const timeline = gsap.timeline();
  const gap = Math.min(0.4, 2.8 / nodes.length);
  nodes.forEach((node, i) => {
    timeline.from(node, { y: -34, duration: 0.55, ease: 'bounce.out' }, i * gap);
    timeline.from(node, { opacity: 0, duration: 0.14, ease: 'none' }, i * gap);
    // It gives a little as it lands, then springs back to its drawn shape.
    timeline.fromTo(node, { scaleX: 1, scaleY: 1 }, { scaleX: 1.12, scaleY: 0.86, transformOrigin: '50% 100%', duration: 0.09, yoyo: true, repeat: 1, ease: 'sine.inOut', immediateRender: false }, i * gap + 0.2);
    // Its number is given once it has landed: the running count.
    const count = node.querySelectorAll('[data-after]');
    if (count.length) timeline.from(count, { opacity: 0, duration: 0.15 }, i * gap + 0.38);
  });
  return timeline;
}

/** Slices, bars and blocks filling from their own starting edge, one after another. */
function fill(nodes: Element[]): gsap.core.Timeline {
  const timeline = gsap.timeline();
  const gap = Math.min(0.4, 2.4 / nodes.length);
  nodes.forEach((node, i) => {
    const data = (node as HTMLElement).dataset;
    const from = data.axis === 'x' ? { scaleX: 0 } : data.axis === 'y' ? { scaleY: 0 } : { scale: 0 };
    timeline.from(node, { ...from, opacity: 0, svgOrigin: data.origin, duration: 0.45, ease: 'power2.out' }, i * gap);
  });
  return timeline;
}

/**
 * Animates in the order things appear in the drawing. Neighbouring objects drop
 * into place one by one so they can be counted. Every tween ends at the value
 * the picture was designed with, so faint fills stay faint.
 */
function animateNodes(nodes: Element[]): gsap.core.Timeline {
  const timeline = gsap.timeline();
  // Neighbours of the same motion are one run, spaced so they can be counted.
  let run: Element[] = [];
  let runKind = '';
  const flush = () => {
    if (!run.length) return;
    if (runKind === 'drop') timeline.add(drop(run));
    else if (runKind === 'fill') timeline.add(fill(run));
    else timeline.from(run, { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(1.7)', stagger: Math.min(0.45, 3 / run.length) });
    run = [];
  };
  for (const node of nodes) {
    const kind = (node as HTMLElement).dataset.anim;
    if (kind === 'pop' || kind === 'drop' || kind === 'fill') {
      if (kind !== runKind) flush();
      runKind = kind;
      run.push(node);
      continue;
    }
    flush();
    const data = (node as HTMLElement).dataset;
    if (kind === 'draw' || kind === 'trace') draw(timeline, node as SVGGeometryElement);
    // One at a time, slowly enough to count along.
    else if (kind === 'count') timeline.from(node, { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.28, ease: 'back.out(2.5)' });
    // Several travel together, each setting off a moment after the one before.
    else if (kind === 'move') timeline.from(node, { x: Number(data.dx), y: Number(data.dy), opacity: 0, duration: 0.7, ease: 'power2.out' }, timeline.duration() > 0.5 ? '-=0.5' : undefined);
    // Something already on the board travels to its new place.
    else if (kind === 'glide') timeline.from(node, { x: Number(data.dx), y: Number(data.dy), duration: 0.9, ease: 'power2.inOut' }, timeline.duration() > 0.5 ? '-=0.6' : undefined);
    else if (kind === 'grow') timeline.from(node, { scale: 0, svgOrigin: data.origin, duration: 0.8, ease: 'power2.out' }, '-=0.1');
    else if (kind === 'turn') timeline.from(node, { rotation: Number(data.turn), opacity: 0, svgOrigin: data.origin, duration: 1, ease: 'power1.inOut' }, '-=0.1');
    else if (kind === 'fade') timeline.from(node, { opacity: 0, duration: 0.35, ease: 'sine.out' }, '-=0.1');
    else if (kind === 'write') timeline.fromTo(node, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.8, ease: 'power2.inOut' });
    else if (kind === 'hops') hop(timeline, node);
    // A chalk circle drawn round something.
    else if (kind === 'ring') timeline.fromTo(node, { '--sweep': '0deg' }, { '--sweep': '360deg', duration: 0.8, ease: 'sine.inOut' });
    // Something that is leaving: seen where it was until its turn, then it flies away. Designed unseen.
    else if (kind === 'out') timeline.fromTo(node, { x: 0, y: 0, opacity: 1 }, { x: Number(data.dx), y: Number(data.dy), opacity: 0, duration: 0.7, ease: 'power2.in' });
    // A brief wash of light on the column being worked. Designed unseen.
    else if (kind === 'flash') timeline.fromTo(node, { opacity: 0 }, { opacity: 0.22, duration: 0.25, yoyo: true, repeat: 1, ease: 'sine.inOut' });
  }
  flush();
  const limit = nodes.some((n) => (n as HTMLElement).dataset.anim === 'trace') ? MAX_TRACE_SECONDS : MAX_SECONDS;
  if (timeline.duration() > limit) timeline.timeScale(timeline.duration() / limit);
  return timeline;
}

/** Puts the light on what this step is about: everything drawn earlier steps back a little. */
function spotlight(root: Element, step: number) {
  const elements = [...root.querySelectorAll('[data-element]')];
  const now = new Set(elements.filter((e) => e.matches(`[data-born="${step}"]`) || e.querySelector(`[data-born="${step}"], [data-hl="${step}"]`)));
  // A step that only speaks leaves the whole board lit.
  for (const element of elements) element.toggleAttribute('data-past', now.size > 0 && !now.has(element));
}

function buildTimeline(root: Element, step: number): gsap.core.Timeline {
  const timeline = gsap.timeline({ paused: true });
  // About how long the sentence takes to say, so parts appear as they are named.
  const spoken = Number((root as HTMLElement).dataset?.say) || 0;
  for (const born of root.querySelectorAll<HTMLElement>(`[data-born="${step}"]`)) {
    // Only what belongs to this group: anything born inside it has its own turn.
    const own = [born, ...born.querySelectorAll('[data-anim]')].filter((n) => n.matches('[data-anim]') && n.closest('[data-born]') === born);
    const at = born.dataset.at === undefined ? null : Number(born.dataset.at) * spoken;
    if (born.dataset.element !== undefined || born.dataset.card !== undefined) {
      // Comes into focus: rises, settles to size and sharpens, as a slide in a good lecture does.
      timeline.fromTo(born, { opacity: 0, y: 22, scale: 0.94, filter: 'blur(8px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.55, ease: 'expo.out', clearProps: 'filter' });
      // A warm light settles round a new picture and fades, so the eye finds it first.
      if (born.firstElementChild) timeline.fromTo(born.firstElementChild, { boxShadow: '0 0 0 2px rgba(255, 224, 122, 0.75), 0 0 46px 6px rgba(255, 224, 122, 0.4)' }, { boxShadow: '0 0 0 2px rgba(255, 224, 122, 0), 0 0 46px 6px rgba(255, 224, 122, 0)', duration: 1.3, ease: 'sine.in', clearProps: 'boxShadow', immediateRender: false }, '-=0.35');
      timeline.add(animateNodes(own), born.firstElementChild ? '<' : '-=0.2');
    } else {
      const start = at === null ? timeline.duration() : Math.max(timeline.duration(), at);
      // A new line of a working or a new row is swept with light, so the eye goes to it.
      if (born.matches('li, tr')) timeline.fromTo(born, { backgroundColor: 'rgba(255, 224, 122, 0.36)' }, { backgroundColor: 'rgba(255, 224, 122, 0)', duration: 1.1, ease: 'sine.in', clearProps: 'backgroundColor', immediateRender: false }, start);
      timeline.add(animateNodes(own), start);
    }
  }
  const highlighted = root.querySelectorAll(`[data-hl="${step}"]`);
  if (highlighted.length) {
    timeline.fromTo(highlighted, { scale: 1, transformOrigin: '50% 50%' }, { scale: 1.08, duration: 0.45, yoyo: true, repeat: 3, ease: 'sine.inOut' });
  }
  if (timeline.duration() > MAX_STEP_SECONDS) timeline.timeScale(timeline.duration() / MAX_STEP_SECONDS);
  // Hidden starting states apply at once, so nothing flashes before its turn.
  timeline.progress(0.00001).progress(0);
  return timeline;
}

interface Job {
  step: number;
  paused: boolean;
  cancelled: boolean;
  timeline: gsap.core.Timeline | null;
  resolve: () => void;
}

/**
 * Runs the GSAP timeline for each step. A paused timeline stays alive, so
 * resuming continues from the exact frame where the child interrupted.
 */
export class BoardAnimator implements Animator {
  private readonly roots = new Map<string, Element>();
  private readonly pending = new Map<string, Job>();
  private readonly seen = new Set<string>();
  /** Called after the first picture of a section is on screen. */
  onFirstVisual: (sectionId: string) => void = () => undefined;

  register(sectionId: string, root: Element | null) {
    if (root) this.roots.set(sectionId, root); else this.roots.delete(sectionId);
  }

  /** Called by the board right after it renders, before the browser paints. */
  commit(sectionId: string, cursor: number) {
    const job = this.pending.get(sectionId);
    if (job && job.step === cursor) this.build(sectionId, job);
  }

  private build(sectionId: string, job: Job) {
    const root = this.roots.get(sectionId);
    if (!root || job.cancelled || job.timeline) return;
    this.pending.delete(sectionId);
    spotlight(root, job.step);
    const timeline = buildTimeline(root, job.step);
    job.timeline = timeline;
    if (!this.seen.has(sectionId) && root.querySelector('[data-element]')) {
      this.seen.add(sectionId);
      requestAnimationFrame(() => this.onFirstVisual(sectionId));
    }
    timeline.eventCallback('onComplete', job.resolve);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      timeline.progress(1);
      job.resolve();
    } else if (timeline.duration() === 0) {
      job.resolve();
    } else if (!job.paused) {
      timeline.play();
    }
  }

  forget() { this.seen.clear(); }

  play(sectionId: string, stepIndex: number): PlaybackHandle {
    let resolve!: () => void;
    const done = new Promise<void>((r) => { resolve = r; });
    const job: Job = { step: stepIndex, paused: false, cancelled: false, timeline: null, resolve };
    this.pending.set(sectionId, job);
    // Fallback for a replayed step, where the board may not need to render again.
    let frames = 0;
    const retry = () => {
      if (job.timeline || job.cancelled) return;
      if (++frames >= 3) this.build(sectionId, job);
      if (!job.timeline) requestAnimationFrame(retry);
    };
    requestAnimationFrame(retry);
    return {
      done,
      pause: () => { job.paused = true; job.timeline?.pause(); },
      resume: () => { job.paused = false; if (job.timeline && job.timeline.progress() < 1) job.timeline.play(); },
      cancel: () => {
        job.cancelled = true;
        if (this.pending.get(sectionId) === job) this.pending.delete(sectionId);
        // Leave the board complete rather than half drawn.
        job.timeline?.progress(1).kill();
      },
      progress: () => job.timeline?.progress() ?? 0,
    };
  }
}
