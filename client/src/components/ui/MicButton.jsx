import { Keyboard, Loader2, Mic, RotateCcw, Send, Square, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import BigButton from './BigButton.jsx';
import StatusLine from './StatusLine.jsx';

export default function MicButton({
  isRecording,
  isProcessing,
  isSpeaking,
  micSupported = true,
  micError = null,
  onMicClick,
  onReplay,
  hasReplay = false,
  onSendText,
  showYesNo = false,
  t,
  idleLabel,
}) {
  const [showFallback, setShowFallback] = useState(false);
  const [textValue, setTextValue] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!isRecording) {
      setElapsedSec(0);
      return undefined;
    }
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    if (micError || !micSupported) {
      setShowFallback(true);
    }
  }, [micError, micSupported]);

  const statusText = isProcessing
    ? t.micProcessing
    : isRecording
      ? `${t.micListening} (${elapsedSec}s)`
      : isSpeaking
        ? t.micSpeaking
        : idleLabel || t.micTapToSpeak;

  function handleTextSubmit(e) {
    e.preventDefault();
    const trimmed = textValue.trim();
    if (!trimmed || isProcessing) return;
    onSendText?.(trimmed);
    setTextValue('');
  }

  return (
    <div className="w-full flex flex-col items-center gap-4 pt-2">
      <div className="relative flex items-center justify-center">
        {isRecording && (
          <span
            aria-hidden="true"
            className="absolute w-28 h-28 rounded-full bg-urgent/30 animate-mic-ring"
          />
        )}
        <button
          type="button"
          disabled={isProcessing}
          onClick={onMicClick}
          aria-label={statusText}
          className={`relative z-10 w-28 h-28 min-w-[104px] min-h-[104px] rounded-full shadow-lg flex items-center justify-center transition duration-150 active:scale-95 ${
            isProcessing
              ? 'bg-surface-alt text-ink-muted border-2 border-border cursor-wait'
              : isRecording
                ? 'bg-urgent text-white border-4 border-white/60'
                : isSpeaking
                  ? 'bg-primary-soft text-primary border-4 border-primary'
                  : 'bg-primary hover:bg-primary-hover text-primary-ink'
          }`}
        >
          {isProcessing ? (
            <Loader2 className="w-12 h-12 animate-spin" aria-hidden="true" />
          ) : isRecording ? (
            <Square className="w-10 h-10 fill-current" aria-hidden="true" />
          ) : isSpeaking ? (
            <Volume2 className="w-12 h-12" aria-hidden="true" />
          ) : (
            <Mic className="w-12 h-12" aria-hidden="true" />
          )}
        </button>
      </div>

      <StatusLine>{statusText}</StatusLine>

      <div className="w-full grid grid-cols-2 gap-3">
        <BigButton
          variant="secondary"
          onClick={onReplay}
          disabled={!hasReplay}
          className="text-lg"
        >
          <RotateCcw className="w-5 h-5" aria-hidden="true" />
          <span>{t.replay}</span>
        </BigButton>

        <BigButton
          variant="secondary"
          onClick={() => setShowFallback((v) => !v)}
          className="text-lg"
        >
          <Keyboard className="w-5 h-5" aria-hidden="true" />
          <span>{t.micFallbackToggle}</span>
        </BigButton>
      </div>

      {showFallback && onSendText && (
        <div className="w-full rounded-lg bg-surface border-2 border-border p-4 flex flex-col gap-3">
          {(micError || !micSupported) && (
            <p className="text-lg font-semibold text-urgent">{t.micDeniedNotice}</p>
          )}

          {showYesNo && (
            <div className="grid grid-cols-2 gap-3">
              <BigButton
                variant="primary"
                disabled={isProcessing}
                onClick={() => onSendText(t.yesLabel)}
              >
                {t.yesLabel}
              </BigButton>
              <BigButton
                variant="secondary"
                disabled={isProcessing}
                onClick={() => onSendText(t.noLabel)}
              >
                {t.noLabel}
              </BigButton>
            </div>
          )}

          <form onSubmit={handleTextSubmit} className="flex flex-col gap-3">
            <input
              type="text"
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              placeholder={t.textInputPlaceholder}
              aria-label={t.textInputPlaceholder}
              className="w-full min-h-[56px] rounded-md bg-bg border-2 border-border px-4 text-xl text-ink placeholder:text-ink-muted"
            />
            <BigButton type="submit" variant="primary" disabled={isProcessing || !textValue.trim()}>
              <Send className="w-5 h-5" aria-hidden="true" />
              <span>{t.sendText}</span>
            </BigButton>
          </form>
        </div>
      )}
    </div>
  );
}
