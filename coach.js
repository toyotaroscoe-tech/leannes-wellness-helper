(function () {
  'use strict';

  var STORAGE_KEYS = {
    CUSTOM_ROUTINES: 'wellness_coach_custom_routines_v1',
    SESSIONS: 'wellness_coach_sessions_v1',
    XMAS_SHOWN: 'wellness_coach_xmas_2026_shown',
    GEMINI_KEY: 'gemini_api_key',
    GROQ_KEY: 'groq_api_key',
    OPENROUTER_KEY: 'openrouter_api_key',
    VOICE_NAME: 'family_app_voice_name',
    USE_GEMINI: 'family_app_use_gemini_voice',
    MAIN_DATA: 'leanne_wellness_data_v1',
    CHECKINS: 'wellness_checkins_v1',
    GEMINI_TEXT_COOLDOWN: 'gemini_text_cooldown_until',
    LAST_PROVIDER: 'wellness_coach_last_provider'
  };

  var GEMINI_TEXT_MODELS = [
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite'
  ];

  var GROQ_MODELS = [
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
    'openai/gpt-oss-120b'
  ];

  var OPENROUTER_MODELS = [
    'openrouter/free',
    'meta-llama/muse-ember-1.1:free',
    'nvidia/nemotron-3-ultra:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'google/gemma-4-26b-a4b:free'
  ];

  var DEFAULT_ROUTINES = [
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
        { name: 'Chair Sit-to-Stand Squats', duration: 50, anim: 'squat', cue: 'Press through your heels to stand tall, then lower slowly back down.' },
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

  var state = {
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
    autoGreeted: false,
    smartMinimized: false
  };

  function cleanKey(raw) {
    return String(raw || '').trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
  }

  function getGeminiKey() {
    var key = cleanKey(localStorage.getItem(STORAGE_KEYS.GEMINI_KEY));
    if (!key) {
      try {
        var raw = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.apiKey) key = cleanKey(parsed.apiKey);
        }
      } catch (e) {}
    }
    return key;
  }

  function getGroqKey() {
    return cleanKey(localStorage.getItem(STORAGE_KEYS.GROQ_KEY));
  }

  function getOpenRouterKey() {
    return cleanKey(localStorage.getItem(STORAGE_KEYS.OPENROUTER_KEY));
  }

  function saveFallbackKeys(groqRaw, orRaw) {
    var g = cleanKey(groqRaw);
    var o = cleanKey(orRaw);
    localStorage.setItem(STORAGE_KEYS.GROQ_KEY, g);
    localStorage.setItem(STORAGE_KEYS.OPENROUTER_KEY, o);
    localStorage.removeItem(STORAGE_KEYS.GEMINI_TEXT_COOLDOWN);
    return { groqKey: g, openRouterKey: o, hasFallback: !!(g || o) };
  }

  (function ingestUrlKeys() {
    try {
      var params = new URLSearchParams(window.location.search);
      var gKey = params.get('key') || params.get('apikey');
      var groqKey = params.get('groqKey') || params.get('groq');
      var orKey = params.get('orKey') || params.get('openrouterKey') || params.get('openrouter');
      var changed = false;

      if (gKey) {
        var cg = cleanKey(gKey);
        localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, cg);
        localStorage.setItem(STORAGE_KEYS.USE_GEMINI, 'true');
        params.delete('key');
        params.delete('apikey');
        changed = true;
      }
      if (groqKey) {
        localStorage.setItem(STORAGE_KEYS.GROQ_KEY, cleanKey(groqKey));
        params.delete('groqKey');
        params.delete('groq');
        changed = true;
      }
      if (orKey) {
        localStorage.setItem(STORAGE_KEYS.OPENROUTER_KEY, cleanKey(orKey));
        params.delete('orKey');
        params.delete('openrouterKey');
        params.delete('openrouter');
        changed = true;
      }
      if (changed) {
        localStorage.removeItem(STORAGE_KEYS.GEMINI_TEXT_COOLDOWN);
        var cleanSearch = params.toString();
        var newUrl = window.location.pathname + (cleanSearch ? '?' + cleanSearch : '') + window.location.hash;
        window.history.replaceState({}, '', newUrl);
      }
    } catch (e) {}
  })();

  function getCustomRoutines() {
    try {
      var raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_ROUTINES);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomRoutine(routine) {
    var list = getCustomRoutines();
    list.push(routine);
    localStorage.setItem(STORAGE_KEYS.CUSTOM_ROUTINES, JSON.stringify(list));
    return getAllRoutines();
  }

  function getAllRoutines() {
    return DEFAULT_ROUTINES.concat(getCustomRoutines());
  }

  function buildWellnessSnapshot() {
    var parts = [];
    try {
      var rawMain = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
      if (rawMain) {
        var data = JSON.parse(rawMain);
        var today = new Date().toISOString().slice(0, 10);
        var logs = Array.isArray(data.logs) ? data.logs : [];
        var todayLog = logs.find(function (l) { return String(l.date || '').startsWith(today); }) || logs[0];
        if (todayLog) {
          var bits = [];
          if (todayLog.energy) bits.push('energy ' + todayLog.energy + '/5');
          if (todayLog.mood) bits.push('mood: ' + todayLog.mood);
          if (todayLog.sleep) bits.push('sleep: ' + todayLog.sleep);
          if (todayLog.pain) bits.push('pain/soreness: ' + todayLog.pain + '/5');
          if (todayLog.water) bits.push('water: ' + todayLog.water);
          if (todayLog.notes) bits.push('note: "' + todayLog.notes + '"');
          if (bits.length) parts.push('Latest check-in (' + (todayLog.date || 'recent') + '): ' + bits.join(', ') + '.');
        }
      }
    } catch (e) {}

    try {
      var voiceCheckins = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKINS) || '[]');
      if (voiceCheckins.length) {
        var recent = voiceCheckins.slice(0, 3).map(function (c) { return c.note || JSON.stringify(c); }).join('; ');
        parts.push('Recent voice logs: ' + recent + '.');
      }
    } catch (e) {}

    try {
      var sessions = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSIONS) || '[]');
      if (sessions.length) {
        var last = sessions[0];
        parts.push('Total completed routines: ' + sessions.length + ' (most recent: "' + last.title + '" for ' + last.minutes + ' min).');
      }
    } catch (e) {}

    return parts.join(' ');
  }

  function speak(text, onDone) {
    if (!text) return;
    state.isSpeaking = true;

    if (window.Coach3D && typeof window.Coach3D.setSpeaking === 'function') {
      try { window.Coach3D.setSpeaking(true); } catch (e) {}
    }

    var finish = function () {
      state.isSpeaking = false;
      if (window.Coach3D && typeof window.Coach3D.setSpeaking === 'function') {
        try { window.Coach3D.setSpeaking(false); } catch (e) {}
      }
      if (typeof onDone === 'function') onDone();
    };

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      window.FamilyVoice.speak(text, { onEnd: finish });
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      var voices = window.speechSynthesis.getVoices() || [];
      var femaleVoice = voices.find(function (v) { return /Aria|Jenny|Samantha|Ava|Zira|Google UK English Female|Google US English/i.test(v.name); }) || voices[0];
      var utter = new SpeechSynthesisUtterance(text);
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
        state.wakeLock.addEventListener('release', function () {
          state.wakeLock = null;
        });
      }
    } catch (e) {}
  }

  function releaseWakeLock() {
    if (state.wakeLock) {
      try { state.wakeLock.release(); } catch (e) {}
      state.wakeLock = null;
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && state.isRunning) {
      requestWakeLock();
    }
  });

  function syncUI() {
    if (window.CoachUI && typeof window.CoachUI.updateSession === 'function') {
      var step = state.activeRoutine ? state.activeRoutine.steps[state.stepIndex] : null;
      window.CoachUI.updateSession({
        routine: state.activeRoutine,
        step: step,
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
    var routine = getAllRoutines().find(function (r) { return r.id === routineId; });
    if (!routine || !routine.steps.length) return;
    stopTimer();
    state.activeRoutine = routine;
    state.stepIndex = 0;
    state.secondsLeft = routine.steps[0].duration;
    state.isRunning = true;
    requestWakeLock();
    syncUI();
    announceCurrentStep();
    startTimer();
  }

  function announceCurrentStep() {
    if (!state.activeRoutine) return;
    var step = state.activeRoutine.steps[state.stepIndex];
    if (!step) return;
    speak(step.name + '. ' + step.cue);
  }

  function startTimer() {
    stopTimer();
    state.timerId = setInterval(function () {
      if (!state.isRunning || !state.activeRoutine) return;
      state.secondsLeft -= 1;

      if (state.secondsLeft === 5) {
        speak('Five seconds left.');
      }

      if (state.secondsLeft <= 0) {
        nextStep();
      } else {
        syncUI();
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function pauseRoutine() {
    if (!state.activeRoutine) return;
    state.isRunning = false;
    stopTimer();
    releaseWakeLock();
    syncUI();
    speak('Paused. Say resume whenever you are ready.');
  }

  function resumeRoutine() {
    if (!state.activeRoutine) return;
    state.isRunning = true;
    requestWakeLock();
    syncUI();
    speak('Resuming your routine.');
    startTimer();
  }

  function nextStep() {
    if (!state.activeRoutine) return;
    if (state.stepIndex + 1 < state.activeRoutine.steps.length) {
      state.stepIndex += 1;
      state.secondsLeft = state.activeRoutine.steps[state.stepIndex].duration;
      syncUI();
      announceCurrentStep();
    } else {
      completeRoutine();
    }
  }

  function completeRoutine() {
    if (!state.activeRoutine) return;
    var finished = state.activeRoutine;
    var totalSeconds = finished.steps.reduce(function (sum, s) { return sum + (s.duration || 40); }, 0);
    var mins = Math.max(1, Math.round(totalSeconds / 60));

    try {
      var sessions = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSIONS) || '[]');
      sessions.unshift({
        id: finished.id,
        title: finished.title,
        minutes: mins,
        completedAt: new Date().toISOString()
      });
      localStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(sessions.slice(0, 100)));
    } catch (e) {}

    stopTimer();
    releaseWakeLock();
    state.activeRoutine = null;
    state.isRunning = false;
    state.stepIndex = 0;
    state.secondsLeft = 0;
    syncUI();

    var msg = 'Wonderful job completing ' + finished.title + '. Take a sip of water and enjoy the rest of your day.';
    if (window.CoachUI && typeof window.CoachUI.showCoachReply === 'function') {
      window.CoachUI.showCoachReply(msg);
    }
    speak(msg);
  }

  function stopRoutine(markDone) {
    if (markDone && state.activeRoutine) {
      completeRoutine();
      return;
    }
    stopTimer();
    releaseWakeLock();
    state.activeRoutine = null;
    state.isRunning = false;
    state.stepIndex = 0;
    state.secondsLeft = 0;
    syncUI();
  }

  function logVoiceCheckin(transcript) {
    try {
      var list = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKINS) || '[]');
      list.unshift({
        note: transcript,
        createdAt: new Date().toISOString()
      });
      localStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify(list.slice(0, 100)));
    } catch (e) {}
  }

  async function tryGeminiChat(promptText, apiKey) {
    var cooldownUntil = Number(localStorage.getItem(STORAGE_KEYS.GEMINI_TEXT_COOLDOWN) || '0');
    if (Date.now() < cooldownUntil) {
      throw new Error('Gemini cooldown active');
    }

    var errors = [];
    for (var i = 0; i < GEMINI_TEXT_MODELS.length; i++) {
      var model = GEMINI_TEXT_MODELS[i];
      try {
        var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(apiKey);
        var res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { temperature: 0.65, maxOutputTokens: 220 }
          })
        });

        if (!res.ok) {
          var errText = 'HTTP ' + res.status;
          try {
            var errJson = await res.json();
            if (errJson && errJson.error && errJson.error.message) {
              errText = res.status + ': ' + errJson.error.message;
            }
          } catch (e) {}
          if (res.status === 429 || res.status === 503) {
            localStorage.setItem(STORAGE_KEYS.GEMINI_TEXT_COOLDOWN, String(Date.now() + 60 * 1000));
            throw new Error(errText);
          }
          errors.push(model + ' (' + errText + ')');
          continue;
        }

        var json = await res.json();
        var reply = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts && json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;
        if (reply && reply.trim()) {
          return { text: reply.trim(), provider: 'Google Gemini (' + model + ')' };
        }
        errors.push(model + ' (empty reply)');
      } catch (err) {
        if (String(err.message || '').indexOf('429') !== -1 || String(err.message || '').indexOf('503') !== -1) {
          throw err;
        }
        errors.push(model + ' (' + (err.message || err) + ')');
      }
    }
    throw new Error(errors.join(' | ') || 'Gemini failed');
  }

  async function tryOpenAICompatChat(endpoint, apiKey, models, providerLabel, systemPrompt, userPrompt, extraHeaders) {
    var errors = [];
    for (var i = 0; i < models.length; i++) {
      var model = models[i];
      try {
        var headers = Object.assign({
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey
        }, extraHeaders || {});

        var res = await fetch(endpoint, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            model: model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ],
            temperature: 0.65,
            max_tokens: 220
          })
        });

        if (!res.ok) {
          var errText = 'HTTP ' + res.status;
          try {
            var errJson = await res.json();
            if (errJson && errJson.error && errJson.error.message) {
              errText = res.status + ': ' + errJson.error.message;
            }
          } catch (e) {}
          errors.push(model + ' (' + errText + ')');
          continue;
        }

        var json = await res.json();
        var reply = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
        if (reply && reply.trim()) {
          return { text: reply.trim(), provider: providerLabel + ' (' + model + ')' };
        }
        errors.push(model + ' (empty reply)');
      } catch (err) {
        errors.push(model + ' (' + (err.message || err) + ')');
      }
    }
    throw new Error(errors.join(' | ') || providerLabel + ' failed');
  }

  async function askGeminiCoach(userQuestion) {
    var geminiKey = getGeminiKey();
    var groqKey = getGroqKey();
    var orKey = getOpenRouterKey();

    if (!geminiKey && !groqKey && !orKey) {
      return 'Add your free Google AI Studio key (or a free Groq / OpenRouter key) in Voice & Key to enable live Q&A. You can also start any guided stretch routine offline anytime!';
    }

    var snapshot = buildWellnessSnapshot();
    var systemPrompt = 'You are a warm, encouraging personal wellness and gentle movement coach for Leanne. Keep answers concise (2 to 4 short sentences) so they sound natural when read aloud. Focus on gentle mobility, posture, hydration, rest, and steady habits—never give medical diagnoses.';
    var fullPrompt = systemPrompt + (snapshot ? ' Context: ' + snapshot : '') + ' User question: ' + userQuestion;
    var attemptErrors = [];

    if (geminiKey) {
      try {
        var gRes = await tryGeminiChat(fullPrompt, geminiKey);
        localStorage.setItem(STORAGE_KEYS.LAST_PROVIDER, gRes.provider);
        updateFallbackStatusBadge(gRes.provider);
        return gRes.text;
      } catch (err) {
        attemptErrors.push('Gemini: ' + (err.message || err));
      }
    }

    if (groqKey) {
      try {
        var groqRes = await tryOpenAICompatChat(
          'https://api.groq.com/openai/v1/chat/completions',
          groqKey,
          GROQ_MODELS,
          'Groq Fast Fallback',
          systemPrompt + (snapshot ? ' Context: ' + snapshot : ''),
          userQuestion
        );
        localStorage.setItem(STORAGE_KEYS.LAST_PROVIDER, groqRes.provider);
        updateFallbackStatusBadge(groqRes.provider);
        return groqRes.text;
      } catch (err) {
        attemptErrors.push('Groq: ' + (err.message || err));
      }
    }

    if (orKey) {
      try {
        var orRes = await tryOpenAICompatChat(
          'https://openrouter.ai/api/v1/chat/completions',
          orKey,
          OPENROUTER_MODELS,
          'OpenRouter Free Fallback',
          systemPrompt + (snapshot ? ' Context: ' + snapshot : ''),
          userQuestion,
          {
            'HTTP-Referer': window.location.origin || 'https://toyotaroscoe-tech.github.io',
            'X-Title': "Leanne's Wellness Helper"
          }
        );
        localStorage.setItem(STORAGE_KEYS.LAST_PROVIDER, orRes.provider);
        updateFallbackStatusBadge(orRes.provider);
        return orRes.text;
      } catch (err) {
        attemptErrors.push('OpenRouter: ' + (err.message || err));
      }
    }

    return 'All AI providers are temporarily busy (' + attemptErrors.join(' ; ') + '). Try again shortly or start a guided routine offline!';
  }

  async function handleVoiceTranscript(rawTranscript) {
    var text = String(rawTranscript || '').trim();
    if (!text) return;
    var lower = text.toLowerCase();

    if (/^(hey coach|hi coach|okay coach)[,.!?]*$/i.test(lower)) {
      var greet = 'Hi Leanne! What can I help you with today?';
      if (window.CoachUI && typeof window.CoachUI.showCoachReply === 'function') {
        window.CoachUI.showCoachReply(greet);
      }
      speak(greet);
      return;
    }

    if (/\b(pause|hold on|wait)\b/.test(lower) && state.activeRoutine) {
      pauseRoutine();
      return;
    }
    if (/\b(resume|continue|keep going|unpause)\b/.test(lower) && state.activeRoutine && !state.isRunning) {
      resumeRoutine();
      return;
    }
    if (/\b(next|skip)\b/.test(lower) && state.activeRoutine) {
      nextStep();
      return;
    }
    if (/\b(stop|done|finish|end routine)\b/.test(lower) && state.activeRoutine) {
      stopRoutine(true);
      return;
    }
    if (/\b(morning|wake)\b/.test(lower) && /\b(start|begin|routine|stretch)\b/.test(lower)) {
      startRoutine('morning-wake');
      return;
    }
    if (/\b(neck|shoulder|desk|back)\b/.test(lower) && /\b(start|begin|routine|stretch|relief)\b/.test(lower)) {
      startRoutine('neck-desk-relief');
      return;
    }
    if (/\b(chair|balance|strength|leg)\b/.test(lower) && /\b(start|begin|routine|workout)\b/.test(lower)) {
      startRoutine('chair-strength');
      return;
    }
    if (/\b(evening|night|wind down|relax)\b/.test(lower) && /\b(start|begin|routine|stretch)\b/.test(lower)) {
      startRoutine('evening-winddown');
      return;
    }

    if (/^(log|note|check in|i feel|feeling)\b/.test(lower)) {
      logVoiceCheckin(text);
      var ack = 'Got it—I logged that note for you.';
      if (window.CoachUI && typeof window.CoachUI.showCoachReply === 'function') {
        window.CoachUI.showCoachReply(ack);
      }
      speak(ack);
      return;
    }

    var reply = await askGeminiCoach(text);
    if (window.CoachUI && typeof window.CoachUI.showCoachReply === 'function') {
      window.CoachUI.showCoachReply(reply);
    }
    speak(reply);
  }

  function startListening() {
    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      var msg = 'Voice recognition is not supported in this browser—type your question below anytime.';
      if (window.CoachUI && typeof window.CoachUI.showCoachReply === 'function') {
        window.CoachUI.showCoachReply(msg);
      }
      return;
    }

    if (state.recognition) {
      try { state.recognition.abort(); } catch (e) {}
    }

    var rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    state.recognition = rec;
    state.isListening = true;
    syncUI();

    rec.onresult = function (event) {
      var transcript = event.results && event.results[0] && event.results[0][0] ? event.results[0][0].transcript : '';
      state.isListening = false;
      syncUI();
      if (transcript) {
        if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
          window.CoachUI.openDrawer();
        }
        handleVoiceTranscript(transcript);
      }
    };

    rec.onerror = function () {
      state.isListening = false;
      syncUI();
    };

    rec.onend = function () {
      state.isListening = false;
      syncUI();
      if (state.wakeWordEnabled && !state.isSpeaking) {
        setTimeout(function () {
          if (state.wakeWordEnabled && !state.isListening) startListening();
        }, 500);
      }
    };

    try {
      rec.start();
    } catch (e) {
      state.isListening = false;
      syncUI();
    }
  }

  function toggleWakeWord() {
    state.wakeWordEnabled = !state.wakeWordEnabled;
    if (state.wakeWordEnabled) {
      startListening();
    } else if (state.recognition) {
      try { state.recognition.abort(); } catch (e) {}
      state.isListening = false;
    }
    syncUI();
  }

  function updateFallbackStatusBadge(activeProvider) {
    var badge = document.getElementById('wc-fallback-badge');
    var info = document.getElementById('wc-fallback-status');
    var hasBackup = !!(getGroqKey() || getOpenRouterKey());
    if (badge) {
      badge.textContent = hasBackup ? 'Fallback Armed' : 'Gemini Only';
      badge.style.background = hasBackup ? '#78BE20' : '#475569';
    }
    if (info && activeProvider) {
      info.textContent = 'Last answered via: ' + activeProvider;
    }
  }

  function mountFallbackSettingsCard() {
    var mountTarget = document.getElementById('family-voice-picker-mount');
    if (!mountTarget || !mountTarget.parentElement) return;
    if (document.getElementById('wc-fallback-card')) return;

    var card = document.createElement('div');
    card.id = 'wc-fallback-card';
    card.style.cssText = 'background:#1E293B; color:#FFFFFF; border-radius:14px; padding:12px; margin-top:10px; border:1px solid #334155;';

    var headerRow = document.createElement('div');
    headerRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;';

    var title = document.createElement('strong');
    title.style.fontSize = '0.88rem';
    title.textContent = 'Free Chat Fallback (Groq / OpenRouter)';

    var badge = document.createElement('span');
    badge.id = 'wc-fallback-badge';
    var armed = !!(getGroqKey() || getOpenRouterKey());
    badge.textContent = armed ? 'Fallback Armed' : 'Gemini Only';
    badge.style.cssText = 'background:' + (armed ? '#78BE20' : '#475569') + '; color:#FFFFFF; font-size:0.7rem; font-weight:700; padding:3px 8px; border-radius:999px; white-space:nowrap;';

    headerRow.appendChild(title);
    headerRow.appendChild(badge);
    card.appendChild(headerRow);

    var desc = document.createElement('div');
    desc.style.cssText = 'font-size:0.76rem; color:#CBD5E1; margin-bottom:8px; line-height:1.35;';
    desc.textContent = 'Automatically answers Q&A if Google AI Studio hits its free rate limit.';
    card.appendChild(desc);

    var groqInput = document.createElement('input');
    groqInput.type = 'password';
    groqInput.id = 'wc-groq-key';
    groqInput.placeholder = 'Optional Free Groq Key (gsk_...)';
    groqInput.value = getGroqKey();
    groqInput.style.cssText = 'width:100%; box-sizing:border-box; padding:8px 10px; border-radius:10px; border:1px solid #475569; background:#0F172A; color:#FFFFFF; font-size:0.84rem; margin-bottom:6px;';
    card.appendChild(groqInput);

    var orInput = document.createElement('input');
    orInput.type = 'password';
    orInput.id = 'wc-openrouter-key';
    orInput.placeholder = 'Optional Free OpenRouter Key (sk-or-v1-...)';
    orInput.value = getOpenRouterKey();
    orInput.style.cssText = 'width:100%; box-sizing:border-box; padding:8px 10px; border-radius:10px; border:1px solid #475569; background:#0F172A; color:#FFFFFF; font-size:0.84rem; margin-bottom:8px;';
    card.appendChild(orInput);

    var statusLine = document.createElement('div');
    statusLine.id = 'wc-fallback-status';
    statusLine.style.cssText = 'font-size:0.76rem; color:#A7F3D0; margin-bottom:8px; min-height:16px; word-break:break-word;';
    var lastProv = localStorage.getItem(STORAGE_KEYS.LAST_PROVIDER);
    if (lastProv) statusLine.textContent = 'Last answered via: ' + lastProv;
    card.appendChild(statusLine);

    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex; gap:8px;';

    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.textContent = 'Save Fallback Keys';
    saveBtn.style.cssText = 'flex:1; background:#78BE20; color:#FFFFFF; border:none; border-radius:10px; padding:9px; font-weight:800; font-size:0.84rem; cursor:pointer;';
    saveBtn.addEventListener('click', function () {
      var res = saveFallbackKeys(groqInput.value, orInput.value);
      groqInput.value = res.groqKey;
      orInput.value = res.openRouterKey;
      updateFallbackStatusBadge('');
      statusLine.style.color = '#A7F3D0';
      statusLine.textContent = res.hasFallback ? 'Fallback keys saved and armed.' : 'Fallback keys cleared (using Gemini only).';
    });

    var testBtn = document.createElement('button');
    testBtn.type = 'button';
    testBtn.textContent = 'Test Q&A';
    testBtn.style.cssText = 'background:#F37021; color:#FFFFFF; border:none; border-radius:10px; padding:9px 12px; font-weight:800; font-size:0.84rem; cursor:pointer;';
    testBtn.addEventListener('click', async function () {
      saveFallbackKeys(groqInput.value, orInput.value);
      updateFallbackStatusBadge('');
      statusLine.style.color = '#FDE68A';
      statusLine.textContent = 'Testing live Q&A connection...';
      var reply = await askGeminiCoach('Give Leanne a warm one-sentence wellness encouragement.');
      var used = localStorage.getItem(STORAGE_KEYS.LAST_PROVIDER) || 'Offline';
      statusLine.style.color = '#A7F3D0';
      statusLine.textContent = 'Connected via ' + used + ': "' + reply + '"';
      speak(reply);
    });

    btnRow.appendChild(saveBtn);
    btnRow.appendChild(testBtn);
    card.appendChild(btnRow);

    mountTarget.parentElement.appendChild(card);
  }

  function ensureFloatingCoachBadge() {
    if (document.getElementById('wc-floating-ready-badge')) return;
    if (!document.body) return;

    var pill = document.createElement('button');
    pill.id = 'wc-floating-ready-badge';
    pill.type = 'button';
    pill.title = 'Open Wellness Coach';
    pill.style.cssText = 'position:fixed; right:18px; bottom:78px; z-index:99999; display:flex; align-items:center; gap:9px; background:#1E293B; color:#FFFFFF; border:2px solid #F37021; border-radius:999px; padding:6px 14px 6px 6px; box-shadow:0 10px 26px rgba(15,23,42,0.34); cursor:pointer; font-family:inherit;';

    var avatar = document.createElement('img');
    avatar.src = './coach-avatar.png';
    avatar.alt = 'Coach';
    avatar.style.cssText = 'width:34px; height:34px; border-radius:50%; object-fit:cover; border:2px solid #78BE20; background:#F8FAFC;';

    var textCol = document.createElement('div');
    textCol.style.cssText = 'display:flex; flex-direction:column; align-items:flex-start; text-align:left; line-height:1.15;';

    var topLine = document.createElement('span');
    topLine.style.cssText = 'font-size:0.78rem; font-weight:800; color:#FFFFFF; display:flex; align-items:center; gap:5px;';

    var dot = document.createElement('span');
    dot.style.cssText = 'width:8px; height:8px; border-radius:50%; background:#78BE20; display:inline-block;';
    topLine.appendChild(dot);
    topLine.appendChild(document.createTextNode('Coach Ready'));

    var subLine = document.createElement('span');
    subLine.style.cssText = 'font-size:0.68rem; color:#CBD5E1; font-weight:600;';
    subLine.textContent = (getGroqKey() || getOpenRouterKey()) ? '3D + Fallback Armed' : '3D Coach Armed';

    textCol.appendChild(topLine);
    textCol.appendChild(subLine);

    pill.appendChild(avatar);
    pill.appendChild(textCol);

    pill.addEventListener('click', function () {
      if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
        window.CoachUI.openDrawer();
      }
    });

    document.body.appendChild(pill);
  }

  function setupSmartDockAndGreeting() {
    var greetingText = 'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.';

    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target) return;
      var btn = target.closest ? target.closest('button, [role="tab"], a') : target;
      if (!btn) return;
      var label = String(btn.textContent || btn.getAttribute('aria-label') || '').toLowerCase();

      if (/\b(check-?in|food|hydration|insights|visit summary|settings|gear)\b/.test(label)) {
        if (window.CoachUI && typeof window.CoachUI.closeDrawer === 'function') {
          window.CoachUI.closeDrawer();
          state.smartMinimized = true;
        }
      }
    }, true);

    setTimeout(function () {
      if (state.autoGreeted) return;
      state.autoGreeted = true;
      if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
        window.CoachUI.openDrawer();
      }
      if (window.CoachUI && typeof window.CoachUI.showCoachReply === 'function') {
        window.CoachUI.showCoachReply(greetingText);
      }
      speak(greetingText);
    }, 650);
  }

  function startDOMWatcher() {
    ensureFloatingCoachBadge();
    mountFallbackSettingsCard();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      var obs = new MutationObserver(function () {
        ensureFloatingCoachBadge();
        mountFallbackSettingsCard();
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  function getState() {
    return Object.assign({}, state);
  }

  window.WellnessCoach = {
    getAllRoutines: getAllRoutines,
    saveCustomRoutine: saveCustomRoutine,
    startRoutine: startRoutine,
    pauseRoutine: pauseRoutine,
    resumeRoutine: resumeRoutine,
    nextStep: nextStep,
    stopRoutine: stopRoutine,
    toggleWakeWord: toggleWakeWord,
    startListening: startListening,
    handleVoiceTranscript: handleVoiceTranscript,
    ask: askGeminiCoach,
    saveFallbackKeys: saveFallbackKeys,
    speak: speak,
    getState: getState
  };

  function boot() {
    if (window.CoachUI && typeof window.CoachUI.init === 'function') {
      window.CoachUI.init(window.WellnessCoach);
    }
    startDOMWatcher();
    setupSmartDockAndGreeting();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
