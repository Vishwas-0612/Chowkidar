import SpeakerButton from './SpeakerButton.jsx';

const MODE_ACCENTS = {
  A: 'bg-surface border-primary/40 hover:border-primary',
  B: 'bg-urgent-soft border-urgent hover:border-urgent',
  C: 'bg-surface border-practice/40 hover:border-practice',
};

const ICON_BOX = {
  A: 'bg-primary-soft text-primary',
  B: 'bg-urgent text-white',
  C: 'bg-practice-soft text-practice',
};

export default function ModeCard({
  modeKey,
  icon: Icon,
  title,
  subtitle,
  speakLabel,
  onSelect,
  onSpeak,
}) {
  const cardStyle = MODE_ACCENTS[modeKey] || MODE_ACCENTS.A;
  const iconStyle = ICON_BOX[modeKey] || ICON_BOX.A;

  return (
    <div
      className={`w-full rounded-xl border-2 p-4 shadow-sm flex items-center gap-4 transition duration-150 ${cardStyle}`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-h-[84px] flex items-center gap-4 text-left"
      >
        <span
          className={`w-14 h-14 rounded-lg flex items-center justify-center shrink-0 ${iconStyle}`}
          aria-hidden="true"
        >
          <Icon className="w-8 h-8" />
        </span>
        <span className="min-w-0">
          <span className="block text-2xl font-extrabold text-ink leading-snug">{title}</span>
          <span className="block text-lg font-medium text-ink-muted leading-snug mt-0.5">
            {subtitle}
          </span>
        </span>
      </button>

      <SpeakerButton label={speakLabel} onClick={onSpeak} />
    </div>
  );
}
