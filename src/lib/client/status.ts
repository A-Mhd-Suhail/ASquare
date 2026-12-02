'use client';

import { useCallback, useEffect, useState } from 'react';
import { authHeaders } from './supabase';

export interface SpeechSetup { requested: string; missing: string[]; blocked: string[] }

export interface ServerStatus {
  ai: {
    requested: string; configured: boolean; provider: string | null; model: string | null; missing: string[]; blocked: string[]; priceKnown: boolean;
    paused: { until: string; reason: 'quota' | 'rate_limit' } | null;
    problem: { message: string; at: string } | null;
  };
  backup: { enabled: boolean; ready: boolean; missing: string[] };
  groq: { childUseApproved: boolean; ttsEnabled: boolean; models: { chat: string; fallback: string; stt: string; sttAccuracy: string; tts: string }; sttAccuracyLanguages: string[];
    setup: { key: boolean; freeTierOnly: boolean; adult: boolean; childUse: boolean; privacy: boolean; spending: boolean };
  };
  gemini: { childUseApproved: boolean; models: { teaching: string; teachingFallback: string; stt: string; sttLive: string; tts: string } };
  mock: boolean;
  /** An AI model is switched on for reading photos of written work. */
  vision: boolean;
  teachingMode: 'hybrid' | 'ai-first';
  voice: { serverStt: boolean; serverTts: boolean; browserCloud: boolean; stt: SpeechSetup; tts: SpeechSetup; ttsLanguages: string[] | null };
  access: { unlocked: boolean; codeRequired: boolean; codeAccepted: boolean; closedWithoutSetup: boolean };
  admin: { configured: boolean; signedIn: boolean };
  cloud: { configured: boolean };
}

export function useServerStatus() {
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/status', { cache: 'no-store', headers: await authHeaders() });
      if (!response.ok) throw new Error(String(response.status));
      setStatus(await response.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load from the server.
  useEffect(() => { void refresh(); }, [refresh]);
  return { status, failed, refresh };
}
