/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        surface: 'var(--color-surface)',
        'surface-alt': 'var(--color-surface-alt)',
        border: 'var(--color-border)',
        ink: 'var(--color-text)',
        'ink-muted': 'var(--color-text-muted)',
        primary: 'var(--color-primary)',
        'primary-hover': 'var(--color-primary-hover)',
        'primary-soft': 'var(--color-primary-soft)',
        'primary-ink': 'var(--color-primary-text)',
        urgent: 'var(--color-urgent)',
        'urgent-soft': 'var(--color-urgent-soft)',
        practice: 'var(--color-practice)',
        'practice-soft': 'var(--color-practice-soft)',
        scam: 'var(--color-scam)',
        'scam-bg': 'var(--color-scam-bg)',
        'unsure-ink': 'var(--color-unsure-text)',
        'unsure-bg': 'var(--color-unsure-bg)',
        safe: 'var(--color-safe)',
        'safe-bg': 'var(--color-safe-bg)',
        help: 'var(--color-help)',
        'help-bg': 'var(--color-help-bg)',
        whatsapp: 'var(--color-whatsapp)',
      },
      borderRadius: {
        md: '16px',
        lg: '20px',
        xl: '24px',
      },
      maxWidth: {
        app: '480px',
      },
    },
  },
  plugins: [],
};
