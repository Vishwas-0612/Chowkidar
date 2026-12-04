export default function StatusLine({ children, className = '' }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={`text-xl font-bold text-center text-ink leading-snug min-h-[30px] ${className}`}
    >
      {children}
    </p>
  );
}
