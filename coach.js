(function () {
  'use strict';

  const STORAGE_KEYS = {
    CUSTOM_ROUTINES: 'wellness_coach_custom_routines_v1',
    SESSIONS: 'wellness_coach_sessions_v1',
    XMAS_SHOWN: 'wellness_coach_xmas_2026_shown',
    GEMINI_KEY: 'gemini_api_key',
    GROQ_KEY: 'groq_api_key',
    OPENROUTER_KEY: 'openrouter_api_key',
    VOICE_NAME: 'family_app_voice_name',
    USE_GEMINI: 'family_app_use_gemini_voice',
    MAIN_DATA: 'leanne_wellness_data_v1',
    CHECKINS: 'wellness_checkins_v1'
  };

  const TEXT_MODELS = [
    'gemini-2.5-flash',
    'gemini-2.5-flash-lite',
    'gemini-3.8-flash'
  ];

  const GROQ_MODELS = [
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b'
  ];

  const OPENROUTER_MODELS = [
    'openrouter/free'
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
    isSpeaking: false,
    geminiCooldownUntil: 0,
    lastProvider: { provider: 'Google Gemini', model: TEXT_MODELS[0], fallbackUsed: false }
  };

  /* ==========================================================================
   * 1. Key Storage & One-Tap URL Setup (?key=...&groqKey=...&orKey=...)
   * ========================================================================== */
  function cleanKey(raw) {
    return String(raw || '').trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
  }

  function getKeys() {
    let gemini = cleanKey(localStorage.getItem(STORAGE_KEYS.GEMINI_KEY));
    let groq = cleanKey(localStorage.getItem(STORAGE_KEYS.GROQ_KEY));
    let openrouter = cleanKey(localStorage.getItem(STORAGE_KEYS.OPENROUTER_KEY));

    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!gemini && parsed && parsed.apiKey) gemini = cleanKey(parsed.apiKey);
        if (!groq && parsed && parsed.groqApiKey) groq = cleanKey(parsed.groqApiKey);
        if (!openrouter && parsed && parsed.openrouterApiKey) openrouter = cleanKey(parsed.openrouterApiKey);
      }
    } catch (e) {}

    return { gemini, groq, openrouter };
  }

  function saveKeys({ gemini, groq, openrouter }) {
    if (gemini !== undefined) {
      const k = cleanKey(gemini);
      localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, k);
      if (window.FamilyVoice && typeof window.FamilyVoice.setApiKey === 'function') {
        window.FamilyVoice.setApiKey(k);
      } else if (k.length >= 15) {
        localStorage.setItem(STORAGE_KEYS.USE_GEMINI, 'true');
      }
    }
    if (groq !== undefined) localStorage.setItem(STORAGE_KEYS.GROQ_KEY, cleanKey(groq));
    if (openrouter !== undefined) localStorage.setItem(STORAGE_KEYS.OPENROUTER_KEY, cleanKey(openrouter));

    try {
      const raw = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (gemini !== undefined) parsed.apiKey = cleanKey(gemini);
        if (groq !== undefined) parsed.groqApiKey = cleanKey(groq);
        if (openrouter !== undefined) parsed.openrouterApiKey = cleanKey(openrouter);
        localStorage.setItem(STORAGE_KEYS.MAIN_DATA, JSON.stringify(parsed));
      }
    } catch (e) {}
  }

  (function ingestUrlKeys() {
    try {
      const params = new URLSearchParams(window.location.search);
      const gKey = params.get('key') || params.get('apikey') || params.get('geminiKey');
      const groqKey = params.get('groqKey') || params.get('groq');
      const orKey = params.get('orKey') || params.get('openrouterKey') || params.get('openrouter');

      let changed = false;
      if (gKey) { saveKeys({ gemini: gKey }); changed = true; }
      if (groqKey) { saveKeys({ groq: groqKey }); changed = true; }
      if (orKey) { saveKeys({ openrouter: orKey }); changed = true; }

      if (changed) {
        ['key', 'apikey', 'geminiKey', 'groqKey', 'groq', 'orKey', 'openrouterKey', 'openrouter'].forEach((p) => {
          params.delete(p);
        });
        const cleanSearch = params.toString();
        const newUrl = window.location.pathname + (cleanSearch ? '?' + cleanSearch : '') + window.location.hash;
        window.history.replaceState({}, '', newUrl);
      }
    } catch (e) {}
  })();

  /* ==========================================================================
   * 2. Routines & Wellness Snapshot
   * ========================================================================== */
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

  /* ==========================================================================
   * 3. Neural Voice Playback (Delegates to voice.js with Aoede / Leda + Cache)
   * ========================================================================== */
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

  /* ==========================================================================
   * 4. Wake Lock & Session Timer Controls
   * ========================================================================== */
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

  /* ==========================================================================
   * 5. Dual-Provider Chat Engine (Gemini Primary -> Free Groq -> Free OpenRouter)
   * ========================================================================== */
  function isRateLimitError(status, message = '') {
    if (status === 429 || status === 503) return true;
    const lower = String(message).toLowerCase();
    return (
      lower.includes('429') ||
      lower.includes('rate limit') ||
      lower.includes('quota') ||
      lower.includes('resource_exhausted') ||
      lower.includes('too many requests')
    );
  }

  async function callOpenAICompatible({ endpoint, apiKey, model, systemPrompt, promptText, extraHeaders = {} }) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: promptText }
        ],
        temperature: 0.7,
        max_tokens: 350
      })
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const err = new Error((errJson && errJson.error && errJson.error.message) || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
      ? data.choices[0].message.content.trim()
      : '';
    return reply ? reply.replace(/\*+/g, '') : null;
  }

  async function askGeminiCoach(promptText) {
    if (!navigator.onLine) return null;

    const { gemini, groq, openrouter } = getKeys();
    if (!gemini && !groq && !openrouter) return null;

    const snapshot = buildWellnessSnapshot();
    const systemPrompt = [
      "You are Leanne's warm, encouraging female personal wellness and gentle movement coach.",
      'Keep replies concise (2 to 3 short, natural sentences that sound great read aloud).',
      'Never give medical diagnoses; suggest gentle, practical everyday wellness steps.',
      snapshot ? `Current wellness context: ${snapshot}` : ''
    ].filter(Boolean).join(' ');

    const geminiInCooldown = Date.now() < state.geminiCooldownUntil;

    // Tier 1: Primary Google AI Studio (Gemini)
    if (gemini && !geminiInCooldown) {
      for (const model of TEXT_MODELS) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(gemini)}`;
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
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            const msg = (errJson && errJson.error && errJson.error.message) || `HTTP ${res.status}`;
            if (isRateLimitError(res.status, msg)) {
              state.geminiCooldownUntil = Date.now() + 60000;
              break;
            }
            continue;
          }
          const data = await res.json();
          const reply = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text
            ? data.candidates[0].content.parts[0].text.trim()
            : '';
          if (reply) {
            state.lastProvider = { provider: 'Google Gemini', model, fallbackUsed: false };
            return reply.replace(/\*+/g, '');
          }
        } catch (e) {}
      }
    }

    // Tier 2: Free Groq Fallback
    if (groq) {
      for (const model of GROQ_MODELS) {
        try {
          const reply = await callOpenAICompatible({
            endpoint: 'https://api.groq.com/openai/v1/chat/completions',
            apiKey: groq,
            model,
            systemPrompt,
            promptText
          });
          if (reply) {
            state.lastProvider = { provider: 'Groq Free Fallback', model, fallbackUsed: true };
            return reply;
          }
        } catch (e) {}
      }
    }

    // Tier 3: Free OpenRouter Fallback
    if (openrouter) {
      for (const model of OPENROUTER_MODELS) {
        try {
          const reply = await callOpenAICompatible({
            endpoint: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: openrouter,
            model,
            systemPrompt,
            promptText,
            extraHeaders: {
              'HTTP-Referer': window.location.origin || 'https://localhost',
              'X-Title': "Leanne's Wellness Helper"
            }
          });
          if (reply) {
            state.lastProvider = { provider: 'OpenRouter Free Fallback', model, fallbackUsed: true };
            return reply;
          }
        } catch (e) {}
      }
    }

    // Tier 4: Retry Gemini once if cooldown skipped it and no fallback keys were set
    if (gemini && geminiInCooldown) {
      try {
        const model = TEXT_MODELS[0];
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(gemini)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nLeanne said: "${promptText}"` }] }]
          })
        });
        if (res.ok) {
          const data = await res.json();
          const reply = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text
            ? data.candidates[0].content.parts[0].text.trim()
            : '';
          if (reply) {
            state.geminiCooldownUntil = 0;
            state.lastProvider = { provider: 'Google Gemini', model, fallbackUsed: false };
            return reply.replace(/\*+/g, '');
          }
        }
      } catch (e) {}
    }

    return null;
  }

  /* ==========================================================================
   * 6. Voice & Text Transcript Command Handler
   * ========================================================================== */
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

  /* ==========================================================================
   * 7. Speech Recognition & Wake-Word Listener
   * ========================================================================== */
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
      const transcript = (event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript) || '';
      if (!transcript) return;
      if (state.wakeWordEnabled && !state.activeRoutine) {
        const lower = transcript.toLowerCase();
        if (lower.includes('hey coach') || lower.includes('hi coach') || lower.includes('okay coach')) {
          const stripped = transcript.replace(/^(hey|hi|okay|ok)\s+coach[.,\s]*/i, '').trim();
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

  /* ==========================================================================
   * 8. Settings UI Card for Free Groq / OpenRouter Chat Fallback Keys
   * ========================================================================== */
  function mountFallbackSettingsCard() {
    if (document.getElementById('wc-fallback-settings-card')) return;
    const buttons = Array.from(document.querySelectorAll('button'));
    const saveKeyBtn = buttons.find((b) => /save/i.test(b.textContent || '') && b.closest('#coach-drawer, .coach-drawer, [class*="coach"]'))
      || buttons.find((b) => /save api key/i.test(b.textContent || ''));
    const anchor = saveKeyBtn ? saveKeyBtn.parentElement : null;
    if (!anchor) return;

    const keys = getKeys();
    const activeVoice = (localStorage.getItem(STORAGE_KEYS.VOICE_NAME) || 'Aoede').trim();

    const card = document.createElement('div');
    card.id = 'wc-fallback-settings-card';
    card.style.cssText = 'background:#26303D; color:#FFFFFF; border-radius:14px; padding:14px; margin-top:12px;';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
        <strong style="font-size:0.92rem;">Free Chat Fallback (Groq / OpenRouter)</strong>
        <span id="wc-fb-badge" style="background:${keys.groq || keys.openrouter ? '#78BE20' : '#4E5A47'}; color:#FFFFFF; font-size:0.72rem; font-weight:700; padding:3px 9px; border-radius:999px;">
          ${keys.groq || keys.openrouter ? 'Fallback Armed' : 'Optional Backup'}
        </span>
      </div>
      <p style="font-size:0.78rem; color:#CBD5E1; margin:0 0 10px 0; line-height:1.4;">
        Google AI Studio powers your neural voice (<strong>${activeVoice}</strong>, cached locally) and primary Q&amp;A. Add a free Groq or OpenRouter key so coaching answers continue smoothly if Gemini hits a rate limit.
      </p>

      <label style="display:block; font-size:0.76rem; color:#E2E8F0; margin-bottom:4px;">Free Groq API Key (gsk_...)</label>
      <input type="password" id="wc-groq-key-input" value="${keys.groq}" placeholder="gsk_..." style="width:100%; box-sizing:border-box; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.85rem; margin-bottom:8px;" />

      <label style="display:block; font-size:0.76rem; color:#E2E8F0; margin-bottom:4px;">Free OpenRouter API Key (sk-or-...)</label>
      <input type="password" id="wc-or-key-input" value="${keys.openrouter}" placeholder="sk-or-v1-..." style="width:100%; box-sizing:border-box; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.85rem; margin-bottom:10px;" />

      <div style="display:flex; gap:8px;">
        <button type="button" id="wc-save-fb-btn" style="flex:1; background:#F37021; color:#FFFFFF; border:none; border-radius:10px; padding:10px; font-weight:800; font-size:0.86rem; cursor:pointer;">Save Fallback Keys</button>
        <button type="button" id="wc-test-fb-btn" style="background:#475569; color:#FFFFFF; border:none; border-radius:10px; padding:10px 12px; font-weight:700; font-size:0.84rem; cursor:pointer;">Test Q&amp;A</button>
      </div>
      <div id="wc-fb-status" style="display:none; margin-top:8px; font-size:0.78rem; padding:8px 10px; border-radius:8px; line-height:1.35;"></div>
    `;

    anchor.insertAdjacentElement('afterend', card);

    const statusEl = card.querySelector('#wc-fb-status');
    const badgeEl = card.querySelector('#wc-fb-badge');

    const saveBtn = card.querySelector('#wc-save-fb-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const groqInput = card.querySelector('#wc-groq-key-input');
        const orInput = card.querySelector('#wc-or-key-input');
        const groqVal = groqInput ? groqInput.value : '';
        const orVal = orInput ? orInput.value : '';
        saveKeys({ groq: groqVal, openrouter: orVal });
        const armed = Boolean(cleanKey(groqVal) || cleanKey(orVal));
        if (badgeEl) {
          badgeEl.textContent = armed ? 'Fallback Armed' : 'Optional Backup';
          badgeEl.style.background = armed ? '#78BE20' : '#4E5A47';
        }
        if (statusEl) {
          statusEl.style.display = 'block';
          statusEl.style.background = 'rgba(120,190,32,0.22)';
          statusEl.style.border = '1px solid #78BE20';
          statusEl.textContent = armed
            ? 'Saved! Coaching Q&A will automatically fail over if Gemini hits a rate limit.'
            : 'Cleared fallback keys. Using Google Gemini only.';
        }
      });
    }

    const testBtn = card.querySelector('#wc-test-fb-btn');
    if (testBtn) {
      testBtn.addEventListener('click', async () => {
        if (statusEl) {
          statusEl.style.display = 'block';
          statusEl.style.background = 'rgba(243,112,33,0.22)';
          statusEl.style.border = '1px solid #F37021';
          statusEl.textContent = 'Testing coach Q&A...';
        }
        const reply = await askGeminiCoach('Give me a warm, one-sentence wellness encouragement for today.');
        if (statusEl) {
          if (reply) {
            statusEl.style.background = 'rgba(120,190,32,0.22)';
            statusEl.style.border = '1px solid #78BE20';
            statusEl.textContent = `Connected via ${state.lastProvider.provider} (${state.lastProvider.model}): "${reply}"`;
            speak(reply);
          } else {
            statusEl.style.background = 'rgba(220,38,38,0.22)';
            statusEl.style.border = '1px solid #F87171';
            statusEl.textContent = 'No response received. Check your Gemini, Groq, or OpenRouter API key above.';
          }
        }
      });
    }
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
    getKeys,
    saveKeys,
    getLastProvider: () => ({ ...state.lastProvider }),
    getState: () => ({ ...state })
  };

  function boot() {
    if (window.CoachUI && typeof window.CoachUI.init === 'function') {
      window.CoachUI.init(window.WellnessCoach);
    }
    mountFallbackSettingsCard();
    checkChristmasMorningGreeting();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
