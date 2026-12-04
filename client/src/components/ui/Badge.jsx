const BADGE_VARIANTS = {
  neutral: 'bg-surface-alt text-ink border border-border',
  demo: 'bg-unsure-bg text-unsure-ink border border-unsure-ink/40',
  practice: 'bg-practice text-white',
  primary: 'bg-primary-soft text-primary border border-primary/30',
};

export default function Badge({ variant = 'neutral', className = '', children }) {
  const style = BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral;
  return (
    <span
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-lg font-bold leading-none ${style} ${className}`}
    >
      {children}
    </span>
  );
}
