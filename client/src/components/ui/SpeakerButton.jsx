import { Volume2 } from 'lucide-react';

export default function SpeakerButton({ label, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      aria-label={label}
      title={label}
      className={`min-w-[56px] min-h-[56px] w-14 h-14 shrink-0 rounded-full bg-primary-soft hover:bg-primary/15 text-primary border-2 border-primary/30 flex items-center justify-center transition duration-150 ${className}`}
    >
      <Volume2 className="w-7 h-7" aria-hidden="true" />
    </button>
  );
}
