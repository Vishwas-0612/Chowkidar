import { useEffect, useState } from 'react';
import strings from './i18n/strings.json';

function unlockBrowserAudio() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    }
  } catch {
    // Best-effort audio unlock on first gesture
  }
}

export default function App() {
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [lang, setLang] = useState(null);
  const [activeMode, setActiveMode] = useState(null);
  const [serverOk, setServerOk] = useState(null);

  const t = strings[lang || 'en'];

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setServerOk(Boolean(data?.ok)))
      .catch(() => setServerOk(false));
  }, []);

  if (!audioUnlocked) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white">
        <button
          type="button"
          onClick={() => {
            unlockBrowserAudio();
            setAudioUnlocked(true);
          }}
          className="w-full max-w-md min-h-[220px] rounded-3xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-3xl p-8 shadow-2xl flex flex-col items-center justify-center gap-4 transition"
        >
          <span className="text-5xl" aria-hidden="true">🔊</span>
          <span>{strings.en.tapToStart}</span>
          <span className="text-xl font-semibold">{strings.hi.tapToStart}</span>
        </button>
      </main>
    );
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
    <main className="min-h-screen flex flex-col p-6 bg-slate-950 text-white max-w-lg mx-auto gap-6">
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

      <div className="flex flex-col gap-5">
        <button
          type="button"
          onClick={() => setActiveMode('A')}
          className="w-full min-h-[108px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 p-5 text-left shadow-lg flex items-center gap-4"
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
          className="w-full min-h-[108px] rounded-2xl bg-rose-500 hover:bg-rose-400 text-white p-5 text-left shadow-lg flex items-center gap-4"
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
          className="w-full min-h-[108px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 p-5 text-left shadow-lg flex items-center gap-4"
        >
          <span className="text-4xl" aria-hidden="true">🎧</span>
          <span>
            <span className="block text-2xl font-extrabold">{t.modes.C.title}</span>
            <span className="block text-base font-medium">{t.modes.C.subtitle}</span>
          </span>
        </button>
      </div>
    </main>
  );
}
