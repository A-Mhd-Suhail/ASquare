/**
 * A look at a recording before it is sent anywhere: silence and damaged files
 * cost money, and speech models tend to invent words for silence.
 */
export type RecordingCheck = 'ok' | 'silent' | 'unreadable';

/** Shorter than this holds no question. */
const SHORTEST_SECONDS = 0.15;
/** The loudest sample (of 32767) below which a recording is silence. */
const SILENCE_PEAK = 200;

const ascii = (bytes: Uint8Array, at: number, text: string) => [...text].every((c, i) => bytes[at + i] === c.charCodeAt(0));

export interface Wav { format: Uint8Array; data: Uint8Array }

/** The format and sound of a WAV file, or null if it is not one. */
export function readWav(bytes: Uint8Array): Wav | null {
  if (bytes.length < 12 || !ascii(bytes, 0, 'RIFF') || !ascii(bytes, 8, 'WAVE')) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let format: Uint8Array | null = null;
  for (let at = 12; at + 8 <= bytes.length;) {
    const size = view.getUint32(at + 4, true);
    const start = at + 8;
    if (ascii(bytes, at, 'fmt ')) format = bytes.subarray(start, start + size);
    // A file written as a stream may not state its length: take what is there.
    if (ascii(bytes, at, 'data')) return format && format.length >= 16 ? { format, data: bytes.subarray(start, Math.min(bytes.length, start + size)) } : null;
    at = start + size + (size % 2);
  }
  return null;
}

/** The containers browsers record in, recognised by how the file begins. */
function compressed(bytes: Uint8Array): boolean {
  return (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) // WebM
    || ascii(bytes, 0, 'OggS') || ascii(bytes, 4, 'ftyp') || ascii(bytes, 0, 'fLaC') || ascii(bytes, 0, 'ID3')
    || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0); // MP3 without a tag
}

export function inspectRecording(bytes: Uint8Array, type: string): RecordingCheck {
  if (!type.includes('wav')) return compressed(bytes) ? 'ok' : 'unreadable';
  const wav = readWav(bytes);
  if (!wav) return 'unreadable';
  const view = new DataView(wav.format.buffer, wav.format.byteOffset, wav.format.byteLength);
  const [encoding, perSecond, bits] = [view.getUint16(0, true), view.getUint32(8, true), view.getUint16(14, true)];
  if (!perSecond) return 'unreadable';
  if (wav.data.length / perSecond < SHORTEST_SECONDS) return 'silent';
  // Only plain 16 bit sound, which the app records, is measured.
  if (encoding !== 1 || bits !== 16) return 'ok';
  const samples = new DataView(wav.data.buffer, wav.data.byteOffset, wav.data.byteLength);
  for (let at = 0; at + 1 < wav.data.length; at += 2) if (Math.abs(samples.getInt16(at, true)) >= SILENCE_PEAK) return 'ok';
  return 'silent';
}

/** One WAV file from several in the same format. */
export function joinWav(clips: Uint8Array[]): Uint8Array | null {
  const parts = clips.map(readWav);
  if (!parts.length || parts.some((p) => !p)) return null;
  const [first] = parts as Wav[];
  if ((parts as Wav[]).some((p) => p.format.length !== first.format.length || p.format.some((b, i) => b !== first.format[i]))) return null;
  const length = (parts as Wav[]).reduce((sum, p) => sum + p.data.length, 0);
  const header = 28 + first.format.length;
  const whole = new Uint8Array(header + length);
  const view = new DataView(whole.buffer);
  const text = (at: number, value: string) => [...value].forEach((c, i) => { whole[at + i] = c.charCodeAt(0); });
  text(0, 'RIFF'); view.setUint32(4, whole.length - 8, true); text(8, 'WAVEfmt '); view.setUint32(16, first.format.length, true);
  whole.set(first.format, 20);
  text(header - 8, 'data'); view.setUint32(header - 4, length, true);
  let at = header;
  for (const part of parts as Wav[]) { whole.set(part.data, at); at += part.data.length; }
  return whole;
}
