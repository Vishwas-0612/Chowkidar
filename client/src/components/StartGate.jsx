import strings from '../i18n/strings.json';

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
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Best-effort mobile audio unlock on user gesture
  }
}

export default function StartGate({ onUnlock }) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white">
      <button
        type="button"
        onClick={() => {
          unlockBrowserAudio();
          onUnlock();
        }}
        className="w-full max-w-md min-h-[240px] rounded-3xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-3xl p-8 shadow-2xl flex flex-col items-center justify-center gap-4 transition"
      >
        <span className="text-5xl" aria-hidden="true">🔊</span>
        <span>{strings.en.tapToStart}</span>
        <span className="text-xl font-semibold">{strings.hi.tapToStart}</span>
      </button>
    </main>
  );
}
