import { AlertTriangle, PhoneCall, RefreshCw, Shield, Target, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { sendVoicePing } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import AppHeader from './ui/AppHeader.jsx';
import BigButton from './ui/BigButton.jsx';
import Card from './ui/Card.jsx';
import ModeCard from './ui/ModeCard.jsx';

export default function ModeSelector({
  lang,
  t,
  serverOk,
  onRetryHealth,
  onToggleLang,
  onSelectMode,
  audioPlayer,
}) {
  const [pingStatus, setPingStatus] = useState(null);
  const recorder = useVoiceRecorder({ lang });
  const isDebug =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('debug') === '1';

  async function handleVoicePing() {
    if (recorder.isRecording) {
      setPingStatus(t.micProcessing);
      try {
        const { blob, mimeType, transcriptFallback } = await recorder.stopRecording();
        const res = await sendVoicePing({
          audioBlob: blob,
          audioMimeType: mimeType,
          lang,
          transcriptFallback,
        });
        setPingStatus(`${t.voicePingSuccess}: "${res.transcript || res.spokenText}"`);
        audioPlayer.playTurnAudio({
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          spokenText: res.spokenText,
          lang,
          ttsFallback: res.ttsFallback,
        });
      } catch {
        setPingStatus(t.voicePingError);
      }
      return;
    }

    const started = await recorder.startRecording();
    setPingStatus(started ? t.voicePingRunning : t.voicePingError);
  }

  return (
    <div className="safe-area-page flex flex-col bg-bg text-ink">
      <AppHeader
        lang={lang}
        t={t}
        showBack={false}
        onToggleLang={onToggleLang}
      />

      <main className="w-full max-w-app mx-auto flex-1 flex flex-col gap-5 py-5">
        {serverOk === false && (
          <Card className="bg-unsure-bg border-unsure-ink flex flex-col gap-3">
            <div className="flex items-center gap-3 text-unsure-ink">
              <WifiOff className="w-7 h-7 shrink-0" aria-hidden="true" />
              <p className="text-xl font-bold">{t.offlineBanner}</p>
            </div>
            <BigButton variant="secondary" onClick={onRetryHealth}>
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
              <span>{t.retryBtn}</span>
            </BigButton>
          </Card>
        )}

        <h2 className="text-3xl font-extrabold text-ink">{t.modeHeading}</h2>

        <div className="flex flex-col gap-4">
          <ModeCard
            modeKey="A"
            icon={Shield}
            title={t.modes.A.title}
            subtitle={t.modes.A.subtitle}
            speakLabel={t.speakCardLabel}
            onSelect={() => onSelectMode('A')}
            onSpeak={() =>
              audioPlayer.speakFallback(`${t.modes.A.title}. ${t.modes.A.subtitle}`, lang)
            }
          />

          <ModeCard
            modeKey="B"
            icon={PhoneCall}
            title={t.modes.B.title}
            subtitle={t.modes.B.subtitle}
            speakLabel={t.speakCardLabel}
            onSelect={() => onSelectMode('B')}
            onSpeak={() =>
              audioPlayer.speakFallback(`${t.modes.B.title}. ${t.modes.B.subtitle}`, lang)
            }
          />

          <ModeCard
            modeKey="C"
            icon={Target}
            title={t.modes.C.title}
            subtitle={t.modes.C.subtitle}
            speakLabel={t.speakCardLabel}
            onSelect={() => onSelectMode('C')}
            onSpeak={() =>
              audioPlayer.speakFallback(`${t.modes.C.title}. ${t.modes.C.subtitle}`, lang)
            }
          />
        </div>

        {isDebug && (
          <div className="mt-auto pt-4 border-t-2 border-border flex flex-col gap-2">
            <BigButton
              variant={recorder.isRecording ? 'danger' : 'secondary'}
              onClick={handleVoicePing}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              <span>{recorder.isRecording ? t.micListening : t.voicePingLabel}</span>
            </BigButton>
            {pingStatus && (
              <p className="text-lg text-ink-muted text-center font-semibold">{pingStatus}</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
