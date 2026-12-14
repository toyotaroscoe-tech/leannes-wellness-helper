(function () {
  const HISTORY_KEY = 'wellness_coach_history_v10';
  const LOGS_KEY = 'wellness_coach_logs_v10';
  const GEMINI_KEY_STORAGE = 'gemini_api_key';

  const CLIPS = {
    idle: 'coach-idle.mp4',
    talk: 'coach-talk.mp4',
    arms: 'coach-arms.mp4',
    squat: 'coach-squat.mp4',
    breathe: 'coach-breathe.mp4'
  };

  const ROUTINES = [
    {
      id: 'morning',
      title: 'Gentle Morning Wake-Up',
      meta: '3 min • 4 gentle moves',
      desc: 'Slow overhead reach, easy side bends, and calm breathing to loosen stiff muscles.',
      steps: [
        { clip: 'breathe', seconds: 35, cue: 'Take three slow belly breaths. Inhale through your nose for four counts, and exhale gently for six.' },
        { clip: 'arms', seconds: 45, cue: 'Reach both arms slowly overhead as you breathe in, then float them back down to your sides.' },
        { clip: 'arms', seconds: 50, cue: 'Easy side bends. Lift your right arm up and lean softly to the left, then switch sides at your own pace.' },
        { clip: 'squat', seconds: 50, cue: 'Finish with gentle mini knee bends. Keep your chest tall and only dip as far as feels comfortable.' }
      ]
    },
    {
      id: 'energy',
      title: '5-Minute Energy Lift',
      meta: '5 min • 4 light moves',
      desc: 'Shoulder rolls, arm reaches, and supported leg activation to wake up circulation.',
      steps: [
        { clip: 'arms', seconds: 60, cue: 'Roll your shoulders back in slow circles and sweep your arms wide to open your chest.' },
        { clip: 'squat', seconds: 75, cue: 'Gentle chair-hover mini squats. Press through your heels and stand tall with each breath.' },
        { clip: 'arms', seconds: 75, cue: 'Alternating overhead reaches, like picking apples gently from a high branch, one arm at a time.' },
        { clip: 'breathe', seconds: 90, cue: 'Settle your feet hip-width apart and take four deep energizing breaths to finish strong.' }
      ]
    },
    {
      id: 'calm',
      title: 'Calm & Reset Breathwork',
      meta: '3 min • 3 soothing steps',
      desc: 'Paced breathing and neck/shoulder release to lower tension right away.',
      steps: [
        { clip: 'breathe', seconds: 60, cue: 'Drop your shoulders away from your ears. Inhale for four seconds, pause two, and exhale slowly for six.' },
        { clip: 'arms', seconds: 60, cue: 'Cross-body shoulder hug. Wrap your arms around yourself, breathe into your upper back, and switch.' },
        { clip: 'breathe', seconds: 60, cue: 'Close with five quiet, unhurried breaths, letting your jaw and hands soften completely.' }
      ]
    },
    {
      id: 'legs',
      title: 'Lower Body & Hip Ease',
      meta: '4 min • 3 steady moves',
      desc: 'Supported mini squats and slow hip shifts to ease stiffness from sitting.',
      steps: [
        { clip: 'squat', seconds: 80, cue: 'Shallow, comfortable squats. Keep your weight balanced in your heels and move smoothly.' },
        { clip: 'arms', seconds: 80, cue: 'Place hands on hips or a counter for balance and gently sway side to side to loosen your lower back.' },
        { clip: 'breathe', seconds: 80, cue: 'Stand tall, shake out your legs lightly, and take three deep recovery breaths.' }
      ]
    }
  ];

  const state = {
    currentClipKey: '',
    videoCache: {},
    videoElements: {},
    history: loadJSON(HISTORY_KEY, []),
    logs: loadJSON(LOGS_KEY, []),
    lastTopic: 'morning',
    lastReply: '',
    activeRoutine: null,
    stepIndex: 0,
    remainingSeconds: 0,
    countdownInterval: null,
    watchdogInterval: null,
    lastVariantIndex: {},
    cameraMode: 'closeup',
    tvView: false
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function getSavedGeminiKey() {
    try {
      const urlKey = new URLSearchParams(window.location.search).get('key');
      if (urlKey && urlKey.trim()) {
        localStorage.setItem(GEMINI_KEY_STORAGE, urlKey.trim());
        return urlKey.trim();
      }
      return (
        localStorage.getItem(GEMINI_KEY_STORAGE) ||
        localStorage.getItem('leannes_gemini_key') ||
        localStorage.getItem('apiKey') ||
        ''
      ).trim();
    } catch (_) {
      return '';
    }
  }

  function pickNonRepeating(bucket, options) {
    const prev = state.lastVariantIndex[bucket] ?? -1;
    let idx = Math.floor(Math.random() * options.length);
    if (options.length > 1 && idx === prev) idx = (idx + 1) % options.length;
    state.lastVariantIndex[bucket] = idx;
    return options[idx];
  }

  function findModalRoot() {
    const candidates = Array.from(document.querySelectorAll('div, section, dialog, aside'));
    return (
      candidates.find((el) => /Leanne's Wellness Coach/i.test(el.textContent || '') && el.querySelector('input')) ||
      document.body
    );
  }

  function findStageContainer() {
    const modal = findModalRoot();
    const img = modal.querySelector('img[src*="coach-avatar"], img[alt*="Coach" i]');
    if (img && img.parentElement) return img.parentElement;

    const allDivs = Array.from(modal.querySelectorAll('div'));
    for (const div of allDivs) {
      if (
        div.querySelector('.coach-video-stack') ||
        (div.offsetHeight >= 180 && div.offsetHeight <= 580 && /Jacket|Close-Up|Full Body/i.test(div.textContent || ''))
      ) {
        return div;
      }
    }
    return null;
  }

  function ensureVideoStack() {
    const stage = findStageContainer();
    if (!stage) return null;

    if (getComputedStyle(stage).position === 'static') {
      stage.style.position = 'relative';
    }
    stage.style.overflow = 'hidden';

    let stack = stage.querySelector('.coach-video-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'coach-video-stack';
      stack.style.cssText = [
        'position:absolute',
        'inset:0',
        'width:100%',
        'height:100%',
        'border-radius:inherit',
        'overflow:hidden',
        'z-index:2',
        'pointer-events:none'
      ].join(';');
      stage.appendChild(stack);

      stage.querySelectorAll(':scope > video').forEach((oldV) => {
        oldV.pause();
        oldV.style.display = 'none';
      });
    }

    // Remove duplicate built-in timer pill so only one clean pill renders
    Array.from(stage.querySelectorAll('div, span')).forEach((el) => {
      if (el.classList.contains('coach-countdown-badge') || el.closest('.coach-video-stack')) return;
      const txt = (el.textContent || '').trim();
      if (/^(35s|45s|50s|60s|75s|80s|90s|\d+s)$/i.test(txt)) {
        el.style.display = 'none';
      }
    });

    stage.querySelectorAll('button').forEach((btn) => {
      btn.style.position = 'relative';
      btn.style.zIndex = '6';
    });

    ensureTimerBadge(stage);
    return stack;
  }

  function ensureTimerBadge(stage) {
    let badge = stage.querySelector('.coach-countdown-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'coach-countdown-badge';
      badge.style.cssText = [
        'position:absolute',
        'top:12px',
        'right:12px',
        'z-index:8',
        'background:rgba(17,24,39,0.86)',
        'color:#fff',
        'font-size:12px',
        'font-weight:700',
        'padding:5px 12px',
        'border-radius:999px',
        'display:none',
        'align-items:center',
        'gap:6px',
        'box-shadow:0 2px 8px rgba(0,0,0,0.25)',
        'backdrop-filter:blur(4px)'
      ].join(';');
      stage.appendChild(badge);
    }
    return badge;
  }

  function updateTimerBadge(visible, text = '') {
    const stage = findStageContainer();
    if (!stage) return;
    const badge = ensureTimerBadge(stage);
    if (!visible) {
      badge.style.display = 'none';
      return;
    }
    badge.style.display = 'inline-flex';
    badge.textContent = text;
  }

  function getOrCreateClipVideo(key) {
    const stack = ensureVideoStack();
    if (!stack) return null;

    if (state.videoElements[key] && stack.contains(state.videoElements[key])) {
      return state.videoElements[key];
    }

    const v = document.createElement('video');
    v.dataset.clipKey = key;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('autoplay', '');
    v.style.cssText = [
      'position:absolute',
      'inset:0',
      'width:100%',
      'height:100%',
      'opacity:0',
      'transition:opacity 0.25s ease, transform 0.35s ease',
      'will-change:opacity, transform'
    ].join(';');

    // Pure native GPU looping (no timeupdate seek resets that cause frame stutter)
    v.src = state.videoCache[key] || CLIPS[key];
    stack.appendChild(v);
    state.videoElements[key] = v;
    applyCameraModeToVideo(v, state.cameraMode);
    return v;
  }

  async function warmVideoBlobs() {
    const priorityOrder = ['idle', 'talk', 'arms', 'breathe', 'squat'];
    for (const key of priorityOrder) {
      const file = CLIPS[key];
      try {
        const res = await fetch(file);
        if (res.ok) {
          const blob = await res.blob();
          state.videoCache[key] = URL.createObjectURL(blob);
          const existing = state.videoElements[key];
          if (existing && !existing.src.startsWith('blob:')) {
            const wasPlaying = !existing.paused;
            existing.src = state.videoCache[key];
            if (wasPlaying) existing.play().catch(() => {});
          }
        }
      } catch (_) {}
    }
  }

  function setCoachClip(clipKey, restart = false) {
    const stack = ensureVideoStack();
    if (!stack) return;

    const key = CLIPS[clipKey] ? clipKey : 'idle';
    const target = getOrCreateClipVideo(key);
    if (!target) return;

    const changed = state.currentClipKey !== key;
    state.currentClipKey = key;

    if ((changed || restart) && target.readyState >= 1) {
      try {
        target.currentTime = 0;
      } catch (_) {}
    }

    const playPromise = target.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }

    Object.entries(state.videoElements).forEach(([k, vid]) => {
      if (k === key) {
        vid.style.opacity = '1';
        vid.style.zIndex = '2';
      } else {
        vid.style.opacity = '0';
        vid.style.zIndex = '1';
        setTimeout(() => {
          if (state.currentClipKey !== k && !vid.paused) {
            vid.pause();
          }
        }, 280);
      }
    });
  }

  function applyCameraModeToVideo(v, mode) {
    if (!v) return;
    if (mode === 'full') {
      v.style.objectFit = 'contain';
      v.style.objectPosition = 'center center';
      v.style.background = '#e7e2da';
      v.style.transformOrigin = 'center center';
      v.style.transform = 'scale(1.0)';
    } else if (mode === 'closeup') {
      v.style.objectFit = 'cover';
      v.style.objectPosition = 'center 14%';
      v.style.background = 'transparent';
      v.style.transformOrigin = 'center 14%';
      v.style.transform = 'scale(1.22)';
    } else {
      v.style.objectFit = 'cover';
      v.style.objectPosition = 'center 18%';
      v.style.background = 'transparent';
      v.style.transformOrigin = 'center 18%';
      v.style.transform = 'scale(1.02)';
    }
  }

  function applyCameraMode(mode) {
    state.cameraMode = mode;
    const stage = findStageContainer();
    if (stage && !state.tvView) {
      stage.style.height = mode === 'full' ? '440px' : '';
    }
    Object.values(state.videoElements).forEach((v) => applyCameraModeToVideo(v, mode));
    const img = stage ? stage.querySelector('img') : null;
    if (img) applyCameraModeToVideo(img, mode);
  }

  function toggleTVView(btn) {
    state.tvView = !state.tvView;
    const modal = findModalRoot();
    const stage = findStageContainer();
    if (!modal || !stage) return;

    if (state.tvView) {
      modal.dataset.prevStyle = modal.getAttribute('style') || '';
      stage.dataset.prevStyle = stage.getAttribute('style') || '';
      modal.style.maxWidth = '96vw';
      modal.style.width = '96vw';
      stage.style.height = '62vh';
      if (btn) btn.textContent = 'Exit TV';
    } else {
      modal.setAttribute('style', modal.dataset.prevStyle || '');
      stage.setAttribute('style', stage.dataset.prevStyle || '');
      applyCameraMode(state.cameraMode);
      if (btn) btn.textContent = 'TV View';
    }
  }

  function startPlaybackWatchdog() {
    if (state.watchdogInterval) return;
    state.watchdogInterval = setInterval(() => {
      const active = state.videoElements[state.currentClipKey];
      if (active && active.paused && document.visibilityState === 'visible') {
        active.play().catch(() => {});
      }
    }, 1000);
  }

  function speakAndAnimate(text, returnClip = 'idle') {
    state.lastReply = text;
    setCoachClip('talk', true);

    if (window.CoachVoice && typeof window.CoachVoice.speak === 'function') {
      window.CoachVoice.speak(text, {
        onStart: () => setCoachClip('talk', false),
        onEnd: () => {
          if (!state.activeRoutine) setCoachClip(returnClip, true);
        }
      });
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.0;
      u.pitch = 1.0;
      u.onend = () => {
        if (!state.activeRoutine) setCoachClip(returnClip, true);
      };
      window.speechSynthesis.speak(u);
    }
  }

  function formatSeconds(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function startRoutine(routineId = 'morning', announce = true) {
    stopRoutine(false);
    const routine = ROUTINES.find((r) => r.id === routineId) || ROUTINES[0];
    state.lastTopic = routine.id;
    state.activeRoutine = routine;
    state.stepIndex = 0;
    runCurrentRoutineStep(announce);
  }

  function runCurrentRoutineStep(speakStep = true) {
    const routine = state.activeRoutine;
    if (!routine) return;

    if (state.countdownInterval) {
      clearInterval(state.countdownInterval);
      state.countdownInterval = null;
    }

    const step = routine.steps[state.stepIndex];
    if (!step) {
      const doneMsg = `Wonderful job finishing ${routine.title}! Take a sip of water and enjoy how good you feel.`;
      stopRoutine(false);
      renderExchange(routine.title, doneMsg, 'Offline Coach');
      if (window.CoachVoice && window.CoachVoice.playSoftChime) window.CoachVoice.playSoftChime('done');
      speakAndAnimate(doneMsg, 'idle');
      return;
    }

    state.remainingSeconds = step.seconds;
    const stepText = `Step ${state.stepIndex + 1} of ${routine.steps.length}: ${step.cue}`;
    state.lastReply = stepText;

    updateTimerBadge(true, `Step ${state.stepIndex + 1}/${routine.steps.length} • ${formatSeconds(state.remainingSeconds)}`);

    if (speakStep) {
      renderExchange(routine.title, stepText, 'Offline Coach');
      if (window.CoachVoice) {
        if (window.CoachVoice.playSoftChime) window.CoachVoice.playSoftChime('step');
        // Show talking video while speaking the cue, then transition smoothly to the exercise clip
        setCoachClip('talk', true);
        window.CoachVoice.speak(stepText, {
          onEnd: () => {
            if (state.activeRoutine) setCoachClip(step.clip, true);
          }
        });
      } else {
        setCoachClip(step.clip, true);
      }
    } else {
      setCoachClip(step.clip, true);
    }

    state.countdownInterval = setInterval(() => {
      if (!state.activeRoutine) {
        clearInterval(state.countdownInterval);
        state.countdownInterval = null;
        return;
      }
      state.remainingSeconds -= 1;
      if (state.remainingSeconds > 0) {
        updateTimerBadge(true, `Step ${state.stepIndex + 1}/${routine.steps.length} • ${formatSeconds(state.remainingSeconds)}`);
      } else {
        clearInterval(state.countdownInterval);
        state.countdownInterval = null;
        state.stepIndex += 1;
        runCurrentRoutineStep(true);
      }
    }, 1000);
  }

  function advanceRoutineStep() {
    if (!state.activeRoutine) return;
    if (state.countdownInterval) {
      clearInterval(state.countdownInterval);
      state.countdownInterval = null;
    }
    state.stepIndex += 1;
    runCurrentRoutineStep(true);
  }

  function stopRoutine(resetClip = true) {
    if (state.countdownInterval) {
      clearInterval(state.countdownInterval);
      state.countdownInterval = null;
    }
    state.activeRoutine = null;
    state.stepIndex = 0;
    state.remainingSeconds = 0;
    updateTimerBadge(false);
    if (resetClip) setCoachClip('idle', true);
  }

  function fixDrawerLayout() {
    const modal = findModalRoot();
    const setupHeader = Array.from(modal.querySelectorAll('*')).find(
      (el) => el.children.length === 0 && /Voice & AI Key Setup/i.test(el.textContent || '')
    );
    if (!setupHeader) return;

    const drawerWrapper = setupHeader.closest('div');
    if (!drawerWrapper) return;

    drawerWrapper.style.position = 'relative';
    drawerWrapper.style.zIndex = '1';
    drawerWrapper.style.marginTop = '12px';

    const panel = drawerWrapper.nextElementSibling;
    if (panel) {
      panel.style.position = 'relative';
      panel.style.zIndex = '1';
    }
  }

  function renderRoutinesIfMissing() {
    const modal = findModalRoot();
    const heading = Array.from(modal.querySelectorAll('*')).find(
      (el) => el.children.length === 0 && /GUIDED MOVEMENT ROUTINES/i.test(el.textContent || '')
    );
    if (!heading || !heading.parentElement) return;

    const host = heading.parentElement;
    if (host.querySelector('.offline-routines-list') || host.querySelector('[data-routine]')) return;

    const list = document.createElement('div');
    list.className = 'offline-routines-list';
    list.style.cssText = 'display:flex;flex-direction:column;gap:10px;margin-top:10px;';

    ROUTINES.forEach((r) => {
      const card = document.createElement('div');
      card.style.cssText = [
        'display:flex',
        'align-items:center',
        'justify-content:space-between',
        'gap:12px',
        'padding:12px 14px',
        'border-radius:14px',
        'background:#fff7ed',
        'border:1px solid #fed7aa'
      ].join(';');

      card.innerHTML = `
        <div style="text-align:left;">
          <div style="font-weight:700;color:#1f2937;font-size:15px;">${r.title}</div>
          <div style="font-size:12px;color:#ea580c;font-weight:600;margin:2px 0;">${r.meta}</div>
          <div style="font-size:12.5px;color:#4b5563;line-height:1.35;">${r.desc}</div>
        </div>
        <button type="button" data-routine="${r.id}" style="flex-shrink:0;background:#f97316;color:#fff;border:none;border-radius:10px;padding:8px 16px;font-weight:700;cursor:pointer;">Start</button>
      `;
      list.appendChild(card);
    });

    heading.insertAdjacentElement('afterend', list);
  }

  function getOrCreateReplyBox() {
    const modal = findModalRoot();
    let box = modal.querySelector('.offline-coach-reply-box');
    if (box) return box;

    const input = modal.querySelector('input[type="text"], input:not([type])');
    const row = input ? input.closest('div') : null;

    box = document.createElement('div');
    box.className = 'offline-coach-reply-box';
    box.style.cssText = [
      'margin:12px 0',
      'padding:12px 14px',
      'border-radius:14px',
      'background:#fffbeb',
      'border:1px solid #fde68a',
      'text-align:left'
    ].join(';');

    if (row && row.parentElement) {
      row.insertAdjacentElement('afterend', box);
    } else {
      modal.appendChild(box);
    }
    return box;
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function renderExchange(userText, coachText, sourceLabel = 'Offline Coach') {
    const box = getOrCreateReplyBox();
    const activeVoice = window.CoachVoice && window.CoachVoice.getCurrentVoice ? window.CoachVoice.getCurrentVoice() : null;
    const voiceLabel = activeVoice ? activeVoice.name : 'System Voice';
    box.innerHTML = `
      <div style="font-size:12.5px;color:#b45309;font-weight:600;margin-bottom:4px;">You asked: ${escapeHTML(userText)}</div>
      <div style="font-size:14.5px;color:#1f2937;line-height:1.45;">${escapeHTML(coachText)}</div>
      <div style="font-size:11.5px;color:#9ca3af;margin-top:6px;">${escapeHTML(sourceLabel)} • Voice: ${escapeHTML(voiceLabel)}</div>
    `;
  }

  function logWellnessEntry(rawText) {
    const entry = {
      id: Date.now(),
      time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      date: new Date().toLocaleDateString(),
      note: rawText
    };
    state.logs.unshift(entry);
    if (state.logs.length > 50) state.logs.pop();
    saveJSON(LOGS_KEY, state.logs);
  }

  // Hybrid responder: uses Gemini AI when online + API key is saved, otherwise falls back instantly to smart offline coach
  async function askHybridCoach(cleanText) {
    const q = cleanText.toLowerCase();

    // Direct routine control commands always execute locally right away
    if (/\b(again|repeat|same one|that one|one more time|redo|replay)\b/.test(q)) {
      const routine = ROUTINES.find((r) => r.id === state.lastTopic) || ROUTINES[0];
      startRoutine(routine.id, false);
      return {
        text: `Let's do ${routine.title} again! Step 1 of ${routine.steps.length}: ${routine.steps[0].cue}`,
        source: 'Offline Coach'
      };
    }

    if (/\b(next|skip|continue|ready|done)\b/.test(q) && state.activeRoutine) {
      advanceRoutineStep();
      return { text: state.lastReply, source: 'Offline Coach' };
    }

    if (/\b(stop|pause|cancel|end routine|break)\b/.test(q)) {
      stopRoutine(true);
      return {
        text: pickNonRepeating('stop', [
          "Paused right here. Take a sip of water and rest as long as you need.",
          "No rush at all. We stopped the routine so you can catch your breath."
        ]),
        source: 'Offline Coach'
      };
    }

    if (/\b(start|begin|go|move|workout|routine)\b/.test(q) && q.split(/\s+/).length <= 5) {
      const target = q.includes('calm') || q.includes('breath')
        ? 'calm'
        : q.includes('energy')
          ? 'energy'
          : q.includes('leg') || q.includes('squat') || q.includes('hip')
            ? 'legs'
            : state.lastTopic || 'morning';
      startRoutine(target, false);
      return { text: state.lastReply, source: 'Offline Coach' };
    }

    const apiKey = getSavedGeminiKey();
    if (apiKey && navigator.onLine) {
      try {
        const recentTurns = state.history.slice(-6).map((m) => `${m.role === 'user' ? 'Leanne' : 'Coach'}: ${m.text}`).join('\n');
        const prompt = [
          "You are Leanne's warm, encouraging, human-sounding personal wellness and gentle movement coach.",
          "Keep replies conversational, supportive, and concise (2 to 3 short sentences max so it sounds natural when spoken aloud).",
          "Never use markdown, bullet points, or asterisks.",
          recentTurns ? `Recent conversation:\n${recentTurns}` : '',
          `Leanne says: ${cleanText}`
        ].filter(Boolean).join('\n\n');

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.7, maxOutputTokens: 160 }
            })
          }
        );

        if (res.ok) {
          const data = await res.json();
          const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (aiText) {
            return { text: aiText, source: 'Live AI Coach' };
          }
        }
      } catch (_) {
        // Fall through cleanly to offline coach if offline or network blocked
      }
    }

    return { text: generateOfflineResponse(cleanText), source: 'Offline Coach' };
  }

  function generateOfflineResponse(input) {
    const clean = String(input || '').trim();
    const q = clean.toLowerCase();

    if (/\b(hello|hi|hey|good morning|good afternoon|good evening)\b/.test(q) && q.split(/\s+/).length <= 4) {
      return pickNonRepeating('greet', [
        "Hi Leanne! I'm right here with you. Would you like a quick morning stretch, calm breathing, or to log how you feel?",
        "Hello! Good to see you today. Ask me for an energy boost, gentle stretches, calm breathing, or tap Start on any routine below."
      ]);
    }

    if (/\b(log|track|took|drank|water|supplement|vitamin|magnesium|slept|sleep|feeling|mood|pain|ache)\b/.test(q)) {
      logWellnessEntry(clean);
      if (/\b(tired|fatigue|exhausted|low energy|sluggish)\b/.test(q)) {
        state.lastTopic = 'energy';
        return "I logged how you're feeling. When energy dips, a glass of water plus three slow shoulder rolls helps gently. Say 'start energy' if you'd like light movement.";
      }
      if (/\b(stiff|tight|sore|back|neck|shoulder|hips|legs)\b/.test(q)) {
        state.lastTopic = 'legs';
        return "Saved to your private log. Slow breathing and shallow hip or arm reaches ease stiffness safely. Say 'start legs' or 'start morning' whenever you're ready.";
      }
      return `Saved to your private on-device log: "${clean}". Would you like a gentle stretch or calm breathing next?`;
    }

    if (/\b(breathe|breath|calm|stress|anxious|overwhelmed|relax)\b/.test(q)) {
      state.lastTopic = 'calm';
      return pickNonRepeating('calm', [
        "Let's slow down together. Breathe in for four counts, pause for two, and exhale slowly for six. Say 'start calm' for the full three-minute reset.",
        "Drop your shoulders and soften your jaw. Take two slow belly breaths with me right now."
      ]);
    }

    if (/\b(energy|wake|awake|boost|sluggish|slump)\b/.test(q)) {
      state.lastTopic = 'energy';
      return pickNonRepeating('energy', [
        "For a steady lift, drink a cool glass of water, roll your shoulders back five times, or say 'start energy' for our 5-Minute Energy Lift.",
        "Light circulation beats pushing hard when you're tired. Stand tall, reach overhead for two deep breaths, or tap Start below."
      ]);
    }

    if (/\b(stretch|arms|reach|shoulder|upper body|posture)\b/.test(q)) {
      state.lastTopic = 'morning';
      return pickNonRepeating('stretch', [
        "Try an easy overhead reach. Inhale as both arms float up, then exhale as you lean softly side to side. Say 'start morning' to follow along.",
        "Slow arm sweeps open tight shoulders without strain. Tap Start on Gentle Morning Wake-Up whenever you're ready."
      ]);
    }

    if (/\b(squat|leg|legs|hip|hips|lower body|knees|sit|sitting)\b/.test(q)) {
      state.lastTopic = 'legs';
      return pickNonRepeating('legs', [
        "Shallow chair-hover mini squats and slow hip shifts wake up your legs safely. Say 'start legs' to follow along with me.",
        "Keep your knees comfortable and only dip a few inches. Say 'start legs' for the four-minute Lower Body routine."
      ]);
    }

    const lastRoutine = ROUTINES.find((r) => r.id === state.lastTopic) || ROUTINES[0];
    return pickNonRepeating('general', [
      `I hear you! We can log how you feel, do 60 seconds of calm breathing, or start "${lastRoutine.title}". What sounds best?`,
      `I'm right here with you. Ask me for an energy lift, shoulder or leg stretches, calm breathing, or tap Start on a routine below.`
    ]);
  }

  async function handleUserMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;

    renderExchange(text, 'Thinking...', 'Coach');
    setCoachClip('talk', true);

    const { text: reply, source } = await askHybridCoach(text);
    state.history.push({ role: 'user', text, ts: Date.now() });
    state.history.push({ role: 'coach', text: reply, ts: Date.now() });
    if (state.history.length > 40) state.history = state.history.slice(-40);
    saveJSON(HISTORY_KEY, state.history);

    renderExchange(text, reply, source);
    if (!state.activeRoutine) {
      const returnClip = state.lastTopic === 'calm' ? 'breathe' : state.lastTopic === 'legs' ? 'squat' : 'idle';
      speakAndAnimate(reply, returnClip);
    } else if (window.CoachVoice) {
      window.CoachVoice.speak(reply);
    }
  }

  function populateVoiceDropdown() {
    const modal = findModalRoot();
    const selects = Array.from(modal.querySelectorAll('select'));
    if (!selects.length || !window.CoachVoice) return;

    const voices = window.CoachVoice.getVoices();
    if (!voices.length) return;

    const current = window.CoachVoice.getCurrentVoice();

    selects.forEach((sel) => {
      if (sel.dataset.voicesPopulated === '1') return;
      sel.dataset.voicesPopulated = '1';
      sel.innerHTML = '';
      voices.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.voiceURI;
        const isNatural = /ava|natural|neural|aria|jenny|sonia|samantha/i.test(v.name);
        opt.textContent = `${isNatural ? '★ ' : ''}${v.name} (${v.lang})`;
        if (current && current.voiceURI === v.voiceURI) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        window.CoachVoice.setVoiceByURI(sel.value);
        window.CoachVoice.speak('Hi Leanne! This is how my voice sounds now.');
      });
    });
  }

  function bindKeySetupInputs() {
    const modal = findModalRoot();
    const keyInput = modal.querySelector('input[type="password"], input[placeholder*="AIza" i], input[placeholder*="key" i]');
    if (!keyInput || keyInput.dataset.keyBound) return;
    keyInput.dataset.keyBound = '1';

    const existing = getSavedGeminiKey();
    if (existing && !keyInput.value) keyInput.value = existing;

    const saveBtn = Array.from(modal.querySelectorAll('button')).find((b) =>
      /save|apply/i.test((b.textContent || '').trim())
    );
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const val = (keyInput.value || '').trim();
        if (val) {
          localStorage.setItem(GEMINI_KEY_STORAGE, val);
          renderExchange('AI Key Setup', 'Saved your Gemini key! Live conversational answers are active when online, with full offline fallback anytime.', 'Hybrid Ready');
        }
      });
    }
  }

  function startVoiceRecognition(inputEl, micBtn) {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      renderExchange('Voice Mic', 'Voice recognition is not supported in this browser—type your message above instead.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    if (micBtn) micBtn.style.outline = '2px solid #ef4444';
    rec.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      if (inputEl) inputEl.value = '';
      handleUserMessage(transcript);
    };
    rec.onerror = () => {
      if (micBtn) micBtn.style.outline = '';
    };
    rec.onend = () => {
      if (micBtn) micBtn.style.outline = '';
    };
    rec.start();
  }

  function bindAll() {
    renderRoutinesIfMissing();
    ensureVideoStack();
    fixDrawerLayout();
    populateVoiceDropdown();
    bindKeySetupInputs();

    const modal = findModalRoot();
    const input = modal.querySelector('input[type="text"], input:not([type])');
    const buttons = Array.from(modal.querySelectorAll('button'));

    const sendBtn = buttons.find((b) => /^send$/i.test((b.textContent || '').trim())) ||
      modal.querySelector('button[type="submit"]');

    if (sendBtn && input && !sendBtn.dataset.offlineBound) {
      sendBtn.dataset.offlineBound = '1';
      sendBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const val = input.value;
        input.value = '';
        handleUserMessage(val);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          const val = input.value;
          input.value = '';
          handleUserMessage(val);
        }
      });
    }

    buttons.forEach((btn) => {
      const label = (btn.textContent || '').trim().toLowerCase();
      const aria = (btn.getAttribute('aria-label') || '').toLowerCase();

      if (!btn.dataset.camBound) {
        if (label === 'jacket') {
          btn.dataset.camBound = '1';
          btn.addEventListener('click', () => applyCameraMode('jacket'));
        } else if (label === 'close-up' || label === 'closeup') {
          btn.dataset.camBound = '1';
          btn.addEventListener('click', () => applyCameraMode('closeup'));
        } else if (label === 'full body') {
          btn.dataset.camBound = '1';
          btn.addEventListener('click', () => applyCameraMode('full'));
        } else if (label === 'tv view' || label === 'exit tv') {
          btn.dataset.camBound = '1';
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            toggleTVView(btn);
          });
        }
      }

      if (!btn.dataset.micBound && (aria.includes('mic') || aria.includes('voice') || btn.innerHTML.includes('🎤'))) {
        btn.dataset.micBound = '1';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          startVoiceRecognition(input, btn);
        });
      }
    });

    modal.querySelectorAll('[data-routine]').forEach((btn) => {
      if (btn.dataset.routineBound) return;
      btn.dataset.routineBound = '1';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        startRoutine(btn.dataset.routine, true);
      });
    });
  }

  window.OfflineCoach = {
    ask: handleUserMessage,
    startRoutine,
    stopRoutine,
    setClip: setCoachClip,
    getLogs: () => state.logs,
    getHistory: () => state.history
  };

  async function init() {
    bindAll();
    setCoachClip('idle', false);
    startPlaybackWatchdog();
    warmVideoBlobs();

    const observer = new MutationObserver(() => {
      bindAll();
      if (!state.currentClipKey) setCoachClip('idle', false);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        document.querySelectorAll('select[data-voices-populated]').forEach((s) => {
          delete s.dataset.voicesPopulated;
        });
        populateVoiceDropdown();
      });
    }

    const unlock = () => {
      const active = state.videoElements[state.currentClipKey || 'idle'];
      if (active && active.paused) active.play().catch(() => {});
      document.removeEventListener('pointerdown', unlock);
    };
    document.addEventListener('pointerdown', unlock);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
