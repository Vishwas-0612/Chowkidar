import { useState } from 'react';
import { sendModeCTurn, startModeC } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import MicButton from './MicButton.jsx';
import ReplayBar from './ReplayBar.jsx';

const SCENARIO_IDS = ['FAKE_KYC', 'COURIER_CUSTOMS', 'DIGITAL_ARREST'];

export default function ModeCScreen({ lang, t, onBack, audioPlayer }) {
  const [sessionId, setSessionId] = useState(null);
  const [drillState, setDrillState] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const recorder = useVoiceRecorder({ lang });

  async function handleStartScenario(scenarioId) {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await startModeC({ lang, scenarioId });
      setSessionId(res.sessionId);
      setDrillState({ ...res, status: 'IN_PROGRESS' });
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
      setIsProcessing(true);
      setErrorMsg(null);
      try {
        const { blob, mimeType, transcriptFallback } = await recorder.stopRecording();
        const res = await sendModeCTurn({
          sessionId,
          lang,
          audioBlob: blob,
          audioMimeType: mimeType,
          transcriptFallback,
        });

        if (res.status === 'NEED_CLIENT_STT') {
          setErrorMsg(res.spokenText || t.needClientStt);
          audioPlayer.speakFallback(res.spokenText || t.needClientStt, lang);
          return;
        }

        setDrillState(res);
        const spoken = res.status === 'DEBRIEF' ? res.debrief?.spokenText : res.spokenText;
        audioPlayer.playTurnAudio({
          audioBase64: res.audioBase64,
          audioMimeType: res.audioMimeType,
          spokenText: spoken,
          lang,
          ttsFallback: res.ttsFallback,
        });
      } catch {
        setErrorMsg(t.needClientStt);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    await recorder.startRecording();
  }

  function handleReset() {
    audioPlayer.stop();
    setSessionId(null);
    setDrillState(null);
    setErrorMsg(null);
  }

  const isDebrief = drillState?.status === 'DEBRIEF';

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

        <span className="px-4 py-2 rounded-full bg-amber-400 text-slate-950 font-extrabold text-base">
          {t.modeC.practiceBanner}
        </span>
      </header>

      <section className="flex flex-col items-center gap-5 my-auto">
        {!drillState && (
          <div className="w-full flex flex-col gap-4">
            <h2 className="text-2xl font-extrabold text-center">{t.modeC.chooseScenario}</h2>
            {SCENARIO_IDS.map((id) => (
              <button
                key={id}
                type="button"
                disabled={isProcessing}
                onClick={() => handleStartScenario(id)}
                className="w-full min-h-[72px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-2xl p-5 text-left shadow-lg transition"
              >
                🎧 {t.modeC.scenarios[id]}
              </button>
            ))}
          </div>
        )}

        {drillState && !isDebrief && (
          <>
            <span className="px-4 py-1.5 rounded-full bg-slate-800 text-slate-200 font-bold text-base">
              {t.modeC.turnLabel} {(drillState.turnIndex || 0) + 1} {t.modeC.of} {drillState.totalTurns || 3}
            </span>

            <div className="w-full rounded-2xl bg-slate-900 border-2 border-sky-400/60 p-5 text-xl font-semibold text-white leading-relaxed">
              {drillState.spokenText}
            </div>

            {errorMsg && (
              <p className="text-lg text-rose-400 font-semibold text-center">{errorMsg}</p>
            )}

            <MicButton
              isRecording={recorder.isRecording}
              isProcessing={isProcessing}
              onClick={handleMicToggle}
              tapLabel={t.micTapToSpeak}
              listeningLabel={t.micListening}
              processingLabel={t.micProcessing}
            />
          </>
        )}

        {isDebrief && drillState.debrief && (
          <div className="w-full flex flex-col gap-4">
            <div className="w-full rounded-2xl bg-slate-900 border-2 border-emerald-400 p-5 flex flex-col gap-4">
              <h2 className="text-2xl font-extrabold text-emerald-300">
                {t.modeC.outcomes[drillState.debrief.outcome] || t.modeC.debriefTitle}
              </h2>

              <p className="text-xl leading-relaxed text-white">
                {drillState.debrief.spokenText}
              </p>

              {drillState.debrief.resistedPhrases?.length > 0 && (
                <div className="bg-emerald-950/70 rounded-xl p-4">
                  <p className="text-lg font-bold text-emerald-300">{t.modeC.resistedLabel}</p>
                  <ul className="list-disc list-inside text-lg text-white mt-1">
                    {drillState.debrief.resistedPhrases.map((phrase, idx) => (
                      <li key={idx}>{phrase}</li>
                    ))}
                  </ul>
                </div>
              )}

              {drillState.debrief.missedPhrases?.length > 0 && (
                <div className="bg-amber-950/70 rounded-xl p-4">
                  <p className="text-lg font-bold text-amber-300">{t.modeC.watchOutLabel}</p>
                  <ul className="list-disc list-inside text-lg text-white mt-1">
                    {drillState.debrief.missedPhrases.map((phrase, idx) => (
                      <li key={idx}>{phrase}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="w-full min-h-[56px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xl"
            >
              {t.startOver}
            </button>
          </div>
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
