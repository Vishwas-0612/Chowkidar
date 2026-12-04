import { Check, CreditCard, PhoneCall, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { sendModeBTurn } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import ComplaintSummaryCard from './ComplaintSummaryCard.jsx';
import AppHeader from './ui/AppHeader.jsx';
import Badge from './ui/Badge.jsx';
import BigButton from './ui/BigButton.jsx';
import Card from './ui/Card.jsx';
import MicButton from './ui/MicButton.jsx';

export default function ModeBScreen({ lang, t, onBack, onToggleLang, audioPlayer }) {
  const [startedQuestions, setStartedQuestions] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [turnState, setTurnState] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const recorder = useVoiceRecorder({ lang });

  async function submitTurn({
    blob = null,
    mimeType = '',
    transcriptFallback = '',
    skipSlot = false,
    phoneConfirmed,
  }) {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await sendModeBTurn({
        sessionId,
        lang,
        audioBlob: blob,
        audioMimeType: mimeType,
        transcriptFallback,
        skipSlot,
        phoneConfirmed,
      });

      if (res.status === 'NEED_CLIENT_STT') {
        setErrorMsg(res.spokenText || t.needClientStt);
        audioPlayer.speakFallback(res.spokenText || t.needClientStt, lang);
        return;
      }

      setSessionId(res.sessionId);
      setTurnState(res);

      audioPlayer.playTurnAudio({
        audioBase64: res.audioBase64,
        audioMimeType: res.audioMimeType,
        spokenText: res.spokenText,
        lang,
        ttsFallback: res.ttsFallback,
      });
    } catch {
      setErrorMsg(t.needClientStt);
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleMicToggle() {
    if (recorder.isRecording) {
      const { blob, mimeType, transcriptFallback } = await recorder.stopRecording();
      await submitTurn({ blob, mimeType, transcriptFallback });
      return;
    }
    await recorder.startRecording();
  }

  const status = turnState?.status || 'COLLECTING';
  const currentSlot = turnState?.currentSlot;
  const quickChips = currentSlot ? t.modeB.quickChoices?.[currentSlot] : null;
  const promptText = turnState?.spokenText || t.modeB.urgentPrompt;

  return (
    <div className="safe-area-page flex flex-col bg-bg text-ink">
      <AppHeader
        lang={lang}
        t={t}
        showBack
        onBack={() => {
          audioPlayer.stop();
          onBack();
        }}
        onToggleLang={onToggleLang}
      />

      <main className="w-full max-w-app mx-auto flex-1 flex flex-col justify-between gap-5 py-5">
        {!startedQuestions ? (
          <div className="flex flex-col gap-4">
            <h2 className="text-3xl font-extrabold text-ink leading-snug">
              {t.modeB.stayCalmTitle}
            </h2>

            <Card className="border-urgent bg-urgent-soft flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-urgent text-white font-extrabold text-xl flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <p className="text-2xl font-extrabold text-ink">{t.modeB.step1Title}</p>
                  <p className="text-lg text-ink-muted">{t.modeB.step1Desc}</p>
                </div>
              </div>
              <BigButton as="a" href="tel:1930" variant="urgent">
                <PhoneCall className="w-6 h-6" aria-hidden="true" />
                <span>{t.modeB.call1930}</span>
              </BigButton>
            </Card>

            <Card className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-full bg-primary text-primary-ink font-extrabold text-xl flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <p className="text-2xl font-extrabold text-ink flex items-center gap-2">
                  <CreditCard className="w-6 h-6 text-primary shrink-0" aria-hidden="true" />
                  <span>{t.modeB.step2Title}</span>
                </p>
                <p className="text-lg text-ink-muted mt-1">{t.modeB.step2Desc}</p>
              </div>
            </Card>

            <BigButton variant="primary" onClick={() => setStartedQuestions(true)}>
              {t.modeB.continueQuestions}
            </BigButton>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {status !== 'COMPLETE' && (
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-extrabold text-ink">{t.modes.B.title}</h2>
                <Badge variant="primary">
                  {t.modeB.slotProgress}{' '}
                  {Math.min((turnState?.completedCount || 0) + 1, turnState?.totalSlots || 8)}{' '}
                  {t.modeB.of} {turnState?.totalSlots || 8}
                </Badge>
              </div>
            )}

            {status !== 'COMPLETE' && (
              <Card className="border-primary/40 bg-primary-soft">
                <p className="text-2xl font-bold text-ink leading-snug">{promptText}</p>
              </Card>
            )}

            {errorMsg && (
              <Card className="bg-scam-bg border-scam">
                <p role="alert" className="text-xl font-bold text-scam text-center">
                  {errorMsg}
                </p>
              </Card>
            )}

            {status === 'CONFIRM_SCAMMER_PHONE' && (
              <Card className="border-unsure-ink bg-unsure-bg flex flex-col items-center gap-4">
                <p className="text-xl font-extrabold text-unsure-ink text-center">
                  {t.modeB.confirmPhoneTitle}
                </p>
                <p className="text-3xl font-extrabold tracking-widest text-ink">
                  {turnState.candidatePhone}
                </p>
                <div className="w-full grid grid-cols-2 gap-3">
                  <BigButton
                    variant="primary"
                    disabled={isProcessing}
                    onClick={() => submitTurn({ phoneConfirmed: 'true' })}
                  >
                    <Check className="w-6 h-6" aria-hidden="true" />
                    <span>{t.modeB.confirmYes}</span>
                  </BigButton>
                  <BigButton
                    variant="secondary"
                    disabled={isProcessing}
                    onClick={() => submitTurn({ phoneConfirmed: 'false' })}
                  >
                    <RotateCcw className="w-5 h-5" aria-hidden="true" />
                    <span>{t.modeB.confirmReenter}</span>
                  </BigButton>
                </div>
              </Card>
            )}

            {status === 'COLLECTING' && (
              <div className="flex flex-col gap-3">
                {Array.isArray(quickChips) && quickChips.length > 0 && (
                  <div className="flex flex-col gap-3">
                    {quickChips.map((chip) => (
                      <BigButton
                        key={chip}
                        variant="secondary"
                        disabled={isProcessing || recorder.isRecording}
                        onClick={() => submitTurn({ transcriptFallback: chip })}
                      >
                        {chip}
                      </BigButton>
                    ))}
                  </div>
                )}

                <MicButton
                  isRecording={recorder.isRecording}
                  isProcessing={isProcessing}
                  isSpeaking={audioPlayer.isPlaying}
                  micSupported={recorder.isSupported}
                  micError={recorder.error}
                  onMicClick={handleMicToggle}
                  onReplay={audioPlayer.replay}
                  hasReplay={audioPlayer.hasReplay}
                  onSendText={(text) => submitTurn({ transcriptFallback: text })}
                  t={t}
                />

                {turnState && (
                  <BigButton
                    variant="ghost"
                    disabled={isProcessing || recorder.isRecording}
                    onClick={() => submitTurn({ skipSlot: true })}
                  >
                    {t.skip}
                  </BigButton>
                )}
              </div>
            )}

            {status === 'COMPLETE' && (
              <ComplaintSummaryCard
                summary={turnState.summary}
                labels={t.modeB}
                onReadAloud={() =>
                  audioPlayer.speakFallback(
                    turnState.summary?.spokenSummary || turnState.summary?.plainText,
                    lang,
                  )
                }
              />
            )}
          </div>
        )}

        <div className="sticky bottom-0 pt-3 pb-1 bg-bg/95 backdrop-blur border-t-2 border-border">
          <BigButton as="a" href="tel:1930" variant="urgent">
            <PhoneCall className="w-6 h-6" aria-hidden="true" />
            <span>{t.modeB.call1930}</span>
          </BigButton>
        </div>
      </main>
    </div>
  );
}
