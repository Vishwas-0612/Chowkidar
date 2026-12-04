import { useCallback, useState } from 'react';

export function useAudioUnlock() {
  const [audioUnlocked, setAudioUnlocked] = useState(false);

  const unlockAudio = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }
    } catch {
      // Best-effort unlock on first user gesture
    }
    setAudioUnlocked(true);
  }, []);

  return { audioUnlocked, unlockAudio };
}
