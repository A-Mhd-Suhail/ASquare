'use client';

import { memo, useEffect, useRef, type CSSProperties } from 'react';
import { CHARACTERS, type CharacterId, type CharacterState } from '@/lib/characters/registry';
import { onSpeechWord } from '@/lib/speech/pulse';
import { FIGURES } from './figures';

interface Props {
  id: CharacterId;
  state?: CharacterState;
  /**
   * Which way the right arm points, as the screen angle in degrees from the shoulder to the
   * thing being taught (0 = straight right, -90 = straight up). Null when there is nothing to point at.
   */
  point?: number | null;
  className?: string;
  /**
   * The voice is playing right now. Moves the mouth in any pose (a cheering teacher can also
   * talk); "speaking" as a state does the same. Set it only from the narrator's real sound events.
   */
  talking?: boolean;
  /** Walking to a new place, or hopping at a new target. The figure's own pose is unchanged; only its feet and body move. */
  motion?: 'still' | 'walking' | 'hopping';
  /** Read out by screen readers; the figure is decoration when absent. */
  label?: string;
}

/** Keeps a pointing arm out to the side and above, never across the teacher's own face. */
export const armAngle = (screen: number) => Math.max(-172, Math.min(-28, screen - 90));

/**
 * One cartoon teacher, drawn and moved entirely by inline SVG and CSS: there is nothing to
 * download, so the teacher can never fail to load. The mouth moves only in the "speaking"
 * state, which the classroom sets from the voice's real start and end events, and each word
 * the voice reports restarts the mouth cycle so it opens on the word.
 */
export const CharacterFigure = memo(function CharacterFigure({ id, state = 'idle', point = null, className = '', label, talking = false, motion = 'still' }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const Figure = FIGURES[id];

  const speaking = talking || state === 'speaking';
  useEffect(() => {
    if (!speaking) return;
    let beat = false;
    return onSpeechWord(() => {
      beat = !beat;
      ref.current?.setAttribute('data-beat', beat ? 'a' : 'b');
    });
  }, [speaking]);

  const pointing = point !== null && (state === 'speaking' || state === 'explaining' || state === 'supportive');
  const style = { '--arm-point': `${armAngle(point ?? -60)}deg` } as CSSProperties;
  return (
    <svg
      ref={ref}
      viewBox="0 0 200 300"
      className={`ch ${className}`}
      data-character={id}
      data-state={state}
      data-pointing={pointing || undefined}
      data-talking={speaking || undefined}
      data-motion={motion === 'still' ? undefined : motion}
      data-testid="character"
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <ellipse cx="100" cy="290" rx="54" ry="6" fill="#000" opacity="0.18" />
      <g className="ch-root">
        <Figure />
      </g>
    </svg>
  );
});

export const characterLabel = (id: CharacterId) => `${CHARACTERS[id].name}, ${CHARACTERS[id].role.toLowerCase()}`;
