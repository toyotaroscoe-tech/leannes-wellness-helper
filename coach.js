(function () {
  'use strict';

  const STORAGE_KEYS = {
    CUSTOM_ROUTINES: 'wellness_coach_custom_routines_v1',
    SESSIONS: 'wellness_coach_sessions_v1',
    XMAS_SHOWN: 'wellness_coach_xmas_2026_shown',
    GEMINI_KEY: 'gemini_api_key',
    MAIN_DATA: 'leanne_wellness_data_v1',
    CHECKINS: 'wellness_checkins_v1'
  };

  const TEXT_MODELS = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-3.8-flash'
  ];

  const DEFAULT_ROUTINES = [
    {
      id: 'morning-wake',
      title: 'Gentle Morning Wake-Up',
      category: 'Mobility',
      steps: [
        { name: 'Shoulder & Arm Stretch', duration: 40, anim: 'shoulder', cue: 'Reach softly overhead and roll your shoulders away from your ears.' },
        { name: 'Seated Spinal Twist', duration: 45, anim: 'twist', cue: 'Sit tall, inhale to lengthen, and gently rotate side to side.' },
        { name: 'Side Bend Reach', duration: 45, anim: 'sidebend', cue: 'Reach one arm up and lean gently side to side without rushing.' },
        { name: 'Deep Belly Breathing', duration: 40, anim: 'breathe', cue: 'Inhale through your nose for four counts, exhale slowly for six.' }
      ]
    },
    {
      id: 'neck-desk-relief',
      title: 'Neck & Upper Back Relief',
      category: 'Tension Relief',
      steps: [
        { name: 'Gentle Neck Side Tilts', duration: 40, anim: 'neck', cue: 'Drop your right ear toward your right shoulder, breathe, then switch sides.' },
        { name: 'Slow Shoulder Rolls', duration: 40, anim: 'shoulder', cue: 'Roll both shoulders up, back, and down in smooth, unhurried circles.' },
        { name: 'Chest & Arm Opener', duration: 45, anim: 'wallpush', cue: 'Open your arms wide and lift your chest gently as you inhale.' },
        { name: 'Seated Cat-Cow Flow', duration: 45, anim: 'catcow', cue: 'Hands on knees: arch chest forward on inhale, round upper back on exhale.' }
      ]
    },
    {
      id: 'chair-strength',
      title: 'Low-Impact Chair & Balance',
      category: 'Strength',
      steps: [
        { name: 'Gentle Knee Lifts', duration: 45, anim: 'march', cue: 'Sit or stand tall and alternate lifting one knee at a time with control.' },
        { name: 'Chair Sit-to-Stand Squats', duration: 50, anim: 'march', cue: 'Press through your heels to stand tall, then lower slowly back down.' },
        { name: 'Heel & Toe Calf Raises', duration: 40, anim: 'calfraise', cue: 'Hold the chair back lightly and rock smoothly from heels to toes.' },
        { name: 'Standing Hip & Back Stretch', duration: 45, anim: 'hiprelease', cue: 'Soften your knees and hinge forward gently to stretch your back and hips.' },
        { name: 'Calming Reset Breath', duration: 35, anim: 'breathe', cue: 'Shake out your hands and take three slow, steady breaths.' }
      ]
    },
    {
      id: 'evening-winddown',
      title: 'Evening Tension Release',
      category: 'Recovery',
      steps: [
        { name: 'Chest & Arm Opener', duration: 45, anim: 'wallpush', cue: 'Open your arms wide and stretch through your chest and shoulders.' },
        { name: 'Gentle Cat-Cow Spine Flow', duration: 45, anim: 'catcow', cue: 'Inhale as you lift your chest, exhale as you gently round your spine.' },
        { name: '4-7-8 Relaxation Breathing', duration: 60, anim: 'breathe', cue: 'Breathe in quietly, pause briefly, and let a long, soft exhale melt tension.' }
      ]
    }
  ];

  const state = {
    activeRoutine: null,
    stepIndex: 0,
    secondsLeft: 0,
    isRunning: false,
    timerId: null,
    wakeLock: null,
    recognition: null,
    isListening: false,
    wakeWordEnabled: false,
    isSpeaking: false
  };

  function getCustomRoutines() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_ROUTINES);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomRoutine(routine) {
    const list = getCustomRoutines();
    list.push(routine);
    localStorage.setItem(STORAGE_KEYS.CUSTOM_ROUTINES, JSON.stringify(list));
    return getAllRoutines();
  }

  function getAllRoutines() {
    return [...DEFAULT_ROUTINES, ...getCustomRoutines()];
  }

  function buildWellnessSnapshot() {
    const parts = [];
    try {
      const rawMain = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
      if (rawMain) {
        const data = JSON.parse(rawMain);
        const today = new Date().toISOString().slice(0, 10);
        const logs = Array.isArray(data.logs) ? data.logs : [];
        const todayLog = logs.find((l) => String(l.date || '').startsWith(today)) || logs[0];
        if (todayLog) {
          const bits = [];
          if (todayLog.energy) bits.push(`energy ${todayLog.energy}/5`);
          if (todayLog.mood) bits.push(`mood: ${todayLog.mood}`);
          if (todayLog.sleep) bits.push(`sleep: ${todayLog.sleep}`);
          if (todayLog.pain) bits.push(`pain/soreness: ${todayLog.pain}/5`);
          if (todayLog.water) bits.push(`water: ${todayLog.water}`);
          if (todayLog.notes) bits.push(`note: "${todayLog.notes}"`);
          if (bits.length) parts.push(`Latest check-in (${todayLog.date || 'recent'}): ${bits.join(', ')}.`);
        }
      }
    } catch (e) {}

    try {
      const voiceCheckins = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKINS) || '[]');
      if (voiceCheckins.length) {
        const recent = voiceCheckins.slice(0, 3).map((c) => c.note || JSON.stringify(c)).join('; ');
        parts.push(`Recent voice logs: ${recent}.`);
      }
    } catch (e) {}

    try {
      const sessions = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSIONS) || '[]');
      if (sessions.length) {
        const last = sessions[0];
        parts.push(`Total completed routines: ${sessions.length} (most recent: "${last.title}" for ${last.minutes} min).`);
      }
    } catch (e) {}

    return parts.join(' ');
  }

  function speak(text, onDone) {
    if (!text) return;
    state.isSpeaking = true;

    const finish = () => {
      state.isSpeaking = false;
      if (typeof onDone === 'function') onDone();
    };

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      window.FamilyVoice.speak(text, { onEnd: finish });
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices() || [];
      const femaleVoice = voices.find((v) => /Aria|Jenny|Samantha|Ava|Zira|Google UK English Female|Google US English/i.test(v.name)) || voices[0];
      const utter = new SpeechSynthesisUtterance(text);
      if (femaleVoice) utter.voice = femaleVoice;
      utter.rate = 0.96;
      utter.pitch = 1.05;
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } else {
      finish();
    }
  }

  async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      if (!state.wakeLock) {
        state.wakeLock = await navigator.wakeLock.request('screen');
        state.wakeLock.addEventListener('release', () => {
          state.wakeLock = null;
        });
      }
    } catch (e) {}
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      try {
        state.wakeLock.release();
      } catch (e) {}
      state.wakeLock = null;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.isRunning) {
      requestWakeLock();
    }
  });

  function syncUI() {
    if (window.CoachUI && typeof window.CoachUI.updateSession === 'function') {
      const step = state.activeRoutine ? state.activeRoutine.steps[state.stepIndex] : null;
      window.CoachUI.updateSession({
        routine: state.activeRoutine,
        step,
        stepIndex: state.stepIndex,
        totalSteps: state.activeRoutine ? state.activeRoutine.steps.length : 0,
        secondsLeft: state.secondsLeft,
        isRunning: state.isRunning,
        isListening: state.isListening,
        wakeWordEnabled: state.wakeWordEnabled
      });
    }
  }

  function startRoutine(routineId) {
    const routine = getAllRoutines().find((r) => r.id === routineId);
    if (!routine || !routine.steps.length) return;
    stopTimer();
    if (window.FamilyVoice && typeof window.FamilyVoice.playChime === 'function') {
      window.FamilyVoice.playChime('start');
    }
    state.activeRoutine = routine;
    state.stepIndex = 0;
    loadStep(0, true);
  }

  function loadStep(index, autoStart) {
    if (!state.activeRoutine) return;
    const step = state.activeRoutine.steps[index];
    if (!step) {
      completeRoutine();
      return;
    }
    state.stepIndex = index;
    state.secondsLeft = Number(step.duration) || 40;
    speak(`${step.name}. ${step.cue || ''}`);
    if (autoStart) {
      resumeTimer();
    } else {
      syncUI();
    }
  }

  function resumeTimer() {
    if (!state.activeRoutine || state.isRunning) return;
    state.isRunning = true;
    requestWakeLock();
    syncUI();
    state.timerId = setInterval(() => {
      state.secondsLeft -= 1;
      if (state.secondsLeft <= 0) {
        clearInterval(state.timerId);
        state.timerId = null;
        state.isRunning = false;
        nextStep();
      } else {
        if (state.secondsLeft === 5) {
          speak('Five seconds left.');
        }
        syncUI();
      }
    }, 1000);
  }

  function pauseTimer() {
    stopTimer();
    releaseWakeLock();
    syncUI();
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.isRunning = false;
  }

  function nextStep() {
    if (!state.activeRoutine) return;
    if (state.stepIndex + 1 < state.activeRoutine.steps.length) {
      loadStep(state.stepIndex + 1, true);
    } else {
      completeRoutine();
    }
  }

  function prevStep() {
    if (!state.activeRoutine) return;
    const target = Math.max(0, state.stepIndex - 1);
    loadStep(target, state.isRunning);
  }

  function completeRoutine() {
    const finished = state.activeRoutine;
    stopTimer();
    releaseWakeLock();
    state.activeRoutine = null;
    state.stepIndex = 0;
    state.secondsLeft = 0;
    if (window.FamilyVoice && typeof window.FamilyVoice.playChime === 'function') {
      window.FamilyVoice.playChime('done');
    }
    if (finished) {
      logWorkoutSession(finished);
      speak(`Wonderful job completing ${finished.title}. Take a sip of water and enjoy the rest of your day.`);
    }
    syncUI();
  }

  function logWorkoutSession(routine) {
    try {
      const sessions = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSIONS) || '[]');
      const totalSec = routine.steps.reduce((acc, s) => acc + (Number(s.duration) || 40), 0);
      sessions.unshift({
        id: Date.now(),
        title: routine.title,
        minutes: Math.max(1, Math.round(totalSec / 60)),
        date: new Date().toISOString()
      });
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions.slice(0, 100)));
      window.dispatchEvent(new CustomEvent('wellness:data-updated', { detail: { type: 'movement', routine: routine.title } }));
    } catch (e) {}
  }

  function logQuickCheckIn(entry) {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKINS) || '[]');
      list.unshift({ ...entry, timestamp: new Date().toISOString(), source: 'voice-coach' });
      localStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify(list.slice(0, 200)));
      window.dispatchEvent(new CustomEvent('wellness:data-updated', { detail: { type: 'checkin', entry } }));
    } catch (e) {}
  }

  async function askGeminiCoach(promptText) {
    const apiKey = (localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '').trim();
    if (!apiKey || !navigator.onLine) return null;

    const snapshot = buildWellnessSnapshot();
    const systemPrompt = [
      'You are Leanne\'s warm, encouraging female personal wellness and gentle movement coach.',
      'Keep replies concise (2 to 3 short, natural sentences that sound great read aloud).',
      'Never give medical diagnoses; suggest gentle, practical everyday wellness steps.',
      snapshot ? `Current wellness context: ${snapshot}` : ''
    ].filter(Boolean).join(' ');

    for (const model of TEXT_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const body = {
          contents: [{
            parts: [{
              text: `${systemPrompt}\n\nLeanne said: "${promptText}"`
            }]
          }]
        };
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        if (!res.ok) continue;
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (reply) return reply.replace(/\*+/g, '');
      } catch (e) {}
    }
    return null;
  }

  async function handleVoiceTranscript(rawTranscript) {
    const clean = (rawTranscript || '').trim();
    if (!clean) return;
    const lower = clean.toLowerCase();

    if (window.CoachUI && typeof window.CoachUI.appendMessage === 'function') {
      window.CoachUI.appendMessage('user', clean);
    }

    if (lower.includes('start morning') || lower.includes('wake up')) {
      startRoutine('morning-wake');
      return;
    }
    if (lower.includes('neck') || lower.includes('upper back') || lower.includes('desk')) {
      startRoutine('neck-desk-relief');
      return;
    }
    if (lower.includes('start chair') || lower.includes('balance') || lower.includes('strength')) {
      startRoutine('chair-strength');
      return;
    }
    if (lower.includes('evening') || lower.includes('wind down') || lower.includes('tension')) {
      startRoutine('evening-winddown');
      return;
    }
    if (lower === 'pause' || lower.includes('pause timer') || lower.includes('hold on')) {
      pauseTimer();
      replyToUser('Paused. Say resume whenever you are ready.');
      return;
    }
    if (lower === 'resume' || lower.includes('continue')) {
      resumeTimer();
      replyToUser('Resuming your routine.');
      return;
    }
    if (lower.includes('next step') || lower === 'next' || lower === 'skip') {
      nextStep();
      return;
    }
    if (lower.includes('stop routine') || lower.includes('finish routine') || lower === 'done') {
      completeRoutine();
      return;
    }

    if (lower.startsWith('log ') || lower.includes('drank ') || lower.includes('took my') || lower.includes('feeling ')) {
      if (window.NutritionCoach && typeof window.NutritionCoach.handleVoiceLog === 'function') {
        const result = window.NutritionCoach.handleVoiceLog(clean);
        if (result && result.reply) {
          replyToUser(result.reply);
          return;
        }
      }
      logQuickCheckIn({ note: clean });
      replyToUser(`Got it—I logged "${clean}" to your daily wellness notes.`);
      return;
    }

    if (window.NutritionCoach && typeof window.NutritionCoach.answerQuery === 'function') {
      const nutritionReply = window.NutritionCoach.answerQuery(clean);
      if (nutritionReply) {
        replyToUser(nutritionReply);
        return;
      }
    }

    const aiReply = await askGeminiCoach(clean);
    if (aiReply) {
      replyToUser(aiReply);
      return;
    }

    let fallback = "I'm right here with you. Take a slow breath, stay hydrated, and let me know if you'd like to start a gentle stretch or log how you're feeling.";
    if (lower.includes('tired') || lower.includes('fatigue') || lower.includes('sore')) {
      fallback = "Listen to your body today. A glass of water and our three-minute Evening Tension Release can help gently restore your energy without overdoing it.";
    } else if (lower.includes('water') || lower.includes('hydrate')) {
      fallback = "Sipping water steadily throughout the day supports your joints, focus, and energy. Just say 'log water' whenever you finish a glass.";
    } else if (lower.includes('how am i') || lower.includes('progress') || lower.includes('summary')) {
      const snap = buildWellnessSnapshot();
      if (snap) {
        fallback = `Here is where things stand: ${snap} Keep taking it one gentle step at a time!`;
      }
    }
    replyToUser(fallback);
  }

  function replyToUser(text) {
    if (window.CoachUI && typeof window.CoachUI.appendMessage === 'function') {
      window.CoachUI.appendMessage('coach', text);
    }
    speak(text);
  }

  function initSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return null;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = () => {
      state.isListening = true;
      syncUI();
    };

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (!transcript) return;
      if (state.wakeWordEnabled && !state.activeRoutine) {
        const lower = transcript.toLowerCase();
        if (lower.includes('hey coach') || lower.includes('hi coach') || lower.includes('okay coach')) {
          const stripped = transcript.replace(/^(hey|hi|okay|ok)\s+coach[,.\s]*/i, '').trim();
          if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
            window.CoachUI.openDrawer();
          }
          if (stripped) {
            handleVoiceTranscript(stripped);
          } else {
            replyToUser("I'm listening! How can I help?");
          }
        }
      } else {
        handleVoiceTranscript(transcript);
      }
    };

    rec.onerror = () => {
      state.isListening = false;
      syncUI();
    };

    rec.onend = () => {
      state.isListening = false;
      syncUI();
      if (state.wakeWordEnabled && !state.isSpeaking) {
        setTimeout(() => {
          try { rec.start(); } catch (e) {}
        }, 400);
      }
    };

    return rec;
  }

  function startListeningOnce() {
    if (!state.recognition) state.recognition = initSpeechRecognition();
    if (!state.recognition) {
      replyToUser('Voice microphone is not supported in this browser, so you can type your question below anytime.');
      return;
    }
    try {
      state.recognition.start();
    } catch (e) {}
  }

  function toggleWakeWord(enabled) {
    state.wakeWordEnabled = typeof enabled === 'boolean' ? enabled : !state.wakeWordEnabled;
    if (state.wakeWordEnabled) {
      startListeningOnce();
    } else if (state.recognition) {
      try { state.recognition.stop(); } catch (e) {}
    }
    syncUI();
  }

  function checkChristmasMorningGreeting() {
    const now = new Date();
    const isDec25 = now.getMonth() === 11 && now.getDate() === 25;
    if (!isDec25) return;
    if (localStorage.getItem(STORAGE_KEYS.XMAS_SHOWN) === '1') return;

    localStorage.setItem(STORAGE_KEYS.XMAS_SHOWN, '1');
    setTimeout(() => {
      if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
        window.CoachUI.openDrawer();
      }
      replyToUser("Merry Christmas, Babydoll! Wishing you a peaceful, joyful morning—whenever you're ready, we've got One More Chance to make today feel wonderful.");
    }, 900);
  }

  window.WellnessCoach = {
    getAllRoutines,
    saveCustomRoutine,
    startRoutine,
    resumeTimer,
    pauseTimer,
    nextStep,
    prevStep,
    completeRoutine,
    handleVoiceTranscript,
    startListeningOnce,
    toggleWakeWord,
    getState: () => ({ ...state })
  };

  function boot() {
    if (window.CoachUI && typeof window.CoachUI.init === 'function') {
      window.CoachUI.init(window.WellnessCoach);
    }
    checkChristmasMorningGreeting();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
