import { useEffect, useRef, useState } from 'react';
import strings from './i18n/strings.json';
import StartGate from './components/StartGate.jsx';
import { checkHealth, detectSupportedAudioMime, sendVoicePing } from './services/api.js';

const sharedAudio = typeof Audio !== 'undefined' ? new Audio() : null;

function playReplyAudio({ audioBase64, audioMimeType, spokenText, lang }) {
  if (audioBase64 && sharedAudio) {
    sharedAudio.src = `data:${audioMimeType || 'audio/mpeg'};base64,${audioBase64}`;
    sharedAudio.play().catch(() => {});
    return;
  }
  if (window.speechSynthesis && spokenText) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  }
}

export default function App() {
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [lang, setLang] = useState(null);
  const [activeMode, setActiveMode] = useState(null);
  const [serverOk, setServerOk] = useState(null);
  const [pingRecording, setPingRecording] = useState(false);
  const [pingStatus, setPingStatus] = useState('');
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const t = strings[lang || 'en'];

  useEffect(() => {
    checkHealth()
      .then((data) => setServerOk(Boolean(data?.ok)))
      .catch(() => setServerOk(false));
  }, []);

  async function handleVoicePingToggle() {
    if (pingRecording && recorderRef.current) {
      recorderRef.current.stop();
      setPingRecording(false);
      return;
    }

    try {
      // Prime sharedAudio inside the tap gesture so iOS Safari allows async playback after STT/TTS
      if (sharedAudio) {
        sharedAudio.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        sharedAudio.play().catch(() => {});
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = detectSupportedAudioMime();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data?.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: actualMime });
        try {
          const result = await sendVoicePing({ audioBlob: blob, audioMimeType: actualMime, lang: lang || 'en' });
          setPingStatus(`${t.voicePingSuccess} (${result.sttSource || result.status})`);
          playReplyAudio({ ...result, lang: lang || 'en' });
        } catch (err) {
          setPingStatus(err.message);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setPingStatus('');
      setPingRecording(true);
    } catch (err) {
      setPingStatus(err?.message || 'Mic permission needed');
    }
  }

  if (!audioUnlocked) {
    return <StartGate onUnlock={() => setAudioUnlocked(true)} />;
  }

  if (!lang) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white gap-6">
        <h1 className="text-2xl font-bold text-center">
          {strings.en.chooseLanguage} / {strings.hi.chooseLanguage}
        </h1>
        <div className="w-full max-w-md flex flex-col gap-5">
          <button
            type="button"
            onClick={() => setLang('hi')}
            className="w-full min-h-[96px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-3xl p-6 shadow-lg"
          >
            हिंदी (Hindi)
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className="w-full min-h-[96px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-3xl p-6 shadow-lg"
          >
            English
          </button>
        </div>
      </main>
    );
  }

  if (activeMode) {
    const modeInfo = t.modes[activeMode];
    return (
      <main className="min-h-screen flex flex-col justify-between p-6 bg-slate-950 text-white max-w-lg mx-auto">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveMode(null)}
            className="min-h-[56px] px-5 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-xl"
          >
            ← {t.back}
          </button>
          {activeMode === 'C' && (
            <span className="px-4 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-base">
              {t.practiceBanner}
            </span>
          )}
        </div>

        <section className="flex flex-col items-center text-center gap-6 my-auto py-8">
          <h2 className="text-3xl font-extrabold">{modeInfo.title}</h2>
          <p className="text-slate-300 text-xl">{modeInfo.subtitle}</p>
          <button
            type="button"
            aria-label="Microphone"
            className="w-28 h-28 min-w-[96px] min-h-[96px] rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-4xl font-bold shadow-xl flex items-center justify-center"
          >
            🎤
          </button>
          {activeMode === 'B' && (
            <a
              href="tel:1930"
              className="w-full min-h-[64px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-2xl flex items-center justify-center gap-3 shadow-lg"
            >
              📞 {t.call1930}
            </a>
          )}
          <p className="text-slate-400 text-base">{t.baselineNotice}</p>
        </section>

        <button
          type="button"
          className="w-full min-h-[56px] rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-xl"
        >
          🔊 {t.replay}
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col p-6 bg-slate-950 text-white max-w-lg mx-auto gap-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">{t.appName}</h1>
          <p className="text-sm text-slate-400">
            {serverOk === null ? '...' : serverOk ? `● ${t.serverOnline}` : `● ${t.serverOffline}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
          className="min-h-[56px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-base"
        >
          {t.changeLanguage}
        </button>
      </header>

      <h2 className="text-2xl font-bold">{t.modeHeading}</h2>

      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => setActiveMode('A')}
          className="w-full min-h-[104px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 p-5 text-left shadow-lg flex items-center gap-4"
        >
          <span className="text-4xl" aria-hidden="true">🛡️</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.A.title}</span>
            <span className="block text-base font-medium">{t.modes.A.subtitle}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('B')}
          className="w-full min-h-[104px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white p-5 text-left shadow-lg flex items-center gap-4"
        >
          <span className="text-4xl" aria-hidden="true">🚨</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.B.title}</span>
            <span className="block text-base font-medium">{t.modes.B.subtitle}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('C')}
          className="w-full min-h-[104px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 p-5 text-left shadow-lg flex items-center gap-4"
        >
          <span className="text-4xl" aria-hidden="true">🎧</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.C.title}</span>
            <span className="block text-base font-medium">{t.modes.C.subtitle}</span>
          </span>
        </button>
      </div>

      <div className="mt-2 pt-4 border-t border-slate-800 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleVoicePingToggle}
          className={`w-full min-h-[56px] rounded-xl font-bold text-lg ${
            pingRecording ? 'bg-rose-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-emerald-300'
          }`}
        >
          🎙️ {pingRecording ? t.voicePingRecording : t.voicePingBtn}
        </button>
        {pingStatus && <p className="text-sm text-center text-emerald-300">{pingStatus}</p>}
      </div>
    </main>
  );
}
