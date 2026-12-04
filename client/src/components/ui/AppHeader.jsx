import { ArrowLeft, Globe, HelpCircle, PhoneCall, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { USE_MOCK } from '../../services/api.js';
import Badge from './Badge.jsx';
import BigButton from './BigButton.jsx';

export default function AppHeader({ lang, t, showBack, onBack, onToggleLang }) {
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 w-full bg-bg/95 backdrop-blur border-b-2 border-border py-3">
        <div className="max-w-app mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {showBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label={t.back}
                className="min-h-[56px] px-3.5 rounded-md bg-surface hover:bg-surface-alt border-2 border-border text-ink font-bold text-lg inline-flex items-center gap-2 shrink-0"
              >
                <ArrowLeft className="w-6 h-6" aria-hidden="true" />
                <span>{t.back}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-11 h-11 rounded-md bg-primary text-primary-ink flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-7 h-7" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="text-2xl font-extrabold text-ink truncate leading-tight">
                    {t.appName}
                  </h1>
                  {USE_MOCK && <Badge variant="demo">{t.demoDataBadge}</Badge>}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {showBack && USE_MOCK && <Badge variant="demo">{t.demoDataBadge}</Badge>}

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'hi' ? 'Switch to English' : 'हिंदी में बदलें'}
              className="min-h-[56px] px-3.5 rounded-md bg-surface hover:bg-surface-alt border-2 border-border text-ink font-bold text-lg inline-flex items-center gap-1.5"
            >
              <Globe className="w-5 h-5 text-primary" aria-hidden="true" />
              <span>{t.changeLanguage}</span>
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label={t.helpButton}
              className="min-h-[56px] px-3.5 rounded-md bg-primary-soft hover:bg-primary/15 border-2 border-primary/30 text-primary font-bold text-lg inline-flex items-center gap-1.5"
            >
              <HelpCircle className="w-5 h-5" aria-hidden="true" />
              <span>{t.helpButton}</span>
            </button>
          </div>
        </div>
      </header>

      {helpOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-panel-title"
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-app rounded-xl bg-surface border-2 border-border p-6 shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 id="help-panel-title" className="text-2xl font-extrabold text-ink">
                {t.helpPanelTitle}
              </h2>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label={t.helpClose}
                className="min-w-[56px] min-h-[56px] rounded-md bg-surface-alt border-2 border-border flex items-center justify-center text-ink"
              >
                <X className="w-7 h-7" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xl text-ink leading-relaxed">{t.helpPanelBody}</p>

            <BigButton as="a" href="tel:1930" variant="urgent">
              <PhoneCall className="w-6 h-6" aria-hidden="true" />
              <span>{t.helplineLabel}</span>
            </BigButton>

            <div className="rounded-md bg-primary-soft border-2 border-primary/30 p-4 text-center">
              <p className="text-xl font-bold text-primary">{t.portalLabel}</p>
            </div>

            <BigButton variant="secondary" onClick={() => setHelpOpen(false)}>
              {t.helpClose}
            </BigButton>
          </div>
        </div>
      )}
    </>
  );
}
