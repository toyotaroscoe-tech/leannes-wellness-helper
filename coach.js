(function () {
  const HISTORY_KEY = 'wellness_coach_history_v3';
  const LOGS_KEY = 'wellness_coach_logs_v3';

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
        { clip: 'breathe', seconds: 35, cue: 'Take three slow belly breaths—inhale through your nose for four counts, exhale gently for six.' },
        { clip: 'arms', seconds: 45, cue: 'Reach both arms slowly overhead as you breathe in, then float them back down to your sides.' },
        { clip: 'arms', seconds: 50, cue: 'Easy side bends: lift your right arm up and lean softly to the left, then switch sides at your own pace.' },
        { clip: 'squat', seconds: 50, cue: 'Finish with gentle mini knee bends—keep your chest tall and only dip as far as feels comfortable.' }
      ]
    },
    {
      id: 'energy',
      title: '5-Minute Energy Lift',
      meta: '5 min • 4 light moves',
      desc: 'Shoulder rolls, arm reaches, and supported leg activation to wake up circulation.',
      steps: [
        { clip: 'arms', seconds: 60, cue: 'Roll your shoulders back in slow circles and sweep your arms wide to open your chest.' },
        { clip: 'squat', seconds: 75, cue: 'Gentle chair-hover mini squats: press through your heels and stand tall with each breath.' },
        { clip: 'arms', seconds: 75, cue: 'Alternating overhead reaches—like picking apples gently from a high branch, one arm at a time.' },
        { clip: 'breathe', seconds: 90, cue: 'Settle your feet hip-width apart and take four deep energizing breaths to finish strong.' }
      ]
    },
    {
      id: 'calm',
      title: 'Calm & Reset Breathwork',
      meta: '3 min • 3 soothing steps',
      desc: 'Paced breathing and neck/shoulder release to lower tension right away.',
      steps: [
        { clip: 'breathe', seconds: 60, cue: 'Drop your shoulders away from your ears. Inhale for 4 seconds, pause 2, exhale slowly for 6.' },
        { clip: 'arms', seconds: 60, cue: 'Cross-body shoulder hug: wrap your arms around yourself, breathe into your upper back, and switch.' },
        { clip: 'breathe', seconds: 60, cue: 'Close with five quiet, unhurried breaths—letting your jaw and hands soften completely.' }
      ]
    },
    {
      id: 'legs',
      title: 'Lower Body & Hip Ease',
      meta: '4 min • 3 steady moves',
      desc: 'Supported mini squats and slow hip shifts to ease stiffness from sitting.',
      steps: [
        { clip: 'squat', seconds: 80, cue: 'Shallow, comfortable squats—keep your weight balanced in your heels and move smoothly.' },
        { clip: 'arms', seconds: 80, cue: 'Place hands on hips or a counter for balance and gently sway side to side to loosen your lower back.' },
        { clip: 'breathe', seconds: 80, cue: 'Stand tall, shake out your legs lightly, and take three deep recovery breaths.' }
      ]
    }
  ];

  const state = {
    currentClipKey: '',
    videoCache: {},
    history: loadJSON(HISTORY_KEY, []),
    logs: loadJSON(LOGS_KEY, []),
    lastTopic: 'morning',
    lastReply: '',
    activeRoutine: null,
    stepIndex: 0,
    routineTimer: null,
    lastVariantIndex: {},
    cameraMode: 'closeup'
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
    // Look for the stage wrapper that contains the coach image or video and Jacket / Close-Up / Full Body buttons
    const img = modal.querySelector('img[src*="coach-avatar"], img[alt*="Coach" i]');
    if (img && img.parentElement) return img.parentElement;

    const allDivs = Array.from(modal.querySelectorAll('div'));
    for (const div of allDivs) {
      if (
        div.querySelector('video') ||
        (div.offsetHeight >= 180 && div.offsetHeight <= 420 && /Jacket|Close-Up|Full Body/i.test(div.textContent || ''))
      ) {
        return div;
      }
    }
    return null;
  }

  function ensureCoachVideo() {
    const stage = findStageContainer();
    if (!stage) return null;

    if (getComputedStyle(stage).position === 'static') {
      stage.style.position = 'relative';
    }

    let video = stage.querySelector('video.offline-coach-video') || stage.querySelector('video');
    if (!video) {
      video = document.createElement('video');
      video.className = 'offline-coach-video';
      video.style.cssText = [
        'position:absolute',
        'inset:0',
        'width:100%',
        'height:100%',
        'object-fit:cover',
        'object-position:center top',
        'border-radius:inherit',
        'z-index:2',
        'pointer-events:none',
        'background:transparent'
      ].join(';');
      stage.appendChild(video);
    }

    // Keep camera controls above the video
    stage.querySelectorAll('button').forEach((btn) => {
      btn.style.position = 'relative';
      btn.style.zIndex = '5';
    });

    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('autoplay', '');
    return video;
  }

  function applyCameraMode(mode) {
    state.cameraMode = mode;
    const video = ensureCoachVideo();
    const stage = findStageContainer();
    const img = stage ? stage.querySelector('img') : null;

    let transform = 'scale(1.02)';
    let origin = 'center 18%';
    if (mode === 'closeup') {
      transform = 'scale(1.22)';
      origin = 'center 14%';
    } else if (mode === 'full') {
      transform = 'scale(1.0)';
      origin = 'center center';
    }

    if (video) {
      video.style.transition = 'transform 0.35s ease';
      video.style.transformOrigin = origin;
      video.style.transform = transform;
    }
    if (img) {
      img.style.transition = 'transform 0.35s ease';
      img.style.transformOrigin = origin;
      img.style.transform = transform;
    }
  }

  async function warmVideoBlobs() {
    for (const [key, file] of Object.entries(CLIPS)) {
      try {
        const res = await fetch(file);
        if (res.ok) {
          const blob = await res.blob();
          state.videoCache[key] = URL.createObjectURL(blob);
        }
      } catch (_) {}
    }
  }

  function setCoachClip(clipKey) {
    const video = ensureCoachVideo();
    if (!video) return;

    const key = CLIPS[clipKey] ? clipKey : 'idle';
    const src = state.videoCache[key] || CLIPS[key];

    if (state.currentClipKey === key && video.src) {
      if (video.paused) video.play().catch(() => {});
      return;
    }

    state.currentClipKey = key;
    video.src = src;
    video.load();
    const p = video.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // Hide video overlay only if playback fails so static portrait remains visible
        video.style.opacity = '0';
      });
    }
    video.onplaying = () => {
      video.style.opacity = '1';
    };
  }

  function speakAndAnimate(text, returnClip = 'idle') {
    state.lastReply = text;
    setCoachClip('talk');

    if (window.CoachVoice && typeof window.CoachVoice.speak === 'function') {
      window.CoachVoice.speak(text, {
        onStart: () => setCoachClip('talk'),
        onEnd: () => {
          if (!state.activeRoutine) setCoachClip(returnClip);
        }
      });
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.96;
      u.onend = () => {
        if (!state.activeRoutine) setCoachClip(returnClip);
      };
      window.speechSynthesis.speak(u);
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

    // Insert right after the GUIDED MOVEMENT ROUTINES label (above Voice & AI Key Setup if present)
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

  function renderExchange(userText, coachText) {
    const box = getOrCreateReplyBox();
    box.innerHTML = `
      <div style="font-size:12.5px;color:#b45309;font-weight:600;margin-bottom:4px;">You asked: ${escapeHTML(userText)}</div>
      <div style="font-size:14.5px;color:#1f2937;line-height:1.45;">${escapeHTML(coachText)}</div>
      <div style="font-size:11.5px;color:#9ca3af;margin-top:6px;">Answered via Offline Coach • Voice + Video Active</div>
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

  function generateOfflineResponse(input) {
    const clean = String(input || '').trim();
    const q = clean.toLowerCase();

    if (/\b(hello|hi|hey|good morning|good afternoon|good evening)\b/.test(q) && q.split(/\s+/).length <= 4) {
      return pickNonRepeating('greet', [
        "Hi Leanne! I'm right here with you—voice and movement clips are ready. Would you like a quick morning stretch, calm breathing, or to log how you feel?",
        "Hello! Good to see you today. Ask me for an energy boost, gentle stretches, calm breathing, or tap Start on any routine below."
      ]);
    }

    if (/\b(again|repeat|same one|that one|one more time|redo|replay)\b/.test(q)) {
      const routine = ROUTINES.find((r) => r.id === state.lastTopic) || ROUTINES[0];
      startRoutine(routine.id, false);
      return `Let's do ${routine.title} again! Step 1 of ${routine.steps.length}: ${routine.steps[0].cue}`;
    }

    if (/\b(next|skip|continue|ready|done)\b/.test(q) && state.activeRoutine) {
      advanceRoutineStep();
      return state.lastReply;
    }

    if (/\b(stop|pause|cancel|end routine|break)\b/.test(q)) {
      stopRoutine();
      return pickNonRepeating('stop', [
        "Paused right here. Take a sip of water and rest as long as you need.",
        "No rush at all—we stopped the routine so you can catch your breath."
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
        return "Saved to your private log. Slow breathing and shallow hip or arm reaches ease stiffness safely—say 'start legs' or 'start morning' whenever you're ready.";
      }
      return `Saved to your private on-device log: "${clean}". Would you like a gentle stretch or calm breathing next?`;
    }

    if (/\b(breathe|breath|calm|stress|anxious|overwhelmed|relax)\b/.test(q)) {
      state.lastTopic = 'calm';
      setCoachClip('breathe');
      return pickNonRepeating('calm', [
        "Let's slow down together: breathe in for 4 counts, pause for 2, and exhale slowly for 6. Say 'start calm' for the full 3-minute guided reset.",
        "Drop your shoulders and soften your jaw. Take two slow belly breaths with me right now."
      ]);
    }

    if (/\b(energy|wake|awake|boost|sluggish|slump)\b/.test(q)) {
      state.lastTopic = 'energy';
      setCoachClip('arms');
      return pickNonRepeating('energy', [
        "For a steady lift: drink a cool glass of water, roll your shoulders back 5 times, or say 'start energy' for our 5-Minute Energy Lift.",
        "Light circulation beats pushing hard when you're tired. Stand tall, reach overhead for two deep breaths, or tap Start below."
      ]);
    }

    if (/\b(stretch|arms|reach|shoulder|upper body|posture)\b/.test(q)) {
      state.lastTopic = 'morning';
      setCoachClip('arms');
      return pickNonRepeating('stretch', [
        "Try an easy overhead reach: inhale as both arms float up, then exhale as you lean softly side to side. Say 'start morning' to follow along.",
        "Slow arm sweeps open tight shoulders without strain. Tap Start on Gentle Morning Wake-Up whenever you're ready."
      ]);
    }

    if (/\b(squat|leg|legs|hip|hips|lower body|knees|sit|sitting)\b/.test(q)) {
      state.lastTopic = 'legs';
      setCoachClip('squat');
      return pickNonRepeating('legs', [
        "Shallow chair-hover mini squats and slow hip shifts wake up your legs safely. Say 'start legs' to follow along with me.",
        "Keep your knees comfortable and only dip a few inches—say 'start legs' for the 4-minute Lower Body routine."
      ]);
    }

    if (/\b(start|begin|go|move|workout|routine)\b/.test(q)) {
      const target = q.includes('calm') || q.includes('breath')
        ? 'calm'
        : q.includes('energy')
          ? 'energy'
          : q.includes('leg') || q.includes('squat') || q.includes('hip')
            ? 'legs'
            : state.lastTopic || 'morning';
      startRoutine(target, false);
      return state.lastReply;
    }

    const lastRoutine = ROUTINES.find((r) => r.id === state.lastTopic) || ROUTINES[0];
    return pickNonRepeating('general', [
      `I hear you! We can log how you feel, do 60 seconds of calm breathing, or start "${lastRoutine.title}". What sounds best?`,
      `I'm right here with you offline. Ask me for an energy lift, shoulder or leg stretches, calm breathing, or tap Start on a routine below.`
    ]);
  }

  function startRoutine(routineId = 'morning', announce = true) {
    stopRoutine();
    const routine = ROUTINES.find((r) => r.id === routineId) || ROUTINES[0];
    state.lastTopic = routine.id;
    state.activeRoutine = routine;
    state.stepIndex = 0;
    runCurrentRoutineStep(announce);
  }

  function runCurrentRoutineStep(speakStep = true) {
    const routine = state.activeRoutine;
    if (!routine) return;

    const step = routine.steps[state.stepIndex];
    if (!step) {
      const doneMsg = `Wonderful job finishing ${routine.title}! Take a sip of water and enjoy how good you feel.`;
      stopRoutine();
      renderExchange(routine.title, doneMsg);
      speakAndAnimate(doneMsg, 'idle');
      return;
    }

    setCoachClip(step.clip);
    const stepText = `Step ${state.stepIndex + 1} of ${routine.steps.length}: ${step.cue}`;
    state.lastReply = stepText;

    if (speakStep) {
      renderExchange(routine.title, stepText);
      if (window.CoachVoice) window.CoachVoice.speak(stepText);
    }

    state.routineTimer = setTimeout(() => {
      state.stepIndex += 1;
      runCurrentRoutineStep(true);
    }, step.seconds * 1000);
  }

  function advanceRoutineStep() {
    if (!state.activeRoutine) return;
    if (state.routineTimer) clearTimeout(state.routineTimer);
    state.stepIndex += 1;
    runCurrentRoutineStep(true);
  }

  function stopRoutine() {
    if (state.routineTimer) {
      clearTimeout(state.routineTimer);
      state.routineTimer = null;
    }
    state.activeRoutine = null;
    state.stepIndex = 0;
    setCoachClip('idle');
  }

  function handleUserMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text) return;

    const reply = generateOfflineResponse(text);
    state.history.push({ role: 'user', text, ts: Date.now() });
    state.history.push({ role: 'coach', text: reply, ts: Date.now() });
    if (state.history.length > 40) state.history = state.history.slice(-40);
    saveJSON(HISTORY_KEY, state.history);

    renderExchange(text, reply);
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

    selects.forEach((sel) => {
      if (sel.dataset.voicesPopulated === '1') return;
      sel.dataset.voicesPopulated = '1';
      sel.innerHTML = '';
      voices.forEach((v) => {
        const opt = document.createElement('option');
        opt.value = v.voiceURI;
        opt.textContent = `${v.name} (${v.lang})`;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        window.CoachVoice.setVoiceByURI(sel.value);
        window.CoachVoice.speak('Voice updated! Ready whenever you are.');
      });
    });
  }

  function bindAll() {
    renderRoutinesIfMissing();
    ensureCoachVideo();
    populateVoiceDropdown();

    const modal = findModalRoot();
    const input = modal.querySelector('input[type="text"], input:not([type])');
    const buttons = Array.from(modal.querySelectorAll('button'));

    // Bind Send button by text or type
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

    // Bind Jacket / Close-Up / Full Body camera buttons
    buttons.forEach((btn) => {
      if (btn.dataset.camBound) return;
      const label = (btn.textContent || '').trim().toLowerCase();
      if (label === 'jacket') {
        btn.dataset.camBound = '1';
        btn.addEventListener('click', () => applyCameraMode('jacket'));
      } else if (label === 'close-up' || label === 'closeup') {
        btn.dataset.camBound = '1';
        btn.addEventListener('click', () => applyCameraMode('closeup'));
      } else if (label === 'full body') {
        btn.dataset.camBound = '1';
        btn.addEventListener('click', () => applyCameraMode('full'));
      }
    });

    // Bind routine Start buttons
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
    await warmVideoBlobs();
    setCoachClip('idle');

    // Watch for modal opening dynamically when user clicks "Open ->" or floating coach button
    const observer = new MutationObserver(() => {
      bindAll();
      if (!state.currentClipKey) setCoachClip('idle');
    });
    observer.observe(document.body, { childList: true, subtree: true });

    if ('speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', populateVoiceDropdown);
    }

    // Unlock audio/video on first tap
    const unlock = () => {
      const v = ensureCoachVideo();
      if (v && v.paused) v.play().catch(() => {});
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
