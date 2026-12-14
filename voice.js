(function () {
  const VOICE_PREF_KEY = 'wellness_coach_voice_uri';
  let selectedVoice = null;
  let speaking = false;

  function rankVoice(v) {
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase();
    let score = 0;
    if (lang.startsWith('en-us')) score += 40;
    else if (lang.startsWith('en')) score += 25;
    if (v.localService) score += 20;
    if (name.includes('natural') || name.includes('neural') || name.includes('aria') || name.includes('jenny')) score += 35;
    if (name.includes('samantha') || name.includes('google us english') || name.includes('zira') || name.includes('ava')) score += 25;
    if (name.includes('female') || name.includes('woman')) score += 10;
    return score;
  }

  function pickBestVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;

    const savedUri = localStorage.getItem(VOICE_PREF_KEY);
    if (savedUri) {
      const exact = voices.find((v) => v.voiceURI === savedUri);
      if (exact) {
        selectedVoice = exact;
        return exact;
      }
    }

    const sorted = [...voices].sort((a, b) => rankVoice(b) - rankVoice(a));
    selectedVoice = sorted[0] || null;
    return selectedVoice;
  }

  if ('speechSynthesis' in window) {
    pickBestVoice();
    window.speechSynthesis.onvoiceschanged = () => {
      pickBestVoice();
    };
  }

  function stop() {
    speaking = false;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  function speak(text, callbacks = {}) {
    const cleanText = String(text || '')
      .replace(/[*#_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanText || !('speechSynthesis' in window)) {
      if (callbacks.onStart) callbacks.onStart();
      const fallbackMs = Math.min(Math.max(cleanText.length * 45, 1800), 7000);
      setTimeout(() => {
        if (callbacks.onEnd) callbacks.onEnd();
      }, fallbackMs);
      return;
    }

    stop();

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voice = selectedVoice || pickBestVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = 0.96;
    utterance.pitch = 1.02;
    utterance.volume = 1.0;

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      speaking = false;
      if (callbacks.onEnd) callbacks.onEnd();
    };

    utterance.onstart = () => {
      speaking = true;
      if (callbacks.onStart) callbacks.onStart();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    // Safety timer in case mobile Safari/Chrome drops onend
    const maxDuration = Math.min(Math.max(cleanText.length * 85, 3000), 22000);
    setTimeout(finish, maxDuration);

    window.speechSynthesis.speak(utterance);
  }

  window.CoachVoice = {
    speak,
    stop,
    isSpeaking: () => speaking,
    getVoices: () => ('speechSynthesis' in window ? window.speechSynthesis.getVoices() : []),
    setVoiceByURI: (uri) => {
      localStorage.setItem(VOICE_PREF_KEY, uri);
      pickBestVoice();
    }
  };
})();
