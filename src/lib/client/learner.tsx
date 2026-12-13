'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { LocalStore } from '../storage/local';
import { SupabaseStore } from '../storage/supabase';
import type { LearnerStore, Profile } from '../storage/types';
import { authHeaders, supabaseBrowser } from './supabase';
import { campusSignOut } from './campus-account';
import { trackActivity } from './activity';
import { readSettings } from './settings';
import { asClass } from '../grades';
import { asLanguage } from '../languages';
import { historyCutoff } from '../storage/retention';
import { removeReport } from '../storage/reports';
import { asCharacter, THEME_KEY, type CharacterId } from '../characters/registry';

const ACTIVE = 'avt:v1:active-profile';
/** The student who has entered their PIN in this tab. */
export const SIGNED_IN = 'avt:v1:student';

interface LearnerContextValue {
  /** Null until the browser has loaded saved data. */
  store: LearnerStore | null;
  profiles: Profile[];
  profile: Profile | null;
  ready: boolean;
  /** Set when saved data could not be loaded. */
  problem: string | null;
  email: string | null;
  select(profileId: string): void;
  /** The id of the student logged in here, or null. */
  signedIn: string | null;
  /** Call only after the student's PIN has been checked or newly chosen. */
  signIn(profileId: string): void;
  signOut(): void;
  save(profile: Profile): Promise<void>;
  remove(profileId: string): Promise<void>;
  refresh(): Promise<void>;
}

const Context = createContext<LearnerContextValue | null>(null);

export function LearnerProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<LearnerStore | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<string | null>(null);

  useEffect(() => {
    const device = () => new LocalStore(window.localStorage);
    const supabase = supabaseBrowser();
    if (!supabase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage only exists after mounting.
      setStore(device());
      return;
    }
    let userId: string | null | undefined;
    const apply = (user: { id: string; email?: string } | null) => {
      if (userId === (user?.id ?? null)) return;
      userId = user?.id ?? null;
      setReady(false);
      setEmail(user?.email ?? null);
      setStore(user ? new SupabaseStore(supabase) : device());
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    if (!store) return;
    try {
      const found = await store.listProfiles();
      const cutoff = historyCutoff(readSettings().historyDays);
      if (cutoff) await Promise.all(found.map((p) => store.pruneHistory(p.id, cutoff))).catch((error) => console.error('Old lessons could not be removed:', error));
      // Learners saved before the app was limited are shown the nearest choice it offers.
      setProfiles(found.map((p) => ({ ...p, grade: asClass(p.grade), language: asLanguage(p.language) })));
      setProblem(null);
    } catch (error) {
      console.error(error);
      setProfiles([]);
      setProblem('Saved learning data could not be loaded. Check the internet connection and reload.');
    }
    // Each tab remembers its own child, so two children can learn side by side.
    let saved: string | null = null;
    try { saved = sessionStorage.getItem(ACTIVE) ?? localStorage.getItem(ACTIVE); } catch { /* private mode */ }
    setActiveId(saved);
    try { setSignedIn(sessionStorage.getItem(SIGNED_IN)); } catch { /* private mode */ }
    setReady(true);
  }, [store]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loads from storage when the store changes.
  useEffect(() => { void refresh(); }, [refresh]);

  const select = useCallback((id: string) => {
    setActiveId(id);
    try {
      sessionStorage.setItem(ACTIVE, id); localStorage.setItem(ACTIVE, id);
      // Choosing someone else logs the last student out: coming back needs the PIN again.
      if (sessionStorage.getItem(SIGNED_IN) !== id) { sessionStorage.removeItem(SIGNED_IN); setSignedIn(null); }
    } catch { /* private mode */ }
  }, []);

  const signIn = useCallback((id: string) => {
    select(id);
    setSignedIn(id);
    try { sessionStorage.setItem(SIGNED_IN, id); } catch { /* private mode: asked again after a reload */ }
  }, [select]);

  const signOut = useCallback(() => {
    setSignedIn(null);
    void campusSignOut();
    try { sessionStorage.removeItem(SIGNED_IN); } catch { /* private mode */ }
  }, []);

  const profile = profiles.find((p) => p.id === activeId) ?? profiles[0] ?? null;

  // How long each student learns, for the parent's graphs.
  useEffect(() => (signedIn ? trackActivity(signedIn) : undefined), [signedIn]);

  // Pin this tab to the child it is showing, even if another tab switches.
  useEffect(() => {
    if (!ready || !profile) return;
    try { sessionStorage.setItem(ACTIVE, profile.id); } catch { /* private mode */ }
  }, [ready, profile]);

  // The chosen teacher's theme covers every screen. Remembered on the device so a reload paints
  // in the same colours before the profile has loaded (see the script in app/layout.tsx).
  const teacher = profile?.teacher;
  useEffect(() => {
    if (!ready) return;
    let theme: string = asCharacter(teacher);
    if (!teacher) { try { theme = localStorage.getItem(THEME_KEY) ?? theme; } catch { /* private mode */ } }
    document.documentElement.dataset.theme = asCharacter(theme);
    try { if (teacher) localStorage.setItem(THEME_KEY, teacher); } catch { /* private mode */ }
  }, [ready, teacher]);

  const value = useMemo<LearnerContextValue>(() => ({
    store, profiles, profile, ready, problem, email, select, refresh, signedIn, signIn, signOut,
    async save(p) { await store!.saveProfile(p); await refresh(); },
    async remove(id) {
      // Permission goes first: if it cannot be withdrawn, the learner stays so it can be tried again.
      const response = await fetch(`/api/consent?studentRef=${encodeURIComponent(id)}`, { method: 'DELETE', headers: await authHeaders() });
      if (!response.ok) throw new Error(`Permission could not be withdrawn (${response.status}).`);
      const books = await fetch(`/api/materials?studentRef=${encodeURIComponent(id)}`, { method: 'DELETE', headers: await authHeaders() });
      if (!books.ok) throw new Error(`Uploaded books could not be removed (${books.status}).`);
      await store!.deleteProfile(id);
      removeReport(undefined, localStorage, id);
      try { localStorage.removeItem(`avt:v1:usage:${id}`); } catch { /* private mode */ }
      await refresh();
    },
  }), [store, profiles, profile, ready, problem, email, select, refresh, signedIn, signIn, signOut]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/**
 * The cartoon teacher of the student in this tab: the one place every screen reads it from.
 * "chosen" is false for a student who has not picked one yet; they are shown Pip until then.
 */
export function useTeacher(): { id: CharacterId; chosen: boolean; choose(id: CharacterId): Promise<void> } {
  const { profile, save } = useLearner();
  return {
    id: asCharacter(profile?.teacher),
    chosen: Boolean(profile?.teacher),
    choose: async (id) => { if (profile) await save({ ...profile, teacher: id }); },
  };
}

export function useLearner() {
  const value = useContext(Context);
  if (!value) throw new Error('useLearner must be used inside LearnerProvider');
  return value;
}
