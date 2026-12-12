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
    CHECKINS: 'wellness_checkins_v1'
  };

  var TEXT_MODELS = [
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
    geminiCooldownUntil: 0,
    lastProvider: { provider: 'Google Gemini', model: TEXT_MODELS[0], fallbackUsed: false },
    lastErrorSummary: ''
  };

  function cleanKey(raw) {
    return String(raw || '').trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
  }

  function getKeys() {
    var gemini = cleanKey(localStorage.getItem(STORAGE_KEYS.GEMINI_KEY));
    var groq = cleanKey(localStorage.getItem(STORAGE_KEYS.GROQ_KEY));
    var openrouter = cleanKey(localStorage.getItem(STORAGE_KEYS.OPENROUTER_KEY));

    try {
      var raw = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (!gemini && parsed && parsed.apiKey) gemini = cleanKey(parsed.apiKey);
        if (!groq && parsed && parsed.groqApiKey) groq = cleanKey(parsed.groqApiKey);
        if (!openrouter && parsed && parsed.openrouterApiKey) openrouter = cleanKey(parsed.openrouterApiKey);
      }
    } catch (e) {}

    return { gemini: gemini, groq: groq, openrouter: openrouter };
  }

  function saveKeys(opts) {
    if (!opts) return;
    if (opts.gemini !== undefined) {
      var k = cleanKey(opts.gemini);
      localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, k);
      if (window.FamilyVoice && typeof window.FamilyVoice.setApiKey === 'function') {
        window.FamilyVoice.setApiKey(k);
      } else if (k.length >= 15) {
        localStorage.setItem(STORAGE_KEYS.USE_GEMINI, 'true');
      }
    }
    if (opts.groq !== undefined) localStorage.setItem(STORAGE_KEYS.GROQ_KEY, cleanKey(opts.groq));
    if (opts.openrouter !== undefined) localStorage.setItem(STORAGE_KEYS.OPENROUTER_KEY, cleanKey(opts.openrouter));

    try {
      var raw = localStorage.getItem(STORAGE_KEYS.MAIN_DATA);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (opts.gemini !== undefined) parsed.apiKey = cleanKey(opts.gemini);
        if (opts.groq !== undefined) parsed.groqApiKey = cleanKey(opts.groq);
        if (opts.openrouter !== undefined) parsed.openrouterApiKey = cleanKey(opts.openrouter);
        localStorage.setItem(STORAGE_KEYS.MAIN_DATA, JSON.stringify(parsed));
      }
    } catch (e) {}
  }

  (function ingestUrlKeys() {
    try {
      var params = new URLSearchParams(window.location.search);
      var gKey = params.get('key') || params.get('apikey') || params.get('geminiKey');
      var groqKey = params.get('groqKey') || params.get('groq');
      var orKey = params.get('orKey') || params.get('openrouterKey') || params.get('openrouter');

      var changed = false;
      if (gKey) { saveKeys({ gemini: gKey }); changed = true; }
      if (groqKey) { saveKeys({ groq: groqKey }); changed = true; }
      if (orKey) { saveKeys({ openrouter: orKey }); changed = true; }

      if (changed) {
        ['key', 'apikey', 'geminiKey', 'groqKey', 'groq', 'orKey', 'openrouterKey', 'openrouter'].forEach(function (p) {
          params.delete(p);
        });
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

    // Immediately bring the 3D coach stage into view and show speaking glow whenever she talks
    revealCoachWhileSpeaking();

    var finish = function () {
      state.isSpeaking = false;
      setCoachSpeakingGlow(false);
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

  function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
      if (!state.wakeLock) {
        navigator.wakeLock.request('screen').then(function (lock) {
          state.wakeLock = lock;
          state.wakeLock.addEventListener('release', function () {
            state.wakeLock = null;
          });
        }).catch(function () {});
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
    if (window.FamilyVoice && typeof window.FamilyVoice.playChime === 'function') {
      window.FamilyVoice.playChime('start');
    }
    state.activeRoutine = routine;
    state.stepIndex = 0;
    loadStep(0, true);
  }

  function loadStep(index, autoStart) {
    if (!state.activeRoutine) return;
    var step = state.activeRoutine.steps[index];
    if (!step) {
      completeRoutine();
      return;
    }
    state.stepIndex = index;
    state.secondsLeft = Number(step.duration) || 40;
    speak(step.name + '. ' + (step.cue || ''));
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
    state.timerId = setInterval(function () {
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
    var target = Math.max(0, state.stepIndex - 1);
    loadStep(target, state.isRunning);
  }

  function completeRoutine() {
    var finished = state.activeRoutine;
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
      speak('Wonderful job completing ' + finished.title + '. Take a sip of water and enjoy the rest of your day.');
    }
    syncUI();
  }

  function logWorkoutSession(routine) {
    try {
      var sessions = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSIONS) || '[]');
      var totalSec = routine.steps.reduce(function (acc, s) { return acc + (Number(s.duration) || 40); }, 0);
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
      var list = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHECKINS) || '[]');
      var record = Object.assign({}, entry, { timestamp: new Date().toISOString(), source: 'voice-coach' });
      list.unshift(record);
      localStorage.setItem(STORAGE_KEYS.CHECKINS, JSON.stringify(list.slice(0, 200)));
      window.dispatchEvent(new CustomEvent('wellness:data-updated', { detail: { type: 'checkin', entry: entry } }));
    } catch (e) {}
  }

  function isRateLimitError(status, message) {
    if (status === 429 || status === 503) return true;
    var lower = String(message || '').toLowerCase();
    return (
      lower.indexOf('429') !== -1 ||
      lower.indexOf('rate limit') !== -1 ||
      lower.indexOf('quota') !== -1 ||
      lower.indexOf('resource_exhausted') !== -1 ||
      lower.indexOf('too many requests') !== -1
    );
  }

  async function callOpenAICompatible(cfg) {
    var headers = Object.assign({
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + cfg.apiKey
    }, cfg.extraHeaders || {});

    var res = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: cfg.systemPrompt },
          { role: 'user', content: cfg.promptText }
        ],
        temperature: 0.7,
        max_tokens: 350
      })
    });

    if (!res.ok) {
      var errJson = await res.json().catch(function () { return {}; });
      var err = new Error((errJson && errJson.error && errJson.error.message) || ('HTTP ' + res.status));
      err.status = res.status;
      throw err;
    }

    var data = await res.json();
    var reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
      ? data.choices[0].message.content.trim()
      : '';
    return reply ? reply.replace(/\*+/g, '') : null;
  }

  async function askGeminiCoach(promptText) {
    state.lastErrorSummary = '';
    if (!navigator.onLine) {
      state.lastErrorSummary = 'Browser appears offline.';
      return null;
    }

    var keys = getKeys();
    var errors = [];

    if (!keys.gemini && !keys.groq && !keys.openrouter) {
      state.lastErrorSummary = 'No API keys found in storage.';
      return null;
    }

    var snapshot = buildWellnessSnapshot();
    var systemParts = [
      "You are Leanne's warm, encouraging female personal wellness and gentle movement coach.",
      'Keep replies concise (2 to 3 short, natural sentences that sound great read aloud).',
      'Never give medical diagnoses; suggest gentle, practical everyday wellness steps.'
    ];
    if (snapshot) systemParts.push('Current wellness context: ' + snapshot);
    var systemPrompt = systemParts.join(' ');

    var fullUserPrompt = systemPrompt + ' Leanne said: "' + promptText + '"';
    var geminiInCooldown = Date.now() < state.geminiCooldownUntil;

    if (keys.gemini && !geminiInCooldown) {
      for (var i = 0; i < TEXT_MODELS.length; i++) {
        var gModel = TEXT_MODELS[i];
        try {
          var gUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + gModel + ':generateContent?key=' + encodeURIComponent(keys.gemini);
          var gRes = await fetch(gUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: fullUserPrompt }] }]
            })
          });
          if (!gRes.ok) {
            var gErr = await gRes.json().catch(function () { return {}; });
            var gMsg = (gErr && gErr.error && gErr.error.message) || ('HTTP ' + gRes.status);
            errors.push('Gemini (' + gModel + '): ' + gMsg);
            if (isRateLimitError(gRes.status, gMsg)) {
              state.geminiCooldownUntil = Date.now() + 60000;
              break;
            }
            continue;
          }
          var gData = await gRes.json();
          var gReply = gData && gData.candidates && gData.candidates[0] && gData.candidates[0].content && gData.candidates[0].content.parts && gData.candidates[0].content.parts[0] && gData.candidates[0].content.parts[0].text
            ? gData.candidates[0].content.parts[0].text.trim()
            : '';
          if (gReply) {
            state.lastProvider = { provider: 'Google Gemini', model: gModel, fallbackUsed: false };
            return gReply.replace(/\*+/g, '');
          }
        } catch (e) {
          errors.push('Gemini (' + gModel + '): ' + (e && e.message ? e.message : 'Network error'));
        }
      }
    }

    if (keys.groq) {
      for (var j = 0; j < GROQ_MODELS.length; j++) {
        var groqModel = GROQ_MODELS[j];
        try {
          var groqReply = await callOpenAICompatible({
            endpoint: 'https://api.groq.com/openai/v1/chat/completions',
            apiKey: keys.groq,
            model: groqModel,
            systemPrompt: systemPrompt,
            promptText: promptText
          });
          if (groqReply) {
            state.lastProvider = { provider: 'Groq Free Fallback', model: groqModel, fallbackUsed: true };
            return groqReply;
          }
        } catch (e) {
          errors.push('Groq (' + groqModel + '): ' + (e && e.message ? e.message : 'Error'));
        }
      }
    }

    if (keys.openrouter) {
      for (var k = 0; k < OPENROUTER_MODELS.length; k++) {
        var orModel = OPENROUTER_MODELS[k];
        try {
          var orReply = await callOpenAICompatible({
            endpoint: 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: keys.openrouter,
            model: orModel,
            systemPrompt: systemPrompt,
            promptText: promptText,
            extraHeaders: {
              'HTTP-Referer': window.location.origin || 'https://localhost',
              'X-Title': "Leanne's Wellness Helper"
            }
          });
          if (orReply) {
            state.lastProvider = { provider: 'OpenRouter Free Fallback', model: orModel, fallbackUsed: true };
            return orReply;
          }
        } catch (e) {
          errors.push('OpenRouter (' + orModel + '): ' + (e && e.message ? e.message : 'Error'));
        }
      }
    }

    if (keys.gemini && geminiInCooldown) {
      try {
        var retryModel = TEXT_MODELS[0];
        var rUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + retryModel + ':generateContent?key=' + encodeURIComponent(keys.gemini);
        var rRes = await fetch(rUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: fullUserPrompt }] }]
          })
        });
        if (rRes.ok) {
          var rData = await rRes.json();
          var rReply = rData && rData.candidates && rData.candidates[0] && rData.candidates[0].content && rData.candidates[0].content.parts && rData.candidates[0].content.parts[0] && rData.candidates[0].content.parts[0].text
            ? rData.candidates[0].content.parts[0].text.trim()
            : '';
          if (rReply) {
            state.geminiCooldownUntil = 0;
            state.lastProvider = { provider: 'Google Gemini', model: retryModel, fallbackUsed: false };
            return rReply.replace(/\*+/g, '');
          }
        }
      } catch (e) {}
    }

    state.lastErrorSummary = errors.slice(0, 3).join(' | ');
    return null;
  }

  async function handleVoiceTranscript(rawTranscript) {
    var clean = (rawTranscript || '').trim();
    if (!clean) return;
    var lower = clean.toLowerCase();

    if (window.CoachUI && typeof window.CoachUI.appendMessage === 'function') {
      window.CoachUI.appendMessage('user', clean);
    }

    if (lower.indexOf('start morning') !== -1 || lower.indexOf('wake up') !== -1) {
      startRoutine('morning-wake');
      return;
    }
    if (lower.indexOf('neck') !== -1 || lower.indexOf('upper back') !== -1 || lower.indexOf('desk') !== -1) {
      startRoutine('neck-desk-relief');
      return;
    }
    if (lower.indexOf('start chair') !== -1 || lower.indexOf('balance') !== -1 || lower.indexOf('strength') !== -1) {
      startRoutine('chair-strength');
      return;
    }
    if (lower.indexOf('evening') !== -1 || lower.indexOf('wind down') !== -1 || lower.indexOf('tension') !== -1) {
      startRoutine('evening-winddown');
      return;
    }
    if (lower === 'pause' || lower.indexOf('pause timer') !== -1 || lower.indexOf('hold on') !== -1) {
      pauseTimer();
      replyToUser('Paused. Say resume whenever you are ready.');
      return;
    }
    if (lower === 'resume' || lower.indexOf('continue') !== -1) {
      resumeTimer();
      replyToUser('Resuming your routine.');
      return;
    }
    if (lower.indexOf('next step') !== -1 || lower === 'next' || lower === 'skip') {
      nextStep();
      return;
    }
    if (lower.indexOf('stop routine') !== -1 || lower.indexOf('finish routine') !== -1 || lower === 'done') {
      completeRoutine();
      return;
    }

    if (lower.indexOf('log ') === 0 || lower.indexOf('drank ') !== -1 || lower.indexOf('took my') !== -1 || lower.indexOf('feeling ') !== -1) {
      if (window.NutritionCoach && typeof window.NutritionCoach.handleVoiceLog === 'function') {
        var result = window.NutritionCoach.handleVoiceLog(clean);
        if (result && result.reply) {
          replyToUser(result.reply);
          return;
        }
      }
      logQuickCheckIn({ note: clean });
      replyToUser('Got it—I logged "' + clean + '" to your daily wellness notes.');
      return;
    }

    if (window.NutritionCoach && typeof window.NutritionCoach.answerQuery === 'function') {
      var nutritionReply = window.NutritionCoach.answerQuery(clean);
      if (nutritionReply) {
        replyToUser(nutritionReply);
        return;
      }
    }

    var aiReply = await askGeminiCoach(clean);
    if (aiReply) {
      replyToUser(aiReply);
      return;
    }

    var fallback = "I'm right here with you. Take a slow breath, stay hydrated, and let me know if you'd like to start a gentle stretch or log how you're feeling.";
    if (lower.indexOf('tired') !== -1 || lower.indexOf('fatigue') !== -1 || lower.indexOf('sore') !== -1) {
      fallback = "Listen to your body today. A glass of water and our three-minute Evening Tension Release can help gently restore your energy without overdoing it.";
    } else if (lower.indexOf('water') !== -1 || lower.indexOf('hydrate') !== -1) {
      fallback = "Sipping water steadily throughout the day supports your joints, focus, and energy. Just say 'log water' whenever you finish a glass.";
    } else if (lower.indexOf('how am i') !== -1 || lower.indexOf('progress') !== -1 || lower.indexOf('summary') !== -1) {
      var snap = buildWellnessSnapshot();
      if (snap) {
        fallback = 'Here is where things stand: ' + snap + ' Keep taking it one gentle step at a time!';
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
    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return null;
    var rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onstart = function () {
      state.isListening = true;
      syncUI();
    };

    rec.onresult = function (event) {
      var transcript = (event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript) || '';
      if (!transcript) return;
      if (state.wakeWordEnabled && !state.activeRoutine) {
        var lower = transcript.toLowerCase();
        if (lower.indexOf('hey coach') !== -1 || lower.indexOf('hi coach') !== -1 || lower.indexOf('okay coach') !== -1) {
          var stripped = transcript.replace(/^(hey|hi|okay|ok)\s+coach[.,\s]*/i, '').trim();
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

    rec.onerror = function () {
      state.isListening = false;
      syncUI();
    };

    rec.onend = function () {
      state.isListening = false;
      syncUI();
      if (state.wakeWordEnabled && !state.isSpeaking) {
        setTimeout(function () {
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
    var now = new Date();
    var isDec25 = now.getMonth() === 11 && now.getDate() === 25;
    if (!isDec25) return;
    if (localStorage.getItem(STORAGE_KEYS.XMAS_SHOWN) === '1') return;

    localStorage.setItem(STORAGE_KEYS.XMAS_SHOWN, '1');
    setTimeout(function () {
      if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
        window.CoachUI.openDrawer();
      }
      replyToUser("Merry Christmas, Babydoll! Wishing you a peaceful, joyful morning—whenever you're ready, we've got One More Chance to make today feel wonderful.");
    }, 900);
  }

  function ensureFloatingCoachBadge() {
    if (document.getElementById('wc-floating-coach-pip')) return;

    var pip = document.createElement('div');
    pip.id = 'wc-floating-coach-pip';
    pip.title = 'Tap to open Wellness Coach';
    pip.style.cssText = 'position:fixed; bottom:78px; right:18px; z-index:99999; display:flex; align-items:center; gap:10px; background:#26303D; color:#FFFFFF; border:2px solid #78BE20; border-radius:999px; padding:5px 14px 5px 5px; box-shadow:0 10px 26px rgba(15,23,42,0.34); cursor:pointer; transition:transform 0.18s ease, box-shadow 0.18s ease;';

    var avatarWrap = document.createElement('div');
    avatarWrap.style.cssText = 'position:relative; width:52px; height:52px; border-radius:50%; overflow:hidden; border:2px solid #78BE20; background:#F8FAFC; flex-shrink:0;';

    var img = document.createElement('img');
    img.src = 'coach-avatar.png';
    img.alt = 'Wellness Coach';
    img.style.cssText = 'width:100%; height:100%; object-fit:cover; object-position:top center; display:block;';
    avatarWrap.appendChild(img);

    var dot = document.createElement('span');
    dot.id = 'wc-pip-dot';
    dot.style.cssText = 'position:absolute; bottom:1px; right:1px; width:12px; height:12px; border-radius:50%; background:#78BE20; border:2px solid #26303D;';
    avatarWrap.appendChild(dot);

    var textCol = document.createElement('div');
    textCol.style.cssText = 'display:flex; flex-direction:column; line-height:1.2;';

    var title = document.createElement('span');
    title.style.cssText = 'font-weight:800; font-size:0.84rem; color:#FFFFFF;';
    title.textContent = 'Coach Ready';

    var sub = document.createElement('span');
    sub.id = 'wc-pip-sub';
    sub.style.cssText = 'font-size:0.72rem; color:#A3E635; font-weight:700;';
    var keys = getKeys();
    sub.textContent = (keys.gemini || keys.openrouter || keys.groq) ? 'AI + Fallback Armed' : 'Tap to Chat';

    textCol.appendChild(title);
    textCol.appendChild(sub);

    pip.appendChild(avatarWrap);
    pip.appendChild(textCol);

    pip.addEventListener('mouseenter', function () {
      pip.style.transform = 'translateY(-2px)';
    });
    pip.addEventListener('mouseleave', function () {
      pip.style.transform = 'translateY(0)';
    });
    pip.addEventListener('click', function () {
      if (window.CoachUI && typeof window.CoachUI.openDrawer === 'function') {
        window.CoachUI.openDrawer();
      } else {
        var allBtns = document.querySelectorAll('button');
        for (var i = 0; i < allBtns.length; i++) {
          if (/coach/i.test(allBtns[i].textContent || '') && !allBtns[i].closest('#wc-floating-coach-pip')) {
            allBtns[i].click();
            break;
          }
        }
      }
    });

    document.body.appendChild(pip);
  }

  function findCoachStage() {
    var byId = document.getElementById('coach-stage-box')
      || document.getElementById('coach-3d-stage')
      || document.querySelector('[data-coach-stage]')
      || document.querySelector('.coach-stage');
    if (byId) return byId;

    var canvases = document.querySelectorAll('canvas');
    for (var i = 0; i < canvases.length; i++) {
      var c = canvases[i];
      if (c.offsetWidth >= 60 && c.offsetHeight >= 60) {
        var box = c.parentElement || c;
        if (box.parentElement && !box.parentElement.querySelector('input, textarea')) {
          var rect = box.parentElement.getBoundingClientRect();
          if (rect.height > 80 && rect.height < 420) {
            return box.parentElement;
          }
        }
        return box;
      }
    }
    return null;
  }

  function setCoachSpeakingGlow(isTalking) {
    var stage = findCoachStage();
    if (!stage) return;
    if (isTalking) {
      stage.style.outline = '3px solid #F37021';
      stage.style.boxShadow = '0 0 0 4px rgba(120, 190, 32, 0.45), 0 12px 26px rgba(15, 23, 42, 0.35)';
    } else {
      stage.style.outline = '';
      stage.style.boxShadow = '0 8px 18px rgba(15, 23, 42, 0.22)';
    }
  }

  function revealCoachWhileSpeaking() {
    pinCoachAvatarStage();
    var stage = findCoachStage();
    if (!stage) return;

    setCoachSpeakingGlow(true);

    // Ensure the stage is never collapsed to 0px and smoothly scroll the drawer back up so her face & lip-sync are front and center!
    stage.style.display = '';
    stage.style.minHeight = '195px';

    var parent = stage.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      var cs = window.getComputedStyle(parent);
      if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight + 10) {
        parent.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      }
      parent = parent.parentElement;
    }
  }

  function pinCoachAvatarStage() {
    var stage = findCoachStage();
    if (!stage) return;

    stage.style.position = 'sticky';
    stage.style.top = '0px';
    stage.style.zIndex = '45';
    stage.style.width = '100%';
    stage.style.boxSizing = 'border-box';
    stage.style.minHeight = '185px';
    if (!state.isSpeaking) {
      stage.style.boxShadow = '0 8px 18px rgba(15, 23, 42, 0.22)';
    }

    var parent = stage.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      var cs = window.getComputedStyle(parent);
      var ovY = cs.overflowY;
      if (ovY === 'auto' || ovY === 'scroll') {
        if (!stage.dataset.wcScrollBound) {
          stage.dataset.wcScrollBound = '1';
          stage.style.transition = 'min-height 0.18s ease, height 0.18s ease';
          var scroller = parent;
          scroller.addEventListener('scroll', function () {
            if (scroller.scrollTop > 30 && !state.isSpeaking) {
              stage.style.minHeight = '155px';
              stage.style.height = '155px';
            } else {
              stage.style.minHeight = '195px';
              stage.style.height = '';
            }
          }, { passive: true });
        }
        break;
      }
      if (ovY === 'hidden' || ovY === 'clip') {
        parent.style.overflow = 'visible';
      }
      parent = parent.parentElement;
    }
  }

  function findVoiceSettingsCard() {
    var badge = document.getElementById('fv-mode-badge');
    if (badge && badge.parentElement && badge.parentElement.parentElement) {
      return badge.parentElement.parentElement;
    }
    var audBtn = document.getElementById('fv-audition-btn');
    if (audBtn && audBtn.parentElement && audBtn.parentElement.parentElement) {
      return audBtn.parentElement.parentElement;
    }
    return null;
  }

  function mountFallbackSettingsCard() {
    if (document.getElementById('wc-fallback-settings-card')) return true;

    var voiceCard = findVoiceSettingsCard();
    if (!voiceCard || !voiceCard.parentElement) return false;

    var keys = getKeys();
    var activeVoice = (localStorage.getItem(STORAGE_KEYS.VOICE_NAME) || 'Aoede').trim();
    var hasBackup = Boolean(keys.groq || keys.openrouter);

    var card = document.createElement('div');
    card.id = 'wc-fallback-settings-card';
    card.style.cssText = 'background:#26303D; color:#FFFFFF; border-radius:14px; padding:12px; margin-top:10px;';

    var header = document.createElement('div');
    header.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;';

    var title = document.createElement('strong');
    title.style.fontSize = '0.9rem';
    title.textContent = 'Free Chat Fallback (Groq / OpenRouter)';

    var badgeEl = document.createElement('span');
    badgeEl.id = 'wc-fb-badge';
    badgeEl.style.cssText = 'color:#FFFFFF; font-size:0.72rem; font-weight:700; padding:4px 9px; border-radius:999px; white-space:nowrap;';
    badgeEl.style.background = hasBackup ? '#78BE20' : '#4E5A47';
    badgeEl.textContent = hasBackup ? 'Fallback Armed' : 'Optional Backup';

    header.appendChild(title);
    header.appendChild(badgeEl);
    card.appendChild(header);

    var desc = document.createElement('p');
    desc.style.cssText = 'font-size:0.78rem; color:#CBD5E1; margin:0 0 10px 0; line-height:1.4;';
    desc.textContent = 'Google AI Studio handles your neural voice (' + activeVoice + ', cached locally) and primary Q&A. Add a free Groq or OpenRouter key so coaching answers keep flowing if Gemini ever hits a rate limit.';
    card.appendChild(desc);

    var groqLabel = document.createElement('label');
    groqLabel.style.cssText = 'display:block; font-size:0.76rem; color:#E2E8F0; margin-bottom:4px;';
    groqLabel.textContent = 'Free Groq API Key (gsk_...)';
    card.appendChild(groqLabel);

    var groqInput = document.createElement('input');
    groqInput.type = 'password';
    groqInput.id = 'wc-groq-key-input';
    groqInput.value = keys.groq;
    groqInput.placeholder = 'gsk_...';
    groqInput.style.cssText = 'width:100%; box-sizing:border-box; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.85rem; margin-bottom:8px;';
    card.appendChild(groqInput);

    var orLabel = document.createElement('label');
    orLabel.style.cssText = 'display:block; font-size:0.76rem; color:#E2E8F0; margin-bottom:4px;';
    orLabel.textContent = 'Free OpenRouter API Key (sk-or-...)';
    card.appendChild(orLabel);

    var orInput = document.createElement('input');
    orInput.type = 'password';
    orInput.id = 'wc-or-key-input';
    orInput.value = keys.openrouter;
    orInput.placeholder = 'sk-or-v1-...';
    orInput.style.cssText = 'width:100%; box-sizing:border-box; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.85rem; margin-bottom:10px;';
    card.appendChild(orInput);

    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex; gap:8px;';

    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.id = 'wc-save-fb-btn';
    saveBtn.style.cssText = 'flex:1; background:#F37021; color:#FFFFFF; border:none; border-radius:10px; padding:10px; font-weight:800; font-size:0.86rem; cursor:pointer;';
    saveBtn.textContent = 'Save Fallback Keys';

    var testBtn = document.createElement('button');
    testBtn.type = 'button';
    testBtn.id = 'wc-test-fb-btn';
    testBtn.style.cssText = 'background:#475569; color:#FFFFFF; border:none; border-radius:10px; padding:10px 12px; font-weight:700; font-size:0.84rem; cursor:pointer;';
    testBtn.textContent = 'Test Q&A';

    btnRow.appendChild(saveBtn);
    btnRow.appendChild(testBtn);
    card.appendChild(btnRow);

    var statusEl = document.createElement('div');
    statusEl.id = 'wc-fb-status';
    statusEl.style.cssText = 'display:none; margin-top:8px; font-size:0.78rem; padding:8px 10px; border-radius:8px; line-height:1.35; word-break:break-word;';
    card.appendChild(statusEl);

    voiceCard.insertAdjacentElement('afterend', card);

    saveBtn.addEventListener('click', function () {
      var groqVal = groqInput.value || '';
      var orVal = orInput.value || '';
      saveKeys({ groq: groqVal, openrouter: orVal });
      var armed = Boolean(cleanKey(groqVal) || cleanKey(orVal));
      badgeEl.textContent = armed ? 'Fallback Armed' : 'Optional Backup';
      badgeEl.style.background = armed ? '#78BE20' : '#4E5A47';
      statusEl.style.display = 'block';
      statusEl.style.background = 'rgba(120,190,32,0.22)';
      statusEl.style.border = '1px solid #78BE20';
      statusEl.textContent = armed
        ? 'Saved! Coaching Q&A will automatically fail over to Groq/OpenRouter if Gemini hits a rate limit.'
        : 'Cleared fallback keys. Using Google Gemini only.';
    });

    testBtn.addEventListener('click', async function () {
      var groqVal = groqInput.value || '';
      var orVal = orInput.value || '';
      saveKeys({ groq: groqVal, openrouter: orVal });

      statusEl.style.display = 'block';
      statusEl.style.background = 'rgba(243,112,33,0.22)';
      statusEl.style.border = '1px solid #F37021';
      statusEl.textContent = 'Testing coach Q&A...';
      var reply = await askGeminiCoach('Give me a warm, one-sentence wellness encouragement for today.');
      if (reply) {
        statusEl.style.background = 'rgba(120,190,32,0.22)';
        statusEl.style.border = '1px solid #78BE20';
        statusEl.textContent = 'Connected via ' + state.lastProvider.provider + ' (' + state.lastProvider.model + '): "' + reply + '"';
        speak(reply);
      } else {
        statusEl.style.background = 'rgba(220,38,38,0.22)';
        statusEl.style.border = '1px solid #F87171';
        statusEl.textContent = 'No response: ' + (state.lastErrorSummary || 'Check your Gemini, Groq, or OpenRouter API key above.');
      }
    });

    return true;
  }

  function watchForVoicePanel() {
    ensureFloatingCoachBadge();
    mountFallbackSettingsCard();
    pinCoachAvatarStage();
    setInterval(function () {
      ensureFloatingCoachBadge();
      mountFallbackSettingsCard();
      pinCoachAvatarStage();
    }, 500);
    if (typeof MutationObserver !== 'undefined' && document.body) {
      var observer = new MutationObserver(function () {
        ensureFloatingCoachBadge();
        mountFallbackSettingsCard();
        pinCoachAvatarStage();
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.WellnessCoach = {
    getAllRoutines: getAllRoutines,
    saveCustomRoutine: saveCustomRoutine,
    startRoutine: startRoutine,
    resumeTimer: resumeTimer,
    pauseTimer: pauseTimer,
    nextStep: nextStep,
    prevStep: prevStep,
    completeRoutine: completeRoutine,
    handleVoiceTranscript: handleVoiceTranscript,
    startListeningOnce: startListeningOnce,
    toggleWakeWord: toggleWakeWord,
    getKeys: getKeys,
    saveKeys: saveKeys,
    getLastProvider: function () { return Object.assign({}, state.lastProvider); },
    getState: function () { return Object.assign({}, state); }
  };

  function boot() {
    if (window.CoachUI && typeof window.CoachUI.init === 'function') {
      window.CoachUI.init(window.WellnessCoach);
    }
    watchForVoicePanel();
    checkChristmasMorningGreeting();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
