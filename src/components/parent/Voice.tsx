'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import type { ServerStatus } from '@/lib/client/status';
import { readSettings, writeSettings, type DeviceSettings } from '@/lib/client/settings';
import { browserSpeechSupported, browserNarrator } from '@/lib/speech/narrators';
import { browserRecognitionSupported, checkOnDevice, micErrorFrom, MIC_MESSAGES, recordingSupported } from '@/lib/speech/recognizer';
import { useLearner } from '@/lib/client/learner';
import { asLanguage, languageTag, LANGUAGES } from '@/lib/languages';
import { VoiceActivity } from '@/lib/speech/vad';
import { readMetrics, summarise } from '@/lib/storage/metrics';

const NAMES: Record<string, string> = {
  first_response: 'Question to first reply', first_step: 'Question to first teaching step', first_visual: 'Question to first drawing',
  first_audio: 'Question to first speech or caption', complete: 'Question to complete answer', interrupt_pause: 'Interrupt to board paused',
  resume: 'Continue to board resumed', speech_recognition: 'End of speaking to text',
};

/** What the teacher says to test the voice. Tamil and Telugu await a native speaker's check. */
const GREETING = { en: 'Namaste! I am Nebula, your teacher.', ta: 'வணக்கம்! நான் நெபுலா, உங்கள் ஆசிரியர்.', te: 'నమస్తే! నేను నెబ్యులాను, మీ టీచర్‌ను.' };

const subscribe = () => () => undefined;

/** The voices this device offers. Some browsers list them a moment after the page opens. */
function useDeviceVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!browserSpeechSupported()) return;
    const synth = window.speechSynthesis;
    const read = () => setVoices(synth.getVoices());
    read();
    synth.addEventListener?.('voiceschanged', read);
    return () => synth.removeEventListener?.('voiceschanged', read);
  }, []);
  return voices;
}

export function Voice({ status }: { status: ServerStatus }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const [override, setSettings] = useState<DeviceSettings | null>(null);
  const [sound, setSound] = useState('');
  const [mic, setMic] = useState('');
  const { profile } = useLearner();
  const language = asLanguage(profile?.language);
  const [checked, setChecked] = useState('');
  const voices = useDeviceVoices();
  if (!mounted) return null;
  const settings = override ?? readSettings();
  const update = (patch: Partial<DeviceSettings>) => { const next = { ...settings, ...patch }; writeSettings(next); setSettings(next); };
  const tag = languageTag(language);
  const family = tag.split('-')[0];
  // Voices sent to the browser maker are offered only where a grown-up has allowed that.
  const offered = voices.filter((v) => v.lang.startsWith(family) && (v.localService || status.voice.browserCloud)).sort((a, b) => a.name.localeCompare(b.name));
  const chosenVoice = settings.voices?.[tag] ?? '';
  const onDevice = settings.onDevice.includes(tag);
  const browserListening = browserRecognitionSupported() && (onDevice || status.voice.browserCloud);
  const support = [
    ['Speaking (browser voices)', browserSpeechSupported()], [`Listening on this device alone (${LANGUAGES[language].name})`, onDevice],
    ['Listening (browser recognition, allowed here)', browserListening], ['Recording for server recognition', recordingSupported()],
  ] as const;

  return (
    <div className="space-y-6">
      <section className="panel space-y-4">
        <h2 className="text-xl font-bold">Sound and voice on this device</h2>
        <label className="block">Teacher’s voice
          <select className="field mt-1" value={settings.narrator} onChange={(e) => update({ narrator: e.target.value as DeviceSettings['narrator'] })}>
            <option value="browser">Browser voice</option>
            <option value="server" disabled={!status.voice.serverTts}>Server speech{status.voice.serverTts ? '' : ' (not set up)'}</option>
            <option value="captions">Silent, words only</option>
          </select>
        </label>
        <label className="block">Voice on this device ({LANGUAGES[language].name})
          <select className="field mt-1" value={offered.some((v) => v.name === chosenVoice) ? chosenVoice : ''} data-testid="device-voice"
            onChange={(e) => update({ voices: { ...settings.voices, [tag]: e.target.value } })}>
            <option value="">Automatic</option>
            {offered.map((v) => <option key={v.name} value={v.name}>{v.name}</option>)}
          </select>
          <span className="mt-1 block text-sm text-soft">{offered.length ? 'Press “Test the voice” to hear your choice. It is used for lessons on this device.' : `This device lists no ${LANGUAGES[language].name} voice. Install one in the system’s speech settings.`}</span>
        </label>
        {status.voice.serverTts && status.voice.ttsLanguages && (
          <p className="text-sm text-soft" data-testid="server-voice-languages">Server speech is available in {status.voice.ttsLanguages.map((id) => LANGUAGES[asLanguage(id)].name).join(', ')} only. Other languages are spoken by the voices on this device.</p>
        )}
        <label className="block">How questions are heard
          <select className="field mt-1" value={settings.listen} onChange={(e) => update({ listen: e.target.value as DeviceSettings['listen'] })}>
            <option value="auto">Choose automatically</option>
            <option value="browser" disabled={!browserListening}>Browser recognition{browserListening ? '' : browserRecognitionSupported() ? ' (not approved)' : ' (not in this browser)'}</option>
            <option value="server" disabled={!status.voice.serverStt}>Server recognition{status.voice.serverStt ? '' : ' (not set up)'}</option>
          </select>
        </label>
        <ul>{support.map(([name, ok]) => <li key={name}>{name}: <strong>{ok ? 'available' : 'not available'}</strong></li>)}</ul>
        <div>
          <button type="button" className="btn btn-quiet" onClick={async () => {
            setChecked('Checking…');
            const ready = await checkOnDevice(tag);
            update({ onDevice: [...settings.onDevice.filter((t) => t !== tag), ...(ready ? [tag] : [])] });
            setChecked(ready ? `This device can listen to ${LANGUAGES[language].name} by itself.` : `This browser cannot listen to ${LANGUAGES[language].name} by itself yet.`);
          }}>Set up listening on this device</button>
          <p className="mt-1 text-sm text-soft">Keeps the child’s voice on this device where the browser can. It may download a language pack from the browser maker.</p>
          {checked && <p role="status" className="mt-1">{checked}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => {
            let failed = false;
            setSound('Playing…');
            const narrator = browserNarrator(0.9, () => { failed = true; setSound(`No sound could be played. Check the volume and that ${language === 'en' ? 'an English' : `a ${LANGUAGES[language].name}`} voice is installed on this device.`); }, { language, allowRemote: status.voice.browserCloud, voiceName: chosenVoice || undefined });
            const handle = narrator.speak(GREETING[language], { onStart: () => { if (!failed) setSound('You should be hearing the teacher now.'); } });
            void handle.done.then(() => { if (!failed) setSound('Test finished.'); });
          }}>Test the voice</button>
          <button type="button" className="btn btn-quiet" onClick={async () => {
            setMic('Asking for the microphone…');
            let stream: MediaStream;
            try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (error) { return setMic(MIC_MESSAGES[micErrorFrom(error)]); }
            let heard = false;
            const activity = new VoiceActivity({ onSpeechStart: () => { heard = true; setMic('The microphone can hear you.'); } });
            await activity.start(stream);
            setMic('Say something…');
            setTimeout(() => { activity.stop(); stream.getTracks().forEach((t) => t.stop()); if (!heard) setMic('The microphone works, but nothing loud enough was heard.'); }, 5000);
          }}>Test the microphone</button>
        </div>
        {sound && <p role="status">{sound}</p>}
        {mic && <p role="status">{mic}</p>}
      </section>
      <Timings />
    </div>
  );
}

function Timings() {
  const rows = summarise(readMetrics()).filter((r) => NAMES[r.name]);
  return (
    <section className="panel overflow-x-auto">
      <h2 className="text-xl font-bold">Response times measured here</h2>
      {rows.length === 0 ? <p className="mt-2 text-soft">Times appear after a few lessons.</p> : (
        <table className="mt-2 w-full min-w-[30rem] text-left text-sm" data-testid="timings">
          <thead><tr className="text-soft"><th className="py-1 font-normal">Measure</th><th className="font-normal">Teacher</th><th className="font-normal">Typical</th><th className="font-normal">Slowest 5%</th><th className="font-normal">Samples</th></tr></thead>
          <tbody>{rows.sort((a, b) => a.name.localeCompare(b.name)).map((r) => <tr key={`${r.name}${r.source}`} className="border-t border-line"><td className="py-1">{NAMES[r.name]}</td><td>{r.source === 'ai' ? 'AI' : r.source === 'builtin' ? 'Built-in' : 'All'}</td><td>{Math.round(r.median)} ms</td><td>{Math.round(r.p95)} ms</td><td>{r.count}</td></tr>)}</tbody>
        </table>
      )}
    </section>
  );
}
