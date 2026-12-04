import { AlertTriangle, CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import Card from './Card.jsx';

const VERDICT_CONFIG = {
  SCAM: {
    banner: 'bg-scam-bg border-scam text-scam',
    icon: ShieldAlert,
  },
  LOOKS_SAFE: {
    banner: 'bg-safe-bg border-safe text-safe',
    icon: CheckCircle2,
  },
  NOT_SURE: {
    banner: 'bg-unsure-bg border-unsure-ink text-unsure-ink',
    icon: AlertTriangle,
  },
  HELP: {
    banner: 'bg-help-bg border-help text-help',
    icon: HelpCircle,
  },
};

export default function VerdictBanner({ verdict, reason, nextStep, labels }) {
  if (!verdict) return null;

  const cfg = VERDICT_CONFIG[verdict] || VERDICT_CONFIG.NOT_SURE;
  const Icon = cfg.icon;
  const word = labels.verdicts?.[verdict] || verdict;

  return (
    <div aria-live="assertive" className="w-full flex flex-col gap-4">
      <section className={`w-full rounded-xl border-2 p-5 shadow-sm flex flex-col gap-3 ${cfg.banner}`}>
        <div className="flex items-center gap-3.5">
          <Icon className="w-11 h-11 shrink-0" aria-hidden="true" />
          <h3 className="text-3xl font-extrabold tracking-tight">{word}</h3>
        </div>

        {reason && (
          <p className="text-xl font-semibold text-ink leading-relaxed">
            {reason}
          </p>
        )}
      </section>

      {nextStep && (
        <Card className="border-primary/40 bg-primary-soft">
          <p className="text-lg font-extrabold text-primary uppercase tracking-wide mb-1">
            {labels.nextStepLabel}
          </p>
          <p className="text-2xl font-bold text-ink leading-snug">{nextStep}</p>
        </Card>
      )}
    </div>
  );
}
