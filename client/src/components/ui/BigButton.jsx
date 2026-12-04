const VARIANTS = {
  primary: 'bg-primary hover:bg-primary-hover text-primary-ink border-2 border-transparent shadow-sm',
  secondary: 'bg-surface hover:bg-surface-alt text-ink border-2 border-border shadow-sm',
  danger: 'bg-scam hover:opacity-95 text-white border-2 border-transparent shadow-sm',
  urgent: 'bg-urgent hover:opacity-95 text-white border-2 border-transparent shadow-sm',
  whatsapp: 'bg-whatsapp hover:opacity-95 text-white border-2 border-transparent shadow-sm',
  ghost: 'bg-transparent hover:bg-surface-alt text-ink border-2 border-transparent',
};

export default function BigButton({
  variant = 'primary',
  fullWidth = true,
  className = '',
  children,
  as = 'button',
  ...props
}) {
  const base =
    'min-h-[56px] rounded-lg px-5 py-3.5 font-bold text-xl leading-snug inline-flex items-center justify-center gap-3 transition duration-150 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed';
  const width = fullWidth ? 'w-full' : '';
  const style = VARIANTS[variant] || VARIANTS.primary;
  const Component = as;

  return (
    <Component className={`${base} ${width} ${style} ${className}`} {...props}>
      {children}
    </Component>
  );
}
