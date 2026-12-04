import { useCallback, useEffect, useState } from 'react';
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

const LANG_STORAGE_KEY = 'chaowkidar_lang';

export default function App() {
  const { audioUnlocked, unlockAudio } = useAudioUnlock();
  const audioPlayer = useAudioPlayer();

  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'hi' || saved === 'en' ? saved : null;
    } catch {
      return null;
    }
  });
  const [activeMode, setActiveMode] = useState(null);
  const [serverOk, setServerOk] = useState(null);

  const t = strings[lang || 'en'];

  useEffect(() => {
    document.documentElement.lang = lang || 'en';
  }, [lang]);

  const fetchHealth = useCallback(() => {
    setServerOk(null);
    checkHealth()
      .then((data) => setServerOk(Boolean(data?.ok)))
      .catch(() => setServerOk(false));
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  function selectLanguage(code) {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {
      // ignore storage errors
    }
    setLang(code);
  }

  function toggleLanguage() {
    selectLanguage(lang === 'en' ? 'hi' : 'en');
  }

  if (!audioUnlocked) {
    return <StartGate onStart={unlockAudio} />;
  }

  if (!lang) {
    return (
      <LanguagePicker
        onSelectLang={selectLanguage}
        onSpeak={(text, code) => audioPlayer.speakFallback(text, code)}
      />
    );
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
        onToggleLang={toggleLanguage}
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
        onToggleLang={toggleLanguage}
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
        onToggleLang={toggleLanguage}
        audioPlayer={audioPlayer}
      />
    );
  }

  return (
    <ModeSelector
      lang={lang}
      t={t}
      serverOk={serverOk}
      onRetryHealth={fetchHealth}
      onToggleLang={toggleLanguage}
      onSelectMode={handleSelectMode}
      audioPlayer={audioPlayer}
    />
  );
}
