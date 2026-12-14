(function () {
  const HISTORY_KEY = 'wellness_coach_history_v2';
  const LOGS_KEY = 'wellness_coach_logs_v2';

  const CLIPS = {
    idle: 'coach-idle.mp4',
    talk: 'coach-talk.mp4',
    arms: 'coach-arms.mp4',
    squat: 'coach-squat.mp4',
    breathe: 'coach-breathe.mp4'
  };

  const ROUTINES = {
    morning: {
      id: 'morning',
      title: 'Gentle Morning Wake-Up',
      duration: '3 min • 4 gentle moves',
      summary: 'Slow overhead reach, easy side bends, and calm breathing to loosen stiff muscles.',
      steps: [
        { clip: 'breathe', seconds: 35, cue: 'Take three slow belly breaths—inhale through your nose for four counts, exhale gently for six.' },
        { clip: 'arms', seconds: 45, cue: 'Reach both arms slowly overhead as you breathe in, then float them back down to your sides.' },
        { clip: 'arms', seconds: 50, cue: 'Easy side bends: lift your right arm up and lean softly to the left, then switch sides at your own pace.' },
        { clip: 'squat', seconds: 50, cue: 'Finish with gentle mini knee bends—keep your chest tall and only dip as far as feels comfortable.' }
      ]
    },
    energy: {
      id: 'energy',
      title: '5-Minute Energy Lift',
      duration: '5 min • 4 light moves',
      summary: 'Shoulder rolls, arm reaches, and supported leg activation to wake up circulation.',
      steps: [
        { clip: 'arms', seconds: 60, cue: 'Roll your shoulders back in slow circles and sweep your arms wide to open your chest.' },
        { clip: 'squat', seconds: 75, cue: 'Gentle chair-hover mini squats: press through your heels and stand tall with each breath.' },
        { clip: 'arms', seconds: 75, cue: 'Alternating overhead reaches—like picking apples gently from a high branch, one arm at a time.' },
        { clip: 'breathe', seconds: 90, cue: 'Settle your feet hip-width apart and take four deep energizing breaths to finish strong.' }
      ]
    },
    calm: {
      id: 'calm',
      title: 'Calm & Reset Breathwork',
      duration: '3 min • 3 soothing steps',
      summary: 'Paced breathing and neck/shoulder release to lower tension right away.',
      steps: [
        { clip: 'breathe', seconds: 60, cue: 'Drop your shoulders away from your ears. Inhale for 4 seconds, pause 2, exhale slowly for 6.' },
        { clip: 'arms', seconds: 60, cue: 'Cross-body shoulder hug: wrap your arms around yourself, breathe into your upper back, and switch.' },
        { clip: 'breathe', seconds: 60, cue: 'Close with five quiet, unhurried breaths—letting your jaw and hands soften completely.' }
      ]
    },
    legs: {
      id: 'legs',
      title: 'Lower Body & Hip Ease',
      duration: '4 min • 3 steady moves',
      summary: 'Supported mini squats and slow hip shifts to ease stiffness from sitting.',
      steps: [
        { clip: 'squat', seconds: 80, cue: 'Shallow, comfortable squats—keep your weight balanced in your heels and move smoothly.' },
        { clip: 'arms', seconds: 80, cue: 'Place hands on hips or a counter for balance and gently sway side to side to loosen your lower back.' },
        { clip: 'breathe', seconds: 80, cue: 'Stand tall, shake out your legs lightly, and take three deep recovery breaths.' }
      ]
    }
  };

  const state = {
    currentClip: '',
    videoCache: {},
    history: loadJSON(HISTORY_KEY, []),
    logs: loadJSON(LOGS_KEY, []),
    lastTopic: 'morning',
    lastReply: '',
    activeRoutine: null,
    stepIndex: 0,
    routineTimer: null,
    lastVariantIndex: {}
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
    if (options.length > 1 && idx === prev) {
      idx = (idx + 1) % options.length;
    }
    state.lastVariantIndex[bucket] = idx;
    return options[idx];
  }

  // Preload video blobs into memory URLs once so loop transitions have zero network/disk lag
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

  function getVideoElement() {
    return document.querySelector('#coachVideo, .coach-video, video');
  }

  function setCoachClip(clipKey) {
    const video = getVideoElement();
    if (!video) return;
    const targetSrc = state.videoCache[clipKey] || CLIPS[clipKey] || CLIPS.idle;
    if (state.currentClip === targetSrc) {
      if (video.paused) video.play().catch(() => {});
      return;
    }
    state.currentClip = targetSrc;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.src = targetSrc;
    video.load();
    video.play().catch(() => {});
  }

  function speakAndAnimate(text, returnClip = 'idle') {
    state.lastReply = text;
    setCoachClip('talk');
    if (window.CoachVoice) {
      window.CoachVoice.speak(text, {
        onStart: () => setCoachClip('talk'),
        onEnd: () => {
          if (!state.activeRoutine) setCoachClip(returnClip);
        }
      });
    } else {
      setTimeout(() => {
        if (!state.activeRoutine) setCoachClip(returnClip);
      }, 3000);
    }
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
    return entry;
  }

  function generateOfflineResponse(input) {
    const clean = String(input || '').trim();
    const q = clean.toLowerCase();

    // 1. Follow-up / repeat / "do that one again" intent
    if (/\b(again|repeat|same one|that one|one more time|redo|replay)\b/.test(q)) {
      const routine = ROUTINES[state.lastTopic] || ROUTINES.morning;
      startRoutine(routine.id, false);
      return `Let's do ${routine.title} again together! Starting with step one: ${routine.steps[0].cue}`;
    }

    // 2. Next step during an active routine
    if (/\b(next|skip|continue|ready|done with that)\b/.test(q) && state.activeRoutine) {
      advanceRoutineStep();
      return state.lastReply;
    }

    // 3. Stop / pause routine
    if (/\b(stop|pause|cancel|end routine|take a break)\b/.test(q)) {
      stopRoutine();
      return pickNonRepeating('stop', [
        "Paused right here. Take a sip of water and rest as long as you need—I'm ready whenever you are.",
        "No rush at all. We stopped the routine so you can catch your breath and relax."
      ]);
    }

    // 4. Logging symptoms, water, supplements, mood, or sleep
    if (/\b(log|track|took|drank|water|supplement|vitamin|magnesium|slept|sleep|feeling|mood|pain|ache)\b/.test(q)) {
      logWellnessEntry(clean);
      if (/\b(tired|fatigue|exhausted|low energy|sluggish)\b/.test(q)) {
        state.lastTopic = 'energy';
        return pickNonRepeating('log_tired', [
          "I logged how you're feeling. When energy dips, a glass of water plus 3 gentle shoulder rolls helps without draining you. Want to start the 5-Minute Energy Lift?",
          "Got that logged for you. Be gentle with yourself today—try three slow breaths first, or say 'start energy' if you'd like light movement."
        ]);
      }
      if (/\b(stiff|tight|sore|back|neck|shoulder|hips|legs)\b/.test(q)) {
        state.lastTopic = 'legs';
        return pickNonRepeating('log_stiff', [
          "I saved that note. Gentle warmth, slow breathing, and shallow hip or arm reaches can help ease tightness safely. Would you like to try Lower Body & Hip Ease?",
          "Logged! Easy, pain-free motion works best for stiffness. Say 'start morning' or 'start legs' whenever you're ready for guided moves."
        ]);
      }
      return pickNonRepeating('log_general', [
        `Saved to your private on-device log: "${clean}". Keep up the steady care—would you like a quick stretch or breath reset next?`,
        `Got it—I recorded "${clean}" right here on your device. Let me know if you want a gentle routine or a calm breathing break.`
      ]);
    }

    // 5. Breathing / stress / overwhelm / anxiety
    if (/\b(breathe|breath|calm|stress|anxious|overwhelmed|relax|panic)\b/.test(q)) {
      state.lastTopic = 'calm';
      setCoachClip('breathe');
      return pickNonRepeating('calm', [
        "Let's slow everything down together. Breathe in through your nose for 4 counts, hold gently for 2, and exhale slowly for 6. Say 'start calm' for the full 3-minute guided reset.",
        "Drop your shoulders and unclench your jaw. Take two slow, deep belly breaths with me right now—you don't have to rush anything today."
      ]);
    }

    // 6. Energy / wake up / sluggish
    if (/\b(energy|wake|awake|boost|sluggish|afternoon slump|perk up)\b/.test(q)) {
      state.lastTopic = 'energy';
      setCoachClip('arms');
      return pickNonRepeating('energy', [
        "For a steady, gentle lift: drink a cool glass of water, roll your shoulders back 5 times, and try our 5-Minute Energy Lift. Just say 'start energy' to begin!",
        "Light circulation beats pushing hard when you're tired. Stand tall, reach your arms overhead for two deep breaths, or tap Start on a gentle routine below."
      ]);
    }

    // 7. Stretches / arms / upper body / posture
    if (/\b(stretch|arms|reach|shoulder|upper body|posture|chest)\b/.test(q)) {
      state.lastTopic = 'morning';
      setCoachClip('arms');
      return pickNonRepeating('stretch', [
        "Try an easy overhead reach: inhale as both arms float up, then exhale as you lean softly side to side. Want me to guide you through Gentle Morning Wake-Up?",
        "Slow arm sweeps and gentle side bends open tight shoulders without strain. Say 'start morning' if you'd like me to count you through each move."
      ]);
    }

    // 8. Legs / squats / lower body / hips / walking
    if (/\b(squat|leg|legs|hip|hips|lower body|knees|sit|sitting)\b/.test(q)) {
      state.lastTopic = 'legs';
      setCoachClip('squat');
      return pickNonRepeating('legs', [
        "If you've been sitting a while, shallow chair-hover mini squats and slow side hip shifts wake up your legs safely. Say 'start legs' to follow along with me.",
        "Keep your knees comfortable and only dip a few inches—slow, controlled mini squats build steady strength. Want to run the 4-minute Lower Body routine?"
      ]);
    }

    // 9. Explicit request to start a routine
    if (/\b(start|begin|go|let's move|workout|routine)\b/.test(q)) {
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

    // 10. Conversational fallback that varies and references context
    const lastRoutine = ROUTINES[state.lastTopic] || ROUTINES.morning;
    return pickNonRepeating('general', [
      `I hear you! Right now we can log how you're feeling, do 60 seconds of calm breathing, or run "${lastRoutine.title}". What sounds best?`,
      `I'm right here with you offline and ready. Ask me for an energy lift, a shoulder or leg stretch, calm breathing, or say "start" to follow along.`,
      `Let's keep it simple and supportive: tell me what your body needs today—more energy, less stiffness, a quick log, or a calm breath reset.`
    ]);
  }

  function renderExchange(userText, coachText) {
    const historyBox = document.querySelector('#chatHistory, .chat-history, .coach-response-box');
    const askedEl = document.querySelector('#userAskedText, .user-asked');
    const replyEl = document.querySelector('#coachReplyText, .coach-reply');

    if (askedEl) askedEl.textContent = `You asked: ${userText}`;
    if (replyEl) replyEl.textContent = coachText;

    if (historyBox && !askedEl && !replyEl) {
      const card = document.createElement('div');
      card.className = 'coach-exchange-card';
      card.innerHTML = `
        <div class="exchange-user">You asked: ${escapeHTML(userText)}</div>
        <div class="exchange-coach">${escapeHTML(coachText)}</div>
        <div class="exchange-meta">Answered via Offline Coach • Voice + Video Ready</div>
      `;
      historyBox.prepend(card);
    }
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

  function startRoutine(routineId = 'morning', announce = true) {
    stopRoutine();
    const routine = ROUTINES[routineId] || ROUTINES.morning;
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
      if (window.CoachVoice) {
        window.CoachVoice.speak(stepText);
      }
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
      const returnClip = state.lastTopic === 'calm'
        ? 'breathe'
        : state.lastTopic === 'legs'
          ? 'squat'
          : 'idle';
      speakAndAnimate(reply, returnClip);
    } else if (window.CoachVoice) {
      window.CoachVoice.speak(reply);
    }
  }

  function bindUI() {
    const input = document.querySelector('#coachInput, input[type="text"]');
    const sendBtn = document.querySelector('#sendBtn, button[type="submit"], .send-btn');

    if (sendBtn && input && !sendBtn.dataset.boundOffline) {
      sendBtn.dataset.boundOffline = '1';
      sendBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const val = input.value;
        input.value = '';
        handleUserMessage(val);
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const val = input.value;
          input.value = '';
          handleUserMessage(val);
        }
      });
    }

    document.querySelectorAll('[data-routine], .routine-start-btn').forEach((btn) => {
      if (btn.dataset.boundRoutine) return;
      btn.dataset.boundRoutine = '1';
      btn.addEventListener('click', () => {
        const id = btn.dataset.routine || 'morning';
        startRoutine(id, true);
      });
    });

    // Unlock audio/video playback on first user tap on mobile/desktop
    const unlockMedia = () => {
      const video = getVideoElement();
      if (video && video.paused) video.play().catch(() => {});
      document.removeEventListener('pointerdown', unlockMedia);
    };
    document.addEventListener('pointerdown', unlockMedia);
  }

  window.OfflineCoach = {
    ask: handleUserMessage,
    startRoutine,
    stopRoutine,
    setClip: setCoachClip,
    getLogs: () => state.logs,
    getHistory: () => state.history
  };

  window.addEventListener('DOMContentLoaded', async () => {
    bindUI();
    await warmVideoBlobs();
    setCoachClip('idle');
  });
})();
