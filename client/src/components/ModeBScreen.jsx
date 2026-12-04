import { useState } from 'react';
import { sendModeBTurn } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import MicButton from './MicButton.jsx';
import ReplayBar from './ReplayBar.jsx';
import ComplaintSummaryCard from './ComplaintSummaryCard.jsx';

export default function ModeBScreen({ lang, t, onBack, audioPlayer }) {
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
  const promptText = turnState?.spokenText || t.modeB.urgentPrompt;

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

        <a
          href="tel:1930"
          className="min-h-[56px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xl flex items-center gap-2 shadow-lg"
        >
          <span aria-hidden="true">📞</span>
          <span>{t.modeB.call1930}</span>
        </a>
      </header>

      <section className="flex flex-col items-center gap-5 my-auto">
        {turnState && status !== 'COMPLETE' && (
          <span className="px-4 py-1.5 rounded-full bg-slate-800 text-slate-200 font-bold text-base">
            {t.modeB.slotProgress} {Math.min((turnState.completedCount || 0) + 1, turnState.totalSlots || 8)} {t.modeB.of} {turnState.totalSlots || 8}
          </span>
        )}

        {status !== 'COMPLETE' && (
          <div className="w-full rounded-2xl bg-slate-900 border-2 border-rose-500/60 p-5 text-xl font-semibold text-white leading-relaxed text-center">
            {promptText}
          </div>
        )}

        {errorMsg && (
          <p className="text-lg text-rose-400 font-semibold text-center">{errorMsg}</p>
        )}

        {status === 'CONFIRM_SCAMMER_PHONE' && (
          <div className="w-full rounded-2xl bg-slate-900 border-2 border-amber-400 p-5 flex flex-col items-center gap-4">
            <p className="text-xl font-bold text-amber-300 text-center">{t.modeB.confirmPhoneTitle}</p>
            <p className="text-3xl font-extrabold tracking-widest text-white">
              {turnState.candidatePhone}
            </p>
            <div className="w-full grid grid-cols-2 gap-4">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => submitTurn({ phoneConfirmed: 'true' })}
                className="min-h-[64px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xl"
              >
                {t.modeB.confirmYes}
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => submitTurn({ phoneConfirmed: 'false' })}
                className="min-h-[64px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xl"
              >
                {t.modeB.confirmReenter}
              </button>
            </div>
          </div>
        )}

        {status === 'COLLECTING' && (
          <div className="flex flex-col items-center gap-4 w-full">
            <MicButton
              isRecording={recorder.isRecording}
              isProcessing={isProcessing}
              onClick={handleMicToggle}
              tapLabel={t.micTapToSpeak}
              listeningLabel={t.micListening}
              processingLabel={t.micProcessing}
            />
            {turnState && (
              <button
                type="button"
                disabled={isProcessing || recorder.isRecording}
                onClick={() => submitTurn({ skipSlot: true })}
                className="min-h-[56px] px-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-lg"
              >
                {t.skip}
              </button>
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
      </section>

      <ReplayBar
        label={t.replay}
        onReplay={audioPlayer.replay}
        disabled={!audioPlayer.hasReplay}
      />
    </main>
  );
}
