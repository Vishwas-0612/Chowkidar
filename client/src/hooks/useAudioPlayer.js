import { useCallback, useRef, useState } from 'react';

export function useAudioPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasReplay, setHasReplay] = useState(false);

  const audioRef = useRef(null);
  const lastPayloadRef = useRef(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }, []);

  const speakFallback = useCallback((text, lang = 'en') => {
    if (!text || !('speechSynthesis' in window)) {
      setIsPlaying(false);
      return;
    }
    try {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.95;
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);
      setIsPlaying(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsPlaying(false);
    }
  }, []);

  const playUrl = useCallback(
    (url, fallbackText = '', lang = 'en') => {
      stop();
      lastPayloadRef.current = { type: 'url', url, text: fallbackText, lang };
      setHasReplay(true);

      try {
        const audio = new Audio(url);
        audioRef.current = audio;
        setIsPlaying(true);
        audio.onended = () => setIsPlaying(false);
        audio.onerror = () => speakFallback(fallbackText, lang);
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => speakFallback(fallbackText, lang));
        }
      } catch {
        speakFallback(fallbackText, lang);
      }
    },
    [speakFallback, stop],
  );

  const playTurnAudio = useCallback(
    ({ audioBase64, audioMimeType = 'audio/mpeg', spokenText, lang = 'en', ttsFallback = false }) => {
      stop();
      lastPayloadRef.current = {
        type: 'turn',
        audioBase64,
        audioMimeType,
        text: spokenText,
        lang,
        ttsFallback,
      };
      setHasReplay(Boolean(audioBase64 || spokenText));

      if (audioBase64 && !ttsFallback) {
        try {
          const audio = new Audio(`data:${audioMimeType};base64,${audioBase64}`);
          audioRef.current = audio;
          setIsPlaying(true);
          audio.onended = () => setIsPlaying(false);
          audio.onerror = () => speakFallback(spokenText, lang);
          const playPromise = audio.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => speakFallback(spokenText, lang));
          }
          return;
        } catch {
          // Fall through to speechSynthesis
        }
      }

      speakFallback(spokenText, lang);
    },
    [speakFallback, stop],
  );

  const replay = useCallback(() => {
    const last = lastPayloadRef.current;
    if (!last) return;
    if (last.type === 'url') {
      playUrl(last.url, last.text, last.lang);
    } else {
      playTurnAudio({
        audioBase64: last.audioBase64,
        audioMimeType: last.audioMimeType,
        spokenText: last.text,
        lang: last.lang,
        ttsFallback: last.ttsFallback,
      });
    }
  }, [playTurnAudio, playUrl]);

  return {
    isPlaying,
    hasReplay,
    playUrl,
    playTurnAudio,
    speakFallback,
    replay,
    stop,
  };
}
