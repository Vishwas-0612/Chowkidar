import strings from '../i18n/strings.json';

export default function LanguagePicker({ onSelectLang }) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-white gap-8 max-w-lg mx-auto">
      <h1 className="text-3xl font-extrabold text-center leading-snug">
        {strings.en.chooseLanguage}
        <span className="block text-2xl text-slate-300 mt-1">{strings.hi.chooseLanguage}</span>
      </h1>
      <div className="w-full flex flex-col gap-5">
        <button
          type="button"
          onClick={() => onSelectLang('hi')}
          className="w-full min-h-[96px] rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-extrabold text-3xl p-6 shadow-lg transition"
        >
          {strings.hi.hindiLabel}
        </button>
        <button
          type="button"
          onClick={() => onSelectLang('en')}
          className="w-full min-h-[96px] rounded-2xl bg-sky-400 hover:bg-sky-300 active:scale-[0.99] text-slate-950 font-extrabold text-3xl p-6 shadow-lg transition"
        >
          {strings.en.englishLabel}
        </button>
      </div>
    </main>
  );
}
