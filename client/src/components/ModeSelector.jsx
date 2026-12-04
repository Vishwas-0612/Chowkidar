import { useState } from 'react';
import { USE_MOCK, sendVoicePing } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';

export default function ModeSelector({
  lang,
  t,
  serverOk,
  onToggleLang,
  onSelectMode,
  audioPlayer,
}) {
  const [pingStatus, setPingStatus] = useState(null);
  const recorder = useVoiceRecorder({ lang });

  async function handleVoicePing() {
    if (recorder.isRecording) {
      setPingStatus('processing');
      try {
        const { blob, mimeType, transcriptFallback } = await recorder.stopRecording();
        const res = await sendVoicePing({
          audioBlob: blob,
          audioMimeType: mimeType,
          lang,
          transcriptFallback,
        });
        setPingStatus(`${t.voicePingSuccess}: "${res.transcript || res.spokenText}"`);
        audioPlayer.playTurnAudio({
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          spokenText: res.spokenText,
          lang,
          ttsFallback: res.ttsFallback,
        });
      } catch {
        setPingStatus(t.voicePingError);
      }
      return;
    }

    const started = await recorder.startRecording();
    if (started) {
      setPingStatus(t.voicePingRunning);
    } else {
      setPingStatus(t.voicePingError);
    }
  }

  return (
    <main className="min-h-screen flex flex-col p-6 bg-slate-950 text-white max-w-lg mx-auto gap-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold">{t.appName}</h1>
            {USE_MOCK && (
              <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-xs font-extrabold">
                {t.mockModeBadge}
              </span>
            )}
          </div>
          <p className="text-base text-slate-300">
            {serverOk === null ? '...' : serverOk ? `● ${t.serverOnline}` : `● ${t.serverOffline}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[56px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-base"
        >
          {t.changeLanguage}
        </button>
      </header>

      <h2 className="text-2xl font-bold">{t.modeHeading}</h2>

      <div className="flex flex-col gap-5">
        <button
          type="button"
          onClick={() => onSelectMode('A')}
          className="w-full min-h-[112px] rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 p-5 text-left shadow-lg flex items-center gap-4 transition"
        >
          <span className="text-4xl" aria-hidden="true">🛡️</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.A.title}</span>
            <span className="block text-lg font-medium">{t.modes.A.subtitle}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('B')}
          className="w-full min-h-[112px] rounded-2xl bg-rose-500 hover:bg-rose-400 active:scale-[0.99] text-white p-5 text-left shadow-lg flex items-center gap-4 transition"
        >
          <span className="text-4xl" aria-hidden="true">🚨</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.B.title}</span>
            <span className="block text-lg font-medium">{t.modes.B.subtitle}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('C')}
          className="w-full min-h-[112px] rounded-2xl bg-sky-400 hover:bg-sky-300 active:scale-[0.99] text-slate-950 p-5 text-left shadow-lg flex items-center gap-4 transition"
        >
          <span className="text-4xl" aria-hidden="true">🎧</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.C.title}</span>
            <span className="block text-lg font-medium">{t.modes.C.subtitle}</span>
          </span>
        </button>
      </div>

      <div className="mt-auto pt-4 border-t border-slate-800 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleVoicePing}
          className={`w-full min-h-[56px] rounded-xl font-bold text-lg px-4 py-3 transition ${
            recorder.isRecording
              ? 'bg-rose-500 text-white animate-pulse'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
          }`}
        >
          🎤 {recorder.isRecording ? t.micListening : t.voicePingLabel}
        </button>
        {pingStatus && (
          <p className="text-base text-slate-300 text-center">{pingStatus}</p>
        )}
      </div>
    </main>
  );
}
