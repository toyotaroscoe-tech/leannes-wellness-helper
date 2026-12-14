(function () {
  const VOICE_PREF_KEY = 'wellness_coach_voice_uri_v7';
  const SPEED_PREF_KEY = 'wellness_coach_voice_rate_v7';
  let selectedVoice = null;
  let speaking = false;
  let sentenceQueue = [];
  let activeCallbacks = {};
  let safetyTimer = null;
  let audioCtx = null;

  function scoreVoice(v) {
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase();
    let score = 0;

    if (lang === 'en-us') score += 50;
    else if (lang.startsWith('en')) score += 30;
    else score -= 100;

    // Prioritize natural neural voices first
    if (name.includes('natural')) score += 160;
    if (name.includes('neural')) score += 150;
    if (name.includes('aria') || name.includes('jenny') || name.includes('ava') || name.includes('emma') || name.includes('sonia')) score += 130;
    if (name.includes('samantha') || name.includes('allison') || name.includes('susan') || name.includes('karen')) score += 100;

    // Chrome's built-in "Google US English" sounds robotic/tinny when slowed down; keep below neural voices
    if (name.includes('google us english')) score += 45;
    if (name.includes('microsoft')) score += 25;

    if (name.includes('david') || name.includes('mark') || name.includes('zira') || name.includes('espeak') || name.includes('desktop')) {
      score -= 60;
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

  // Gentle Web Audio chime cue for step transitions so audio feels polished even on systems without neural TTS
  function playSoftChime(type = 'step') {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes = type === 'done' ? [523.25, 659.25, 783.99] : [523.25, 659.25];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        gain.gain.setValueAtTime(0.0001, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.055, now + i * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.38);
      });
    } catch (_) {}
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

    // Keep rate at 1.00 and pitch at 1.00 so Chrome's vocoder doesn't create metallic/robotic artifacts
    const savedRate = parseFloat(localStorage.getItem(SPEED_PREF_KEY) || '1.0');
    utterance.rate = Number.isFinite(savedRate) ? savedRate : 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    let done = false;
    const onChunkDone = () => {
      if (done) return;
      done = true;
      clearSafety();
      setTimeout(speakNextChunk, 90);
    };

    utterance.onend = onChunkDone;
    utterance.onerror = onChunkDone;

    safetyTimer = setTimeout(onChunkDone, Math.min(Math.max(chunk.length * 90, 2500), 14000));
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
    playSoftChime,
    isSpeaking: () => speaking,
    getVoices: getSortedVoices,
    getCurrentVoice: () => selectedVoice || pickBestVoice(),
    setVoiceByURI: (uri) => {
      localStorage.setItem(VOICE_PREF_KEY, uri);
      pickBestVoice();
    },
    setRate: (rate) => {
      localStorage.setItem(SPEED_PREF_KEY, String(rate));
    }
  };
})();
