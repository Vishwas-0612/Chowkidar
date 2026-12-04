const VERDICT_STYLES = {
  SCAM: {
    container: 'bg-rose-950 border-2 border-rose-400 text-white',
    badge: 'bg-rose-500 text-white',
    icon: '🚨',
  },
  LOOKS_SAFE: {
    container: 'bg-emerald-950 border-2 border-emerald-400 text-white',
    badge: 'bg-emerald-500 text-slate-950',
    icon: '✅',
  },
  NOT_SURE: {
    container: 'bg-amber-950 border-2 border-amber-400 text-white',
    badge: 'bg-amber-400 text-slate-950',
    icon: '⚠️',
  },
  HELP: {
    container: 'bg-sky-950 border-2 border-sky-400 text-white',
    badge: 'bg-sky-400 text-slate-950',
    icon: 'ℹ️',
  },
};

export default function VerdictBanner({ verdict, reason, nextStep, labels }) {
  if (!verdict) return null;

  const style = VERDICT_STYLES[verdict] || VERDICT_STYLES.NOT_SURE;
  const title = labels.verdicts[verdict] || verdict;

  return (
    <section className={`w-full rounded-2xl p-5 shadow-xl flex flex-col gap-3 ${style.container}`}>
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden="true">{style.icon}</span>
        <span className={`px-4 py-1.5 rounded-full font-extrabold text-lg ${style.badge}`}>
          {title}
        </span>
      </div>

      {reason && (
        <p className="text-xl leading-relaxed">
          <strong className="font-bold">{labels.reasonLabel} </strong>
          {reason}
        </p>
      )}

      {nextStep && (
        <p className="text-xl leading-relaxed">
          <strong className="font-bold">{labels.nextStepLabel} </strong>
          {nextStep}
        </p>
      )}
    </section>
  );
}
