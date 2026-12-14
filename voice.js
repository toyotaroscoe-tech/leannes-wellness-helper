(function () {
  const VOICE_PREF_KEY = 'wellness_coach_voice_uri_v4';
  let selectedVoice = null;
  let speaking = false;
  let sentenceQueue = [];
  let activeCallbacks = {};
  let safetyTimer = null;

  function scoreVoice(v) {
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase();
    let score = 0;

    if (lang === 'en-us') score += 50;
    else if (lang.startsWith('en')) score += 30;
    else score -= 100;

    // Heavily prioritize modern neural / natural / high-definition voices
    if (name.includes('natural')) score += 120;
    if (name.includes('neural')) score += 110;
    if (name.includes('aria') || name.includes('jenny') || name.includes('ava') || name.includes('emma')) score += 95;
    if (name.includes('google us english')) score += 85;
    if (name.includes('samantha') || name.includes('allison') || name.includes('susan') || name.includes('karen')) score += 75;
    if (name.includes('microsoft')) score += 20;

    // Penalize older robotic SAPI5 / eSpeak voices
    if (name.includes('david') || name.includes('mark') || name.includes('zira') || name.includes('espeak') || name.includes('desktop')) {
      score -= 40;
    }

    return score;
  }

  function getSortedVoices() {
    if (!('speechSynthesis' in window)) return [];
    const voices = window.speechSynthesis.getVoices();
    return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  }

  function pickBestVoice() {
    const sorted = getSortedVoices();
    if (!sorted.length) return null;

    const savedUri = localStorage.getItem(VOICE_PREF_KEY);
    if (savedUri) {
      const exact = sorted.find((v) => v.voiceURI === savedUri);
      if (exact) {
        selectedVoice = exact;
        return exact;
      }
    }

    selectedVoice = sorted[0];
    return selectedVoice;
  }

  if ('speechSynthesis' in window) {
    pickBestVoice();
    window.speechSynthesis.onvoiceschanged = () => {
      pickBestVoice();
    };
  }

  function clearSafety() {
    if (safetyTimer) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
  }

  function stop() {
    clearSafety();
    sentenceQueue = [];
    speaking = false;
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function splitIntoNaturalChunks(text) {
    // Split on sentence boundaries so speech flows naturally with pauses and never cuts off mid-paragraph
    const parts = text
      .replace(/([.!?])\s+/g, '$1|')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length ? parts : [text];
  }

  function speakNextChunk() {
    if (!sentenceQueue.length) {
      speaking = false;
      clearSafety();
      if (activeCallbacks.onEnd) activeCallbacks.onEnd();
      return;
    }

    const chunk = sentenceQueue.shift();
    const utterance = new SpeechSynthesisUtterance(chunk);
    const voice = selectedVoice || pickBestVoice();
    if (voice) utterance.voice = voice;

    // Natural conversational pacing and warmth
    utterance.rate = 0.94;
    utterance.pitch = 1.05;
    utterance.volume = 1.0;

    let done = false;
    const onChunkDone = () => {
      if (done) return;
      done = true;
      clearSafety();
      setTimeout(speakNextChunk, 110);
    };

    utterance.onend = onChunkDone;
    utterance.onerror = onChunkDone;

    safetyTimer = setTimeout(onChunkDone, Math.min(Math.max(chunk.length * 95, 2500), 14000));
    window.speechSynthesis.speak(utterance);
  }

  function speak(text, callbacks = {}) {
    const cleanText = String(text || '')
      .replace(/[*#_`~]/g, '')
      .replace(/•/g, ',')
      .replace(/—/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();

    stop();
    activeCallbacks = callbacks;

    if (!cleanText || !('speechSynthesis' in window)) {
      if (callbacks.onStart) callbacks.onStart();
      setTimeout(() => {
        if (callbacks.onEnd) callbacks.onEnd();
      }, 2200);
      return;
    }

    speaking = true;
    if (callbacks.onStart) callbacks.onStart();
    sentenceQueue = splitIntoNaturalChunks(cleanText);
    speakNextChunk();
  }

  window.CoachVoice = {
    speak,
    stop,
    isSpeaking: () => speaking,
    getVoices: getSortedVoices,
    getCurrentVoice: () => selectedVoice || pickBestVoice(),
    setVoiceByURI: (uri) => {
      localStorage.setItem(VOICE_PREF_KEY, uri);
      pickBestVoice();
    }
  };
})();
