/**
 * Word beats from the voice that is actually playing, for the cartoon teacher's mouth.
 * Only the device voice reports words; with other voices the mouth moves while sound plays.
 * This is a notice board, not a second speech engine: nothing here makes sound.
 */
/** The word the voice has just reached, when the engine says which (not every engine does). */
type Listener = (word?: string) => void;
const listeners = new Set<Listener>();

export function onSpeechWord(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function speechWord(word?: string): void {
  listeners.forEach((listener) => listener(word));
}
