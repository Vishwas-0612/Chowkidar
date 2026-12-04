import { useRef, useState } from 'react';
import { sendModeATurn } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import MicButton from './MicButton.jsx';
import ReplayBar from './ReplayBar.jsx';
import VerdictBanner from './VerdictBanner.jsx';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ModeAScreen({ lang, t, onBack, audioPlayer }) {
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
    <main className="min-h-screen flex flex-col justify-between p-6 bg-slate-950 text-white max-w-lg mx-auto gap-5">
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            audioPlayer.stop();
            onBack();
          }}
          className="min-h-[56px] px-5 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-xl"
        >
          ← {t.back}
        </button>
        {turnState?.phase === 'CLARIFY' && (
          <span className="px-4 py-2 rounded-full bg-amber-400 text-slate-950 font-bold text-base">
            {t.modeA.questionProgress} {turnState.turnCount} {t.modeA.of} {turnState.maxClarifyingQuestions}
          </span>
        )}
      </header>

      <section className="flex flex-col items-center gap-5 my-auto">
        <h2 className="text-3xl font-extrabold text-center">{t.modes.A.title}</h2>

        {!turnState && (
          <p className="text-xl text-slate-300 text-center leading-relaxed">{t.modeA.prompt}</p>
        )}

        {turnState?.userTranscript && (
          <div className="w-full rounded-xl bg-slate-900 border border-slate-800 p-4 text-lg text-slate-300">
            “{turnState.userTranscript}”
          </div>
        )}

        {turnState?.phase === 'CLARIFY' && (
          <div className="w-full rounded-2xl bg-slate-800 border border-amber-400/50 p-5 text-xl font-semibold text-white leading-relaxed">
            {turnState.spokenText}
          </div>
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
          <p className="text-lg text-rose-400 font-semibold text-center">{errorMsg}</p>
        )}

        {!isFinal ? (
          <div className="flex flex-col items-center gap-5 w-full">
            <MicButton
              isRecording={recorder.isRecording}
              isProcessing={isProcessing}
              onClick={handleMicToggle}
              tapLabel={t.micTapToSpeak}
              listeningLabel={t.micListening}
              processingLabel={t.micProcessing}
            />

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
                className="w-full min-h-[56px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xl px-5 py-3 flex items-center justify-center gap-3 cursor-pointer"
              >
                <span aria-hidden="true">🖼️</span>
                <span>{t.modeA.uploadScreenshot}</span>
              </label>

              {selectedImage && (
                <div className="flex items-center justify-between gap-3 bg-slate-900 border border-emerald-500/50 rounded-xl p-3">
                  <span className="text-base text-emerald-300 truncate">
                    ✓ {t.modeA.screenshotSelected}: {selectedImage.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedImage(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="min-h-[56px] px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-base font-bold"
                  >
                    {t.modeA.clearScreenshot}
                  </button>
                </div>
              )}

              {selectedImage && !recorder.isRecording && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => submitTurn({ imageFile: selectedImage })}
                  className="w-full min-h-[56px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xl"
                >
                  {t.modes.A.title}
                </button>
              )}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleReset}
            className="w-full min-h-[56px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xl px-6 py-3"
          >
            {t.tryAgain}
          </button>
        )}
      </section>

      <ReplayBar
        label={t.replay}
        onReplay={audioPlayer.replay}
        disabled={!audioPlayer.hasReplay}
      />
    </main>
  );
}
