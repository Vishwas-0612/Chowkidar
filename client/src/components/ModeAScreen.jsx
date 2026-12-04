import { Camera, RefreshCw, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { sendModeATurn } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import AppHeader from './ui/AppHeader.jsx';
import Badge from './ui/Badge.jsx';
import BigButton from './ui/BigButton.jsx';
import Card from './ui/Card.jsx';
import MicButton from './ui/MicButton.jsx';
import VerdictBanner from './ui/VerdictBanner.jsx';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ModeAScreen({ lang, t, onBack, onToggleLang, audioPlayer }) {
  const [sessionId, setSessionId] = useState(null);
  const [turnState, setTurnState] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const fileInputRef = useRef(null);
  const recorder = useVoiceRecorder({ lang });

  async function submitTurn({ blob = null, mimeType = '', transcriptFallback = '', imageFile = null }) {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await sendModeATurn({
        sessionId,
        lang,
        audioBlob: blob,
        audioMimeType: mimeType,
        imageFile,
        transcriptFallback,
      });

      if (res.status === 'NEED_CLIENT_STT') {
        setErrorMsg(res.spokenText || t.needClientStt);
        audioPlayer.speakFallback(res.spokenText || t.needClientStt, lang);
        return;
      }

      setSessionId(res.sessionId);
      setTurnState(res);
      setSelectedImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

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
      await submitTurn({ blob, mimeType, transcriptFallback, imageFile: selectedImage });
      return;
    }
    await recorder.startRecording();
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg(t.modeA.imageTooLarge);
      return;
    }
    setErrorMsg(null);
    setSelectedImage(file);
  }

  function handleReset() {
    audioPlayer.stop();
    setSessionId(null);
    setTurnState(null);
    setSelectedImage(null);
    setErrorMsg(null);
  }

  const isFinal = turnState?.phase === 'FINAL_VERDICT';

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
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-3xl font-extrabold text-ink">{t.modes.A.title}</h2>
            {turnState?.phase === 'CLARIFY' && (
              <Badge variant="primary">
                {t.modeA.questionProgress} {turnState.turnCount} {t.modeA.of} {turnState.maxClarifyingQuestions}
              </Badge>
            )}
          </div>

          {!turnState && (
            <Card>
              <p className="text-xl text-ink leading-relaxed">{t.modeA.prompt}</p>
            </Card>
          )}

          {turnState?.userTranscript && (
            <Card className="bg-surface-alt">
              <p className="text-xl text-ink italic">“{turnState.userTranscript}”</p>
            </Card>
          )}

          {turnState?.phase === 'CLARIFY' && (
            <Card className="border-primary/40 bg-primary-soft">
              <p className="text-2xl font-bold text-ink leading-snug">{turnState.spokenText}</p>
            </Card>
          )}

          {isFinal && (
            <VerdictBanner
              verdict={turnState.verdict}
              reason={turnState.reason}
              nextStep={turnState.nextStep}
              labels={t.modeA}
            />
          )}

          {errorMsg && (
            <Card className="bg-scam-bg border-scam">
              <p role="alert" className="text-xl font-bold text-scam text-center">
                {errorMsg}
              </p>
            </Card>
          )}
        </div>

        {!isFinal ? (
          <div className="flex flex-col gap-4 mt-auto">
            <div className="w-full flex flex-col gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                id="mode-a-screenshot"
              />
              <label
                htmlFor="mode-a-screenshot"
                className="w-full min-h-[56px] rounded-lg bg-surface hover:bg-surface-alt border-2 border-border text-ink font-bold text-xl px-5 py-3 flex items-center justify-center gap-3 cursor-pointer shadow-sm"
              >
                <Camera className="w-6 h-6 text-primary" aria-hidden="true" />
                <span>{t.modeA.uploadScreenshot}</span>
              </label>

              {selectedImage && (
                <Card className="border-safe bg-safe-bg flex items-center justify-between gap-3 py-3">
                  <span className="text-lg font-bold text-safe truncate">
                    {t.modeA.screenshotSelected}: {selectedImage.name}
                  </span>
                  <button
                    type="button"
                    aria-label={t.modeA.clearScreenshot}
                    onClick={() => {
                      setSelectedImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="min-w-[56px] min-h-[56px] rounded-md bg-surface border-2 border-border flex items-center justify-center text-ink shrink-0"
                  >
                    <X className="w-6 h-6" aria-hidden="true" />
                  </button>
                </Card>
              )}

              {selectedImage && !recorder.isRecording && (
                <BigButton
                  variant="primary"
                  disabled={isProcessing}
                  onClick={() => submitTurn({ imageFile: selectedImage })}
                >
                  {t.modes.A.title}
                </BigButton>
              )}
            </div>

            <MicButton
              isRecording={recorder.isRecording}
              isProcessing={isProcessing}
              isSpeaking={audioPlayer.isPlaying}
              micSupported={recorder.isSupported}
              micError={recorder.error}
              onMicClick={handleMicToggle}
              onReplay={audioPlayer.replay}
              hasReplay={audioPlayer.hasReplay}
              showYesNo={turnState?.phase === 'CLARIFY'}
              onSendText={(text) =>
                submitTurn({ transcriptFallback: text, imageFile: selectedImage })
              }
              t={t}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-3 mt-auto">
            <BigButton variant="secondary" onClick={audioPlayer.replay} disabled={!audioPlayer.hasReplay}>
              {t.replay}
            </BigButton>
            <BigButton variant="primary" onClick={handleReset}>
              <RefreshCw className="w-5 h-5" aria-hidden="true" />
              <span>{t.tryAgain}</span>
            </BigButton>
          </div>
        )}
      </main>
    </div>
  );
}
