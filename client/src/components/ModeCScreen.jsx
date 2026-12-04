import { AlertTriangle, CheckCircle2, PhoneIncoming, PhoneOff, Target } from 'lucide-react';
import { useState } from 'react';
import { sendModeCTurn, startModeC } from '../services/api.js';
import { useVoiceRecorder } from '../hooks/useVoiceRecorder.js';
import AppHeader from './ui/AppHeader.jsx';
import Badge from './ui/Badge.jsx';
import BigButton from './ui/BigButton.jsx';
import Card from './ui/Card.jsx';
import MicButton from './ui/MicButton.jsx';
import PracticeRibbon from './ui/PracticeRibbon.jsx';

const SCENARIO_IDS = ['FAKE_KYC', 'COURIER_CUSTOMS', 'DIGITAL_ARREST'];

export default function ModeCScreen({ lang, t, onBack, onToggleLang, audioPlayer }) {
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

  async function submitReply({ blob = null, mimeType = '', transcriptFallback = '' }) {
    setIsProcessing(true);
    setErrorMsg(null);
    try {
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
  }

  async function handleMicToggle() {
    if (recorder.isRecording) {
      const { blob, mimeType, transcriptFallback } = await recorder.stopRecording();
      await submitReply({ blob, mimeType, transcriptFallback });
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

      <main className="w-full max-w-app mx-auto flex-1 flex flex-col gap-5 py-4">
        <PracticeRibbon label={t.modeC.practiceBanner} />

        {!drillState && (
          <div className="flex flex-col gap-4 my-auto">
            <h2 className="text-3xl font-extrabold text-ink text-center">
              {t.modeC.chooseScenario}
            </h2>
            {SCENARIO_IDS.map((id) => (
              <BigButton
                key={id}
                variant="secondary"
                disabled={isProcessing}
                onClick={() => handleStartScenario(id)}
                className="justify-start text-left px-5 py-4 min-h-[76px]"
              >
                <Target className="w-7 h-7 text-practice shrink-0" aria-hidden="true" />
                <span>{t.modeC.scenarios[id]}</span>
              </BigButton>
            ))}
          </div>
        )}

        {drillState && !isDebrief && (
          <div className="flex-1 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-4">
              <div className="flex justify-center">
                <Badge variant="practice">
                  {t.modeC.turnLabel} {(drillState.turnIndex || 0) + 1} {t.modeC.of}{' '}
                  {drillState.totalTurns || 3}
                </Badge>
              </div>

              <Card className="border-practice/40 flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-full bg-practice-soft text-practice flex items-center justify-center shrink-0">
                    <PhoneIncoming className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <span className="text-lg font-extrabold text-practice uppercase tracking-wide">
                    {t.modeC.callerLabel}
                  </span>
                </div>
                <p className="text-2xl font-bold text-ink leading-snug">{drillState.spokenText}</p>
              </Card>

              {errorMsg && (
                <Card className="bg-scam-bg border-scam">
                  <p role="alert" className="text-xl font-bold text-scam text-center">
                    {errorMsg}
                  </p>
                </Card>
              )}
            </div>

            <div className="flex flex-col gap-4 mt-auto">
              <BigButton
                variant="danger"
                disabled={isProcessing || recorder.isRecording}
                onClick={() =>
                  submitReply({
                    transcriptFallback:
                      lang === 'hi'
                        ? 'नहीं, मैं फोन काट रहा हूँ।'
                        : 'No, I am hanging up now.',
                  })
                }
              >
                <PhoneOff className="w-6 h-6" aria-hidden="true" />
                <span>{t.modeC.hangUpBtn}</span>
              </BigButton>

              <MicButton
                isRecording={recorder.isRecording}
                isProcessing={isProcessing}
                isSpeaking={audioPlayer.isPlaying}
                micSupported={recorder.isSupported}
                micError={recorder.error}
                onMicClick={handleMicToggle}
                onReplay={audioPlayer.replay}
                hasReplay={audioPlayer.hasReplay}
                idleLabel={t.modeC.sayNoBtn}
                onSendText={(text) => submitReply({ transcriptFallback: text })}
                t={t}
              />
            </div>
          </div>
        )}

        {isDebrief && drillState.debrief && (
          <div className="flex flex-col gap-4">
            <Card className="border-safe bg-safe-bg">
              <h2 className="text-2xl font-extrabold text-safe">
                {t.modeC.outcomes[drillState.debrief.outcome] || t.modeC.debriefTitle}
              </h2>
              <p className="text-xl text-ink leading-relaxed mt-2">
                {drillState.debrief.spokenText}
              </p>
            </Card>

            {drillState.debrief.resistedPhrases?.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xl font-extrabold text-safe">{t.modeC.resistedLabel}</h3>
                {drillState.debrief.resistedPhrases.map((phrase, idx) => (
                  <Card key={idx} className="border-safe/40 flex items-start gap-3">
                    <CheckCircle2 className="w-7 h-7 text-safe shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-xl font-semibold text-ink">{phrase}</p>
                  </Card>
                ))}
              </div>
            )}

            {drillState.debrief.missedPhrases?.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xl font-extrabold text-unsure-ink">{t.modeC.watchOutLabel}</h3>
                {drillState.debrief.missedPhrases.map((phrase, idx) => {
                  const tag = drillState.debrief.missedTags?.[idx];
                  const nextTip = tag ? t.modeC.warningNextSteps?.[tag] : null;
                  return (
                    <Card key={idx} className="border-unsure-ink bg-unsure-bg flex items-start gap-3">
                      <AlertTriangle
                        className="w-7 h-7 text-unsure-ink shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="flex flex-col gap-1">
                        <p className="text-xl font-bold text-ink">{phrase}</p>
                        {nextTip && <p className="text-lg text-ink-muted">{nextTip}</p>}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col gap-3 pt-2">
              <BigButton
                variant="secondary"
                onClick={audioPlayer.replay}
                disabled={!audioPlayer.hasReplay}
              >
                {t.replay}
              </BigButton>
              <BigButton variant="primary" onClick={handleReset}>
                {t.startOver}
              </BigButton>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
