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
    ease: 'power1.inOut',
    onUpdate: show,
    // A finished stroke must not stay dashed.
    onComplete: () => { element.style.strokeDasharray = 'none'; element.style.strokeDashoffset = '0'; element.style.opacity = ''; },
  }, tip ? undefined : '-=0.1');
}

/**
 * Animates in the order things appear in the drawing. Neighbouring objects drop
 * into place one by one so they can be counted. Every tween ends at the value
 * the picture was designed with, so faint fills stay faint.
 */
function animateNodes(nodes: Element[]): gsap.core.Timeline {
  const timeline = gsap.timeline();
  let pops: Element[] = [];
  const flush = () => {
    if (!pops.length) return;
    timeline.from(pops, { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.35, ease: 'back.out(2)', stagger: Math.min(0.45, 3 / pops.length) });
    pops = [];
  };
  for (const node of nodes) {
    const kind = (node as HTMLElement).dataset.anim;
    if (kind === 'pop') { pops.push(node); continue; }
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
    else if (kind === 'fade') timeline.from(node, { opacity: 0, duration: 0.3 }, '-=0.1');
    else if (kind === 'write') timeline.fromTo(node, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.8, ease: 'power1.inOut' });
  }
  flush();
  const limit = nodes.some((n) => (n as HTMLElement).dataset.anim === 'trace') ? MAX_TRACE_SECONDS : MAX_SECONDS;
  if (timeline.duration() > limit) timeline.timeScale(timeline.duration() / limit);
  return timeline;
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
      timeline.fromTo(born, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.25 });
      timeline.add(animateNodes(own));
    } else {
      timeline.add(animateNodes(own), at === null ? undefined : Math.max(timeline.duration(), at));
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
