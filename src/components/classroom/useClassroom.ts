'use client';

import type { CourseId } from '@/lib/courses';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { BoardAnimator } from '@/components/board/animator';
import { Director } from '@/lib/classroom/director';
import type { Narrator } from '@/lib/classroom/ports';
import { createTeachStream } from '@/lib/classroom/stream-client';
import type { Snapshot, Track } from '@/lib/classroom/types';
import { authHeaders } from '@/lib/client/supabase';
import { readSettings, type DeviceSettings, PACES, nextPace, writeSettings, type Pace } from '@/lib/client/settings';
import { findTopic, slug } from '@/lib/curriculum';
import { GRADES } from '@/lib/grades';
import { asLanguage, languageTag } from '@/lib/languages';
import { browserNarrator, CaptionNarrator, serverNarrator } from '@/lib/speech/narrators';
import { isSilent, type LearningStyle } from '@/lib/teaching/style';
import { addMetric } from '@/lib/storage/metrics';
import type { LearnerStore, Profile, ProgressUpdate, SessionRecord } from '@/lib/storage/types';

const newId = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16)));

function progressFor(track: Track): Pick<ProgressUpdate, 'key' | 'title' | 'topicId' | 'subject'> {
  const topic = track.topicId ? findTopic(track.topicId) : undefined;
  return topic
    ? { key: topic.id, title: topic.title, topicId: topic.id, subject: topic.subject }
    : { key: slug(track.title).slice(0, 60) || 'question', title: track.title.slice(0, 90) };
}

/** Which saved lesson the board currently belongs to. */
class LessonSession {
  id = '';
  createdAt = '';
  exploredRecorded = false;
  completedRecorded = false;

  begin() { Object.assign(this, { id: newId(), createdAt: new Date().toISOString(), exploredRecorded: false, completedRecorded: false }); }
  load(saved: SessionRecord) { Object.assign(this, { id: saved.id, createdAt: saved.createdAt, exploredRecorded: true, completedRecorded: saved.status === 'completed' }); }
  end() { Object.assign(this, { id: '', createdAt: '', exploredRecorded: false, completedRecorded: false }); }
  /** True only the first time, so progress is counted once per lesson. */
  claim(flag: 'exploredRecorded' | 'completedRecorded') {
    if (this[flag]) return false;
    this[flag] = true;
    return true;
  }
}

/** Connects the director to this browser: sound, drawing, saving and timing. */
export function useClassroom(profile: Profile, store: LearnerStore, voice: { serverTts: boolean; browserCloud: boolean; ttsLanguages: string[] | null }, course?: CourseId, style: LearningStyle = 'animation') {
  const { serverTts, browserCloud } = voice;
  // As text, so a re-read of the server's status does not change the voice part way through a sentence.
  const ttsLanguages = voice.ttsLanguages?.join(',');
  const [settings] = useState<DeviceSettings>(readSettings);
  const [muted, setMuted] = useState(settings.narrator === 'captions');
  const [soundProblem, setSoundProblem] = useState<{ reason: string; language?: string } | null>(null);
  const [saveProblem, setSaveProblem] = useState(false);
  const [pace, setPace] = useState<Pace>(settings.pace);
  const changePace = useCallback(() => setPace((current) => { const next = nextPace(current); writeSettings({ ...readSettings(), pace: next }); return next; }), []);
  const record = useCallback((update: ProgressUpdate) => {
    store.recordProgress(profile.id, update).catch((error) => { console.error(error); setSaveProblem(true); });
  }, [store, profile.id]);

  const [machine] = useState(() => {
    const session = new LessonSession();
    const animator = new BoardAnimator();
    const director: Director = new Director({
      grade: profile.grade,
      course,
      board: profile.curriculum,
      language: asLanguage(profile.language),
      subjects: profile.subjects,
      style,
      studentRef: profile.id,
      get sessionRef() { return session.id || 'session-pending'; },
      animator,
      narrator: new CaptionNarrator(GRADES[profile.grade].speechRate),
      stream: createTeachStream({ headers: authHeaders }),
      onMetric: addMetric,
      onCheck: ({ track, correct }) => record({ ...progressFor(director.getState().tracks[0] ?? track), checksAsked: 1, checksCorrect: correct ? 1 : 0 }),
      onTrackFinished: (track) => {
        if (track.kind !== 'lesson' || track.source === 'safety' || track.stream !== 'complete' || !session.claim('completedRecorded')) return;
        record({ ...progressFor(track), completed: 1 });
      },
    });
    animator.onFirstVisual = (id) => director.markVisual(id);
    return { director, animator, session };
  });
  const { director, animator, session } = machine;
  // The style is used for the next question and the next steps. Writing only never makes a sound.
  useEffect(() => { director.setStyle(style); }, [director, style]);
  const silent = isSilent(style);
  const state = useSyncExternalStore(director.subscribe, director.getState, director.getState);

  // Choose how the teacher is heard.
  useEffect(() => {
    const rate = Math.round(GRADES[profile.grade].speechRate * PACES[pace] * 100) / 100;
    const failed = (reason: string, missing?: string) => setSoundProblem({ reason, language: missing?.slice(0, 2) });
    const language = asLanguage(profile.language);
    director.setLanguage(language);
    const device = () => browserNarrator(rate, failed, { language, allowRemote: browserCloud, voiceName: settings.voices?.[languageTag(language)], teacherVoice: profile.voice });
    let narrator: Narrator;
    if (muted || silent) narrator = new CaptionNarrator(rate);
    else if (settings.narrator === 'server' && serverTts) {
      narrator = serverNarrator({
        rate, language, studentRef: profile.id, headers: authHeaders, onFailure: failed, fallback: device(), languages: ttsLanguages?.split(','),
        get sessionRef() { return session.id || 'session-pending'; },
      });
    } else narrator = device();
    director.setNarrator(narrator);
  }, [director, session, muted, silent, pace, profile.grade, profile.id, profile.language, profile.voice, serverTts, browserCloud, ttsLanguages, settings.narrator, settings.voices]);

  const save = useCallback(async () => {
    const snapshot: Snapshot = director.snapshot();
    const lesson = snapshot.tracks[0];
    if (!lesson || !session.id || !snapshot.tracks.some((t) => t.steps.length)) return;
    if (lesson.steps.length && lesson.source !== 'safety' && session.claim('exploredRecorded')) {
      record({ ...progressFor(lesson), explored: 1 });
    }
    const completed = lesson.finished && lesson.stream === 'complete';
    const entry: SessionRecord = {
      id: session.id, profileId: profile.id, title: lesson.title.slice(0, 120), request: lesson.request, topicId: lesson.topicId,
      grade: profile.grade, status: completed ? 'completed' : 'in-progress', questions: snapshot.tracks.length - 1,
      createdAt: session.createdAt, updatedAt: new Date().toISOString(), snapshot,
    };
    try { await store.saveSession(entry); setSaveProblem(false); } catch (error) { console.error(error); setSaveProblem(true); }
  }, [director, session, profile.id, profile.grade, store, record]);

  // Save shortly after anything changes, and when the page is hidden.
  useEffect(() => {
    const timer = setTimeout(() => void save(), 400);
    return () => clearTimeout(timer);
  }, [state, save]);
  useEffect(() => {
    const flush = () => void save();
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, [save]);

  // Declared after saving, so on leaving the page the lesson is saved before it is cleared.
  useEffect(() => {
    director.revive();
    return () => director.dispose();
  }, [director]);

  const remember = (id: string) => window.history.replaceState(null, '', `/classroom?session=${id}`);

  const startLesson = useCallback((message: string, topicId?: string, material?: Track['material']) => {
    if (director.isPending(message, topicId)) return;
    void save();
    session.begin();
    animator.forget();
    director.startLesson(message, topicId, material);
    remember(session.id);
  }, [animator, director, session, save]);

  const restore = useCallback((saved: SessionRecord) => {
    session.load(saved);
    animator.forget();
    director.restore(saved.snapshot);
  }, [animator, director, session]);

  const clear = useCallback(() => {
    void save();
    session.end();
    director.clear();
    window.history.replaceState(null, '', '/classroom');
  }, [director, session, save]);

  return {
    state, director, animator, startLesson, restore, clear, muted: muted || silent, silent,
    setMuted: (value: boolean) => { setSoundProblem(null); setMuted(value); },
    soundProblem: muted || silent ? null : soundProblem,
    pace, changePace,
    retrySound: () => setSoundProblem(null),
    saveProblem,
  };
}
