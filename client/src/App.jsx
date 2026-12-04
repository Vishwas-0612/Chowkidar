import { useEffect, useState } from 'react';
import strings from './i18n/strings.json';
import { checkHealth } from './services/api.js';
import { useAudioUnlock } from './hooks/useAudioUnlock.js';
import { useAudioPlayer } from './hooks/useAudioPlayer.js';
import StartGate from './components/StartGate.jsx';
import LanguagePicker from './components/LanguagePicker.jsx';
import ModeSelector from './components/ModeSelector.jsx';
import ModeAScreen from './components/ModeAScreen.jsx';
import ModeBScreen from './components/ModeBScreen.jsx';
import ModeCScreen from './components/ModeCScreen.jsx';

export default function App() {
  const { audioUnlocked, unlockAudio } = useAudioUnlock();
  const audioPlayer = useAudioPlayer();

  const [lang, setLang] = useState(null);
  const [activeMode, setActiveMode] = useState(null);
  const [serverOk, setServerOk] = useState(null);

  const t = strings[lang || 'en'];

  useEffect(() => {
    checkHealth()
      .then((data) => setServerOk(Boolean(data?.ok)))
      .catch(() => setServerOk(false));
  }, []);

  if (!audioUnlocked) {
    return <StartGate onStart={unlockAudio} />;
  }

  if (!lang) {
    return <LanguagePicker onSelectLang={setLang} />;
  }

  function handleSelectMode(mode) {
    if (mode === 'B') {
      audioPlayer.playUrl(`/audio/${lang}/partB_urgent.mp3`, t.modeB.urgentPrompt, lang);
    }
    setActiveMode(mode);
  }

  if (activeMode === 'A') {
    return (
      <ModeAScreen
        lang={lang}
        t={t}
        onBack={() => setActiveMode(null)}
        audioPlayer={audioPlayer}
      />
    );
  }

  if (activeMode === 'B') {
    return (
      <ModeBScreen
        lang={lang}
        t={t}
        onBack={() => setActiveMode(null)}
        audioPlayer={audioPlayer}
      />
    );
  }

  if (activeMode === 'C') {
    return (
      <ModeCScreen
        lang={lang}
        t={t}
        onBack={() => setActiveMode(null)}
        audioPlayer={audioPlayer}
      />
    );
  }

  return (
    <ModeSelector
      lang={lang}
      t={t}
      serverOk={serverOk}
      onToggleLang={() => setLang(lang === 'en' ? 'hi' : 'en')}
      onSelectMode={handleSelectMode}
      audioPlayer={audioPlayer}
    />
  );
}
