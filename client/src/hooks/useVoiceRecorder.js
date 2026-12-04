import { useCallback, useRef, useState } from 'react';

function pickSupportedMimeType() {
  if (typeof MediaRecorder === 'undefined') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

export function useVoiceRecorder({ lang = 'en' } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState(null);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const mimeTypeRef = useRef('');
  const recognitionRef = useRef(null);
  const transcriptRef = useRef('');

  const isSupported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const startRecording = useCallback(async () => {
    setError(null);
    transcriptRef.current = '';
    chunksRef.current = [];

    if (!isSupported) {
      setError('Microphone recording is not supported in this browser.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickSupportedMimeType();
      mimeTypeRef.current = mimeType || 'audio/webm';

      const options = mimeType ? { mimeType } : undefined;
      const recorder = new MediaRecorder(stream, options);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          rec.onresult = (e) => {
            const text = e.results?.[0]?.[0]?.transcript || '';
            if (text) {
              transcriptRef.current = `${transcriptRef.current} ${text}`.trim();
            }
          };
          rec.onerror = () => {};
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // SpeechRecognition fallback is optional
        }
      }

      recorder.start(250);
      setIsRecording(true);
      return true;
    } catch (err) {
      setError(err?.message || 'Could not access microphone.');
      setIsRecording(false);
      return false;
    }
  }, [isSupported, lang]);

  const stopRecording = useCallback(() => {
    return new Promise((resolve) => {
      const recorder = recorderRef.current;
      if (!recorder || recorder.state === 'inactive') {
        setIsRecording(false);
        resolve({
          blob: null,
          mimeType: mimeTypeRef.current,
          transcriptFallback: transcriptRef.current,
        });
        return;
      }

      recorder.onstop = () => {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
          recognitionRef.current = null;
        }

        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        const actualMime = recorder.mimeType || mimeTypeRef.current || 'audio/webm';
        const blob = chunksRef.current.length
          ? new Blob(chunksRef.current, { type: actualMime })
          : null;

        setIsRecording(false);
        resolve({
          blob,
          mimeType: actualMime,
          transcriptFallback: transcriptRef.current,
        });
      };

      recorder.stop();
    });
  }, []);

  return {
    isRecording,
    isSupported,
    error,
    startRecording,
    stopRecording,
  };
}
