export default function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`w-full rounded-lg bg-surface border-2 border-border p-5 shadow-sm ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
