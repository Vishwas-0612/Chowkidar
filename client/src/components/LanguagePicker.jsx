import { ShieldCheck, Volume2 } from 'lucide-react';
import strings from '../i18n/strings.json';
import SpeakerButton from './ui/SpeakerButton.jsx';

export default function LanguagePicker({ onSelectLang, onSpeak }) {
  function choose(code) {
    onSpeak?.(strings[code].langConfirm, code);
    onSelectLang(code);
  }

  return (
    <main className="safe-area-page flex flex-col items-center justify-center bg-bg text-ink">
      <div className="w-full max-w-app flex flex-col items-center gap-6">
        <div className="w-16 h-16 rounded-lg bg-primary text-primary-ink flex items-center justify-center shadow-sm">
          <ShieldCheck className="w-10 h-10" aria-hidden="true" />
        </div>

        <h1 className="text-3xl font-extrabold text-center text-ink leading-snug">
          {strings.en.chooseLanguage}
          <span className="block text-2xl text-ink-muted mt-1">{strings.hi.chooseLanguage}</span>
        </h1>

        <div className="w-full grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-surface border-2 border-primary/40 hover:border-primary p-4 flex flex-col items-center justify-between gap-4 shadow-sm">
            <button
              type="button"
              onClick={() => choose('hi')}
              className="w-full min-h-[120px] flex flex-col items-center justify-center gap-3 text-center"
            >
              <Volume2 className="w-9 h-9 text-primary" aria-hidden="true" />
              <span className="text-3xl font-extrabold text-ink">{strings.hi.hindiLabel}</span>
            </button>
            <SpeakerButton
              label={strings.hi.speakCardLabel}
              onClick={() => onSpeak?.(strings.hi.hindiLabel, 'hi')}
            />
          </div>

          <div className="rounded-xl bg-surface border-2 border-primary/40 hover:border-primary p-4 flex flex-col items-center justify-between gap-4 shadow-sm">
            <button
              type="button"
              onClick={() => choose('en')}
              className="w-full min-h-[120px] flex flex-col items-center justify-center gap-3 text-center"
            >
              <Volume2 className="w-9 h-9 text-primary" aria-hidden="true" />
              <span className="text-3xl font-extrabold text-ink">{strings.en.englishLabel}</span>
            </button>
            <SpeakerButton
              label={strings.en.speakCardLabel}
              onClick={() => onSpeak?.(strings.en.englishLabel, 'en')}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
