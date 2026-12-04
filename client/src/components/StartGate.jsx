import { ShieldCheck } from 'lucide-react';
import strings from '../i18n/strings.json';

export default function StartGate({ onStart, onUnlock }) {
  const handlePress = onStart || onUnlock;

  return (
    <main className="safe-area-page flex flex-col items-center justify-center bg-bg text-ink">
      <div className="w-full max-w-app flex flex-col items-center gap-6 text-center">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute w-28 h-28 rounded-full bg-primary/15 animate-mic-ring"
          />
          <div className="relative z-10 w-24 h-24 rounded-xl bg-primary text-primary-ink flex items-center justify-center shadow-md">
            <ShieldCheck className="w-14 h-14" aria-hidden="true" />
          </div>
        </div>

        <h1 className="text-3xl font-extrabold text-ink">
          {strings.en.appName} / {strings.hi.appName}
        </h1>

        <button
          type="button"
          onClick={handlePress}
          className="w-full min-h-[160px] rounded-xl bg-primary hover:bg-primary-hover active:scale-[0.99] text-primary-ink font-extrabold text-3xl p-7 shadow-lg flex flex-col items-center justify-center gap-2 transition duration-150"
        >
          <span>{strings.en.tapToStart}</span>
          <span className="text-2xl font-bold">{strings.hi.tapToStart}</span>
        </button>

        <p className="text-xl font-medium text-ink-muted leading-relaxed">
          {strings.en.tapSubtitle}
          <span className="block mt-1">{strings.hi.tapSubtitle}</span>
        </p>
      </div>
    </main>
  );
}
