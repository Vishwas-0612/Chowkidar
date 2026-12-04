import strings from '../i18n/strings.json';

export default function StartGate({ onStart, onUnlock }) {
  const handlePress = onStart || onUnlock;

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white">
      <button
        type="button"
        onClick={handlePress}
        className="w-full max-w-md min-h-[240px] rounded-3xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-bold text-3xl p-8 shadow-2xl flex flex-col items-center justify-center gap-4 transition"
      >
        <span className="text-6xl" aria-hidden="true">🔊</span>
        <span>{strings.en.tapToStart}</span>
        <span className="text-2xl font-bold">{strings.hi.tapToStart}</span>
        <span className="text-base font-medium text-slate-900">
          {strings.en.tapSubtitle} / {strings.hi.tapSubtitle}
        </span>
      </button>
    </main>
  );
}
