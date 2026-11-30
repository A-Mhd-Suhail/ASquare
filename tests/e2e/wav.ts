/** A generated 16 kHz mono WAV: quiet, then a loud voice-like burst, then quiet. No real speech. */
export function childSpeaksWav(quietSeconds: number, loudSeconds: number, tailSeconds = 3): Buffer {
  const rate = 16_000;
  const total = Math.round(rate * (quietSeconds + loudSeconds + tailSeconds));
  const data = Buffer.alloc(total * 2);
  for (let i = 0; i < total; i++) {
    const t = i / rate;
    const loud = t >= quietSeconds && t < quietSeconds + loudSeconds;
    const syllable = 0.6 + 0.4 * Math.sin(2 * Math.PI * 4 * t);
    const voice = loud ? syllable * (0.35 * Math.sin(2 * Math.PI * 180 * t) + 0.2 * Math.sin(2 * Math.PI * 520 * t) + 0.1 * Math.sin(2 * Math.PI * 1400 * t)) : 0;
    const noise = 0.002 * Math.sin(i * 12.9898);
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((voice + noise) * 32767))), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}
