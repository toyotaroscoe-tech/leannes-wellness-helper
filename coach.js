/* Leanne's Wellness Coach - v36
 * Features:
 * - Separate draggable & resizable windows on desktop (Coach Video + Controls & Routines)
 * - Compact responsive single-card mode on mobile
 * - Vertically stacked side zoom pills (Jacket, Close-Up, Full Body with sneakers visible)
 * - Draggable & resizable pulsing orange-to-green countdown timer HUD
 * - Reset Layout & Lock Layout controls persisted in localStorage
 * - Dual-layer smooth video crossfading + custom clip hooks (pushup, plank, lunge, neck, hips, etc.)
 * - Gemini AI workout & Q&A integration + offline fallback + voice synthesis bridge
 */
(function () {
  "use strict";

  const APP_VERSION = "v36";
  const STORAGE_KEY_LAYOUT = "lwc_layout_v36";
  const STORAGE_KEY_API = "lwc_gemini_api_key";

  const VIDEO_CLIPS = {
    idle: "coach-idle.mp4",
    talk: "coach-talk.mp4",
    arms: "coach-arms.mp4",
    squat: "coach-squat.mp4",
    breathe: "coach-breathe.mp4",
    pushup: "coach-pushup.mp4",
    plank: "coach-plank.mp4",
    lunge: "coach-lunge.mp4",
    neck: "coach-neck.mp4",
    hips: "coach-hips.mp4"
  };

  const CORE_VIDEOS = new Set(["idle", "talk", "arms", "squat", "breathe"]);

  const CAMERA_PRESETS = {
    jacket: { label: "Jacket", transform: "scale(1.42) translateY(8%)", origin: "50% 25%" },
    closeup: { label: "Close-Up", transform: "scale(1.85) translateY(15%)", origin: "50% 18%" },
    full: { label: "Full Body", transform: "scale(0.95) translateY(-1%)", origin: "50% 50%" }
  };

  const BUILTIN_ROUTINES = [
    {
      id: "pushups",
      title: "Guided Wall or Floor Push-Ups",
      duration: "2 min",
      summary: "Shoulder warm-up, controlled push-up sets & recovery breathing",
      steps: [
        { name: "Shoulder Warm-Up Rolls", seconds: 30, video: "arms", camera: "jacket", cue: "Step 1 of 3: Roll your shoulders back smoothly and take two deep breaths." },
        { name: "Guided Push-Up Set", seconds: 50, video: "pushup", fallbackVideo: "arms", camera: "full", cue: "Step 2 of 3: Place hands shoulder-width apart on a wall, counter, or mat. Lower with control and press back up for 8 to 10 steady reps." },
        { name: "Recovery Breath", seconds: 40, video: "breathe", camera: "full", cue: "Step 3 of 3: Shake out your arms and take slow, steady breaths." }
      ]
    },
    {
      id: "morning-wakeup",
      title: "Gentle Morning Wake-Up",
      duration: "2.5 min",
      summary: "Slow belly breathing, left & right side reaches, overhead sweeps & mini squats",
      steps: [
        { name: "Centering Breath", seconds: 35, video: "breathe", camera: "full", cue: "Step 1 of 4: Stand tall with soft knees, inhale slowly through your nose, and exhale gently." },
        { name: "Left & Right Side Reach", seconds: 45, video: "arms", camera: "full", cue: "Step 2 of 4: Reach one arm overhead and lean gently to the side, alternating smoothly left and right." },
        { name: "Shallow Mini Squats", seconds: 40, video: "squat", camera: "full", cue: "Step 3 of 4: Sit your hips back slightly into a comfortable mini squat, keeping weight in your heels." },
        { name: "Overhead Arm Sweep", seconds: 30, video: "arms", camera: "full", cue: "Step 4 of 4: Sweep both arms up on an inhale and float them down on an exhale." }
      ]
    },
    {
      id: "side-reach-hip",
      title: "Side Reach, Hip & Lower Back Ease",
      duration: "2.5 min",
      summary: "Left & right side stretches, slow hip circles & standing breath recovery",
      steps: [
        { name: "Side Stretch Reach", seconds: 50, video: "arms", camera: "full", cue: "Step 1 of 3: Lengthen through your ribs as you alternate gentle left and right side reaches." },
        { name: "Slow Hip Circles", seconds: 50, video: "hips", fallbackVideo: "squat", camera: "full", cue: "Step 2 of 3: Place hands on your hips and trace slow, easy circles in each direction." },
        { name: "Standing Breath Recovery", seconds: 50, video: "breathe", camera: "full", cue: "Step 3 of 3: Rest your hands at your sides and let your shoulders drop with every exhale." }
      ]
    },
    {
      id: "gentle-plank",
      title: "Gentle Core & Plank Hold",
      duration: "2 min",
      summary: "Standing brace, incline or floor plank hold & standing reset",
      steps: [
        { name: "Core Engagement Breath", seconds: 30, video: "breathe", camera: "jacket", cue: "Step 1 of 3: Draw your belly button gently inward as you exhale." },
        { name: "Steady Plank Hold", seconds: 50, video: "plank", fallbackVideo: "arms", camera: "full", cue: "Step 2 of 3: Hold a straight line from head to heels on a counter, bench, or mat. Keep breathing steadily." },
        { name: "Tall Standing Reset", seconds: 40, video: "breathe", camera: "full", cue: "Step 3 of 3: Stand tall, roll your shoulders, and take a slow recovery breath." }
      ]
    },
    {
      id: "neck-shoulders",
      title: "Neck & Shoulder Tension Release",
      duration: "2 min",
      summary: "Gentle neck tilts, shoulder blade squeezes & calming breath",
      steps: [
        { name: "Gentle Neck Tilts", seconds: 40, video: "neck", fallbackVideo: "talk", camera: "closeup", cue: "Step 1 of 3: Tilt your right ear gently toward your right shoulder, hold for a breath, then switch sides." },
        { name: "Shoulder Openers", seconds: 40, video: "arms", camera: "jacket", cue: "Step 2 of 3: Lift your arms gently and draw your shoulder blades down and back." },
        { name: "Calming Exhale", seconds: 40, video: "breathe", camera: "jacket", cue: "Step 3 of 3: Close your eyes if comfortable and let all tension leave your jaw and neck." }
      ]
    }
  ];

  const DEFAULT_LAYOUT = {
    locked: false,
    videoWin: { left: 24, top: 24, width: 470, height: 740 },
    ctrlWin: { left: 512, top: 24, width: 640, height: 740 },
    timerHud: { left: 265, top: 16, width: 175, height: 86 },
    zoomHud: { left: 345, top: 390, width: 108, height: 126 }
  };

  const state = {
    camera: "full",
    activeVideoKey: "idle",
    activeLayer: 0,
    isSpeaking: false,
    tvView: false,
    showSettings: false,
    showAllMobileRoutines: false,
    apiKey: localStorage.getItem(STORAGE_KEY_API) || "",
    lastReply: "Hi! Ask me for a gentle movement routine, a quick stretch, or any wellness question.",
    statusText: "Coach Ready",
    activeWorkout: null,
    stepIndex: 0,
    secondsLeft: 0,
    timerInterval: null,
    halfwaySpoken: false,
    layout: loadLayout()
  };

  function loadLayout() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_LAYOUT) || "null");
      if (saved && saved.videoWin && saved.ctrlWin) {
        return {
          locked: Boolean(saved.locked),
          videoWin: { ...DEFAULT_LAYOUT.videoWin, ...saved.videoWin },
          ctrlWin: { ...DEFAULT_LAYOUT.ctrlWin, ...saved.ctrlWin },
          timerHud: { ...DEFAULT_LAYOUT.timerHud, ...saved.timerHud },
          zoomHud: { ...DEFAULT_LAYOUT.zoomHud, ...saved.zoomHud }
        };
      }
    } catch (_) {}
    return JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  }

  function saveLayout() {
    try {
      localStorage.setItem(STORAGE_KEY_LAYOUT, JSON.stringify(state.layout));
    } catch (_) {}
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isMobile() {
    return window.innerWidth <= 860;
  }

  function isWorkoutRequest(text) {
    return /\b(routine|workout|exercise|push[\s-]?up|plank|squat|lunge|stretch|reach|hip|shoulder|neck|back|leg|core|yoga|guide me|build|make me|create)\b/i.test(text);
  }

  function formatSeconds(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  function speakText(text) {
    if (!text) return;
    state.isSpeaking = true;
    if (!state.activeWorkout) {
      switchVideo("talk");
    }
    updateStatusBadge();

    const onDone = () => {
      state.isSpeaking = false;
      if (!state.activeWorkout) {
        switchVideo("idle");
      }
      updateStatusBadge();
    };

    if (window.CoachVoice && typeof window.CoachVoice.speak === "function") {
      try {
        window.CoachVoice.speak(text, { onEnd: onDone });
        return;
      } catch (_) {}
    }

    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 0.96;
        utter.pitch = 1.02;
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => /en/i.test(v.lang) && /natural|aria|jenny|samantha|ava|female|woman/i.test(v.name)) ||
          voices.find((v) => /en/i.test(v.lang));
        if (preferred) utter.voice = preferred;
        utter.onend = onDone;
        utter.onerror = onDone;
        window.speechSynthesis.speak(utter);
        return;
      } catch (_) {}
    }
    setTimeout(onDone, 2500);
  }

  function stopSpeaking() {
    state.isSpeaking = false;
    if (window.CoachVoice && typeof window.CoachVoice.stop === "function") {
      try { window.CoachVoice.stop(); } catch (_) {}
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function resolveVideoSrc(key, fallbackKey) {
    const primary = VIDEO_CLIPS[key] || VIDEO_CLIPS.idle;
    const fallback = VIDEO_CLIPS[fallbackKey] || VIDEO_CLIPS.arms;
    return { primary, fallback, isCustom: !CORE_VIDEOS.has(key) };
  }

  function switchVideo(key, fallbackKey) {
    const v0 = document.getElementById("lwc-vid-0");
    const v1 = document.getElementById("lwc-vid-1");
    if (!v0 || !v1) return;

    const targetKey = key || "idle";
    if (state.activeVideoKey === targetKey && v0.dataset.key === targetKey) return;
    state.activeVideoKey = targetKey;

    const nextIdx = state.activeLayer === 0 ? 1 : 0;
    const nextVid = nextIdx === 1 ? v1 : v0;
    const prevVid = nextIdx === 1 ? v0 : v1;

    const { primary, fallback } = resolveVideoSrc(targetKey, fallbackKey);
    nextVid.dataset.key = targetKey;

    const playAndFade = () => {
      nextVid.play().catch(() => {});
      nextVid.style.opacity = "1";
      prevVid.style.opacity = "0";
      state.activeLayer = nextIdx;
    };

    nextVid.onerror = () => {
      if (nextVid.getAttribute("src") !== fallback) {
        nextVid.src = fallback;
        nextVid.load();
      }
    };

    if (nextVid.getAttribute("src") !== primary) {
      nextVid.src = primary;
      nextVid.onloadeddata = playAndFade;
      nextVid.load();
    } else {
      playAndFade();
    }
  }

  function applyCamera(camKey) {
    state.camera = CAMERA_PRESETS[camKey] ? camKey : "full";
    const preset = CAMERA_PRESETS[state.camera];
    ["lwc-vid-0", "lwc-vid-1"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.style.transformOrigin = preset.origin;
        el.style.transform = preset.transform;
      }
    });
    document.querySelectorAll(".lwc-zoom-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cam === state.camera);
    });
  }

  function startWorkout(workout) {
    stopWorkout(false);
    state.activeWorkout = workout;
    state.stepIndex = 0;
    loadWorkoutStep(0);
  }

  function loadWorkoutStep(idx) {
    const w = state.activeWorkout;
    if (!w || !w.steps[idx]) {
      finishWorkout();
      return;
    }
    state.stepIndex = idx;
    const step = w.steps[idx];
    state.secondsLeft = step.seconds;
    state.halfwaySpoken = false;
    state.lastReply = step.cue;

    applyCamera(step.camera || "full");
    switchVideo(step.video || "arms", step.fallbackVideo || "arms");
    renderControlsBody();
    updateTimerHud();
    speakText(step.cue);

    clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
      state.secondsLeft -= 1;
      const half = Math.floor(step.seconds / 2);
      if (!state.halfwaySpoken && state.secondsLeft === half && step.seconds >= 30) {
        state.halfwaySpoken = true;
        speakText("Halfway there. Keep your breathing smooth and steady.");
      }
      if (state.secondsLeft <= 0) {
        clearInterval(state.timerInterval);
        if (state.stepIndex + 1 < w.steps.length) {
          loadWorkoutStep(state.stepIndex + 1);
        } else {
          finishWorkout();
        }
      } else {
        updateTimerHud();
      }
    }, 1000);
  }

  function finishWorkout() {
    const title = state.activeWorkout ? state.activeWorkout.title : "Routine";
    stopWorkout(false);
    state.lastReply = `Great job completing ${title}! Take a slow breath and hydrate whenever you're ready.`;
    switchVideo("breathe");
    applyCamera("full");
    renderControlsBody();
    updateTimerHud();
    speakText(state.lastReply);
  }

  function stopWorkout(announce = true) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
    state.activeWorkout = null;
    state.secondsLeft = 0;
    if (announce) {
      stopSpeaking();
      switchVideo("idle");
      state.lastReply = "Routine paused. Pick any movement below or ask me for something custom.";
      renderControlsBody();
    }
    updateTimerHud();
  }

  function updateStatusBadge() {
    const badge = document.getElementById("lwc-status-pill");
    if (!badge) return;
    if (state.activeWorkout) {
      const s = state.activeWorkout.steps[state.stepIndex];
      badge.textContent = `Step ${state.stepIndex + 1}/${state.activeWorkout.steps.length} • ${s ? s.name : ""}`;
    } else if (state.isSpeaking) {
      badge.textContent = "Coach Speaking";
    } else {
      badge.textContent = "Coach Ready";
    }
  }

  function updateTimerHud() {
    const hud = document.getElementById("lwc-timer-hud");
    const val = document.getElementById("lwc-timer-val");
    if (!hud || !val) return;
    if (state.activeWorkout) {
      hud.style.display = "flex";
      val.textContent = formatSeconds(state.secondsLeft);
      hud.classList.toggle("urgent", state.secondsLeft <= 10);
    } else {
      hud.style.display = "none";
    }
    updateStatusBadge();
  }

  async function handlePromptSubmit(rawPrompt) {
    const promptText = String(rawPrompt || "").trim();
    if (!promptText) return;

    const input = document.getElementById("lwc-prompt-input");
    if (input) input.value = "";

    const wantsWorkout = isWorkoutRequest(promptText);
    state.lastReply = wantsWorkout ? "Building your guided routine..." : "Thinking...";
    renderControlsBody();

    const matchedBuiltin = BUILTIN_ROUTINES.find((r) =>
      promptText.toLowerCase().includes(r.id.replace("-", " ")) ||
      (r.id === "pushups" && /push/i.test(promptText)) ||
      (r.id === "gentle-plank" && /plank/i.test(promptText)) ||
      (r.id === "neck-shoulders" && /neck|shoulder/i.test(promptText)) ||
      (r.id === "side-reach-hip" && /side|hip/i.test(promptText))
    );

    if (state.apiKey) {
      const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
      const systemPrompt = wantsWorkout
        ? 'You are Leanne, a warm, encouraging wellness coach. Return ONLY valid JSON (no markdown) with fields: {"title":"...","duration":"2 min","summary":"...","steps":[{"name":"...","seconds":40,"video":"arms|squat|breathe|pushup|plank|lunge|neck|hips","camera":"full|jacket|closeup","cue":"Step 1 of 3: ..."}]} with 3 concise steps.'
        : "You are Leanne, a warm, practical wellness coach. Answer in 2 to 3 calm, clear sentences suitable for reading aloud.";

      for (const model of models) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(state.apiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: systemPrompt + "\n\nUser request: " + promptText }] }]
              })
            }
          );
          if (!res.ok) continue;
          const data = await res.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          if (!raw) continue;

          if (wantsWorkout) {
            const cleaned = raw.replace(/```json|```/gi, "").trim();
            const parsed = JSON.parse(cleaned);
            if (parsed && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
              const workout = {
                id: "custom-" + Date.now(),
                title: parsed.title || "Custom Guided Routine",
                duration: parsed.duration || "2 min",
                summary: parsed.summary || "Personalized movement routine",
                steps: parsed.steps.slice(0, 4).map((s, idx, arr) => ({
                  name: s.name || `Step ${idx + 1}`,
                  seconds: Math.min(60, Math.max(20, Number(s.seconds) || 40)),
                  video: VIDEO_CLIPS[s.video] ? s.video : "arms",
                  fallbackVideo: "arms",
                  camera: CAMERA_PRESETS[s.camera] ? s.camera : "full",
                  cue: s.cue || `Step ${idx + 1} of ${arr.length}: Move smoothly with steady breathing.`
                }))
              };
              startWorkout(workout);
              return;
            }
          }

          state.lastReply = raw.trim();
          renderControlsBody();
          speakText(state.lastReply);
          return;
        } catch (_) {}
      }
    }

    if (wantsWorkout) {
      const chosen = matchedBuiltin || BUILTIN_ROUTINES[1];
      startWorkout(chosen);
    } else {
      state.lastReply =
        "Take a gentle pause, sip some water, and try two minutes of slow shoulder rolls and deep belly breathing. Add a Gemini API key in settings for custom AI answers anytime.";
      renderControlsBody();
      speakText(state.lastReply);
    }
  }

  function injectStyles() {
    if (document.getElementById("lwc-v36-styles")) return;
    const style = document.createElement("style");
    style.id = "lwc-v36-styles";
    style.textContent = `
      @keyframes lwcPulseGlow {
        0%, 100% {
          color: #ff6b1a;
          border-color: rgba(255, 107, 26, 0.75);
          box-shadow: 0 8px 26px rgba(255, 107, 26, 0.28);
        }
        50% {
          color: #22c55e;
          border-color: rgba(34, 197, 94, 0.75);
          box-shadow: 0 8px 26px rgba(34, 197, 94, 0.28);
        }
      }

      #lwc-workspace {
        position: fixed;
        inset: 0;
        z-index: 99990;
        background: rgba(15, 23, 42, 0.62);
        backdrop-filter: blur(4px);
        font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      }

      .lwc-win {
        position: fixed;
        background: #ffffff;
        border-radius: 18px;
        box-shadow: 0 22px 55px rgba(15, 23, 42, 0.35);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.25);
        min-width: 300px;
        min-height: 280px;
      }

      .lwc-win-header {
        background: linear-gradient(135deg, #ea580c, #f97316);
        color: #fff;
        padding: 11px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        cursor: grab;
        user-select: none;
        flex-shrink: 0;
      }
      .lwc-win-header:active { cursor: grabbing; }
      .lwc-locked .lwc-win-header { cursor: default; }

      .lwc-win-title {
        font-weight: 700;
        font-size: 15px;
        line-height: 1.2;
      }
      .lwc-win-sub {
        font-size: 11.5px;
        opacity: 0.9;
      }

      .lwc-hdr-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .lwc-hdr-btn {
        background: rgba(255, 255, 255, 0.92);
        color: #c2410c;
        border: none;
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }
      .lwc-hdr-btn:hover { background: #fff; }
      .lwc-hdr-btn.active { background: #1e293b; color: #fff; }

      .lwc-close-btn {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.24);
        color: #fff;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* Video Stage */
      .lwc-stage {
        position: relative;
        flex: 1;
        background: #e2e8f0;
        overflow: hidden;
      }

      .lwc-vid {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        transition: opacity 0.35s ease, transform 0.35s ease;
      }

      .lwc-top-badges {
        position: absolute;
        top: 12px;
        left: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
        z-index: 4;
        pointer-events: none;
      }

      .lwc-badge {
        background: rgba(15, 23, 42, 0.72);
        color: #fff;
        font-size: 11.5px;
        font-weight: 600;
        padding: 5px 10px;
        border-radius: 999px;
        backdrop-filter: blur(6px);
      }
      .lwc-live-dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #22c55e;
        margin-right: 5px;
      }

      /* Draggable & Resizable Timer HUD */
      #lwc-timer-hud {
        position: absolute;
        z-index: 6;
        background: rgba(15, 23, 42, 0.78);
        backdrop-filter: blur(8px);
        border: 2px solid #ff6b1a;
        border-radius: 14px;
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 6px 12px;
        cursor: grab;
        user-select: none;
        animation: lwcPulseGlow 2.4s infinite ease-in-out;
        overflow: hidden;
      }
      #lwc-timer-hud:active { cursor: grabbing; }
      .lwc-locked #lwc-timer-hud { cursor: default; }

      .lwc-timer-hint {
        font-size: 9.5px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: rgba(255, 255, 255, 0.78);
        margin-bottom: 1px;
      }
      #lwc-timer-val {
        font-size: clamp(28px, 4.2vw, 44px);
        font-weight: 800;
        line-height: 1;
        font-variant-numeric: tabular-nums;
      }

      /* Draggable & Resizable Stacked Side Zoom Pills */
      #lwc-zoom-hud {
        position: absolute;
        z-index: 6;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(6px);
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 14px;
        padding: 7px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 6px;
        cursor: grab;
        user-select: none;
      }
      #lwc-zoom-hud:active { cursor: grabbing; }
      .lwc-locked #lwc-zoom-hud { cursor: default; }

      .lwc-zoom-btn {
        width: 100%;
        border: none;
        border-radius: 999px;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.9);
        color: #1e293b;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .lwc-zoom-btn.active {
        background: #ea580c;
        color: #fff;
        box-shadow: 0 4px 12px rgba(234, 88, 12, 0.4);
      }

      /* Resize Corner Handle */
      .lwc-resize-handle {
        position: absolute;
        right: 3px;
        bottom: 3px;
        width: 14px;
        height: 14px;
        cursor: nwse-resize;
        z-index: 10;
        background: linear-gradient(135deg, transparent 50%, rgba(100, 116, 139, 0.65) 50%);
        border-bottom-right-radius: 4px;
      }
      .lwc-locked .lwc-resize-handle { display: none; }

      /* Controls & Routines Panel */
      .lwc-ctrl-body {
        flex: 1;
        overflow-y: auto;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        background: #f8fafc;
      }

      .lwc-input-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .lwc-input {
        flex: 1;
        padding: 10px 14px;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
        font-size: 13.5px;
        outline: none;
        background: #fff;
      }
      .lwc-input:focus { border-color: #ea580c; }

      .lwc-icon-btn {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 1px solid #cbd5e1;
        background: #fff;
        cursor: pointer;
        font-size: 15px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .lwc-send-btn {
        background: #ea580c;
        color: #fff;
        border: none;
        border-radius: 999px;
        padding: 10px 18px;
        font-weight: 700;
        font-size: 13.5px;
        cursor: pointer;
      }

      .lwc-chips {
        display: flex;
        gap: 7px;
        flex-wrap: wrap;
      }
      .lwc-chip {
        background: #fff7ed;
        color: #9a3412;
        border: 1px solid #fed7aa;
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }
      .lwc-chip:hover { background: #ffedd5; }

      .lwc-reply-card {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 12px 14px;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }
      .lwc-reply-text {
        font-size: 13.5px;
        line-height: 1.48;
        color: #1e293b;
      }
      .lwc-reply-meta {
        font-size: 11px;
        color: #64748b;
        margin-top: 5px;
      }
      .lwc-speak-btn {
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #0f172a;
        border-radius: 999px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }

      .lwc-settings-drawer {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12.5px;
      }

      .lwc-section-hdr {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: #64748b;
      }

      .lwc-routine-card {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 11px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .lwc-routine-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #0f172a;
      }
      .lwc-routine-sub {
        font-size: 12px;
        color: #64748b;
        margin-top: 2px;
      }
      .lwc-start-btn {
        background: #ea580c;
        color: #fff;
        border: none;
        border-radius: 999px;
        padding: 7px 16px;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }

      /* TV View Fullscreen Stage */
      .lwc-tv-mode #lwc-win-video {
        left: 16px !important;
        top: 16px !important;
        width: calc(100vw - 32px) !important;
        height: calc(100vh - 32px) !important;
        z-index: 20 !important;
      }

      /* Mobile Single-Card Responsive Mode */
      @media (max-width: 860px) {
        #lwc-workspace {
          overflow-y: auto;
          padding: 10px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .lwc-win {
          position: relative !important;
          left: auto !important;
          top: auto !important;
          width: 100% !important;
          min-width: 0 !important;
          min-height: 0 !important;
        }
        #lwc-win-video { height: 52vh !important; }
        #lwc-win-ctrl { height: auto !important; }
        .lwc-chips { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 4px; }
        .lwc-resize-handle, .lwc-desktop-only { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function makeDraggableAndResizable(el, layoutKey, boundsEl) {
    if (!el) return;
    const handle = el.querySelector("[data-drag-handle]") || el;
    const resizer = el.querySelector(".lwc-resize-handle");

    handle.addEventListener("pointerdown", (e) => {
      if (state.layout.locked || isMobile() || e.target.closest("button, input")) return;
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const rect = el.getBoundingClientRect();
      const parentRect = boundsEl ? boundsEl.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const origLeft = rect.left - parentRect.left;
      const origTop = rect.top - parentRect.top;

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const maxLeft = Math.max(0, parentRect.width - rect.width);
        const maxTop = Math.max(0, parentRect.height - rect.height);
        const nextLeft = Math.min(maxLeft, Math.max(0, origLeft + dx));
        const nextTop = Math.min(maxTop, Math.max(0, origTop + dy));
        el.style.left = `${nextLeft}px`;
        el.style.top = `${nextTop}px`;
        state.layout[layoutKey].left = Math.round(nextLeft);
        state.layout[layoutKey].top = Math.round(nextTop);
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        saveLayout();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    });

    if (resizer) {
      resizer.addEventListener("pointerdown", (e) => {
        if (state.layout.locked || isMobile()) return;
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startY = e.clientY;
        const origW = el.offsetWidth;
        const origH = el.offsetHeight;

        const onMove = (ev) => {
          const nextW = Math.max(96, origW + (ev.clientX - startX));
          const nextH = Math.max(72, origH + (ev.clientY - startY));
          el.style.width = `${nextW}px`;
          el.style.height = `${nextH}px`;
          state.layout[layoutKey].width = Math.round(nextW);
          state.layout[layoutKey].height = Math.round(nextH);
        };

        const onUp = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          saveLayout();
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
    }
  }

  function applySavedBoxStyles() {
    if (isMobile()) return;
    const map = [
      ["lwc-win-video", "videoWin"],
      ["lwc-win-ctrl", "ctrlWin"],
      ["lwc-timer-hud", "timerHud"],
      ["lwc-zoom-hud", "zoomHud"]
    ];
    map.forEach(([id, key]) => {
      const el = document.getElementById(id);
      const box = state.layout[key];
      if (el && box) {
        el.style.left = `${box.left}px`;
        el.style.top = `${box.top}px`;
        el.style.width = `${box.width}px`;
        el.style.height = `${box.height}px`;
      }
    });
  }

  function renderControlsBody() {
    const container = document.getElementById("lwc-ctrl-body");
    if (!container) return;

    const routines = isMobile() && !state.showAllMobileRoutines
      ? BUILTIN_ROUTINES.slice(0, 3)
      : BUILTIN_ROUTINES;

    container.innerHTML = `
      <form id="lwc-prompt-form" class="lwc-input-row">
        <input id="lwc-prompt-input" class="lwc-input" type="text" placeholder="Ask anything or request a routine..." autocomplete="off" />
        <button type="button" id="lwc-settings-toggle" class="lwc-icon-btn" title="Voice & AI Key Setup">⚙️</button>
        <button type="submit" class="lwc-send-btn">Send</button>
      </form>

      ${state.showSettings ? `
        <div class="lwc-settings-drawer">
          <div style="font-weight:700;color:#0f172a;">Voice & Gemini AI Key Setup (${APP_VERSION})</div>
          <div class="lwc-input-row">
            <input id="lwc-api-input" class="lwc-input" type="password" placeholder="Paste Gemini API Key (optional)" value="${escapeHtml(state.apiKey)}" />
            <button type="button" id="lwc-save-api" class="lwc-send-btn">Save</button>
          </div>
          <div style="color:#64748b;">Stored locally in your browser. Works offline with built-in routines & voice.</div>
        </div>
      ` : ""}

      <div class="lwc-chips">
        <button type="button" class="lwc-chip" data-quick="Guided Wall or Floor Push-Ups">💪 Push-Ups</button>
        <button type="button" class="lwc-chip" data-quick="Side Reach, Hip & Lower Back Ease">🙆 Side Reach</button>
        <button type="button" class="lwc-chip" data-quick="Gentle Core & Plank Hold">🧘 Gentle Plank</button>
        <button type="button" class="lwc-chip" data-quick="Neck & Shoulder Tension Release">✨ Neck & Shoulders</button>
      </div>

      <div class="lwc-reply-card">
        <div>
          <div class="lwc-reply-text">${escapeHtml(state.lastReply)}</div>
          <div class="lwc-reply-meta">${state.apiKey ? "Gemini AI key saved" : "Offline Coach Mode"} • English Voice Ready</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" id="lwc-speak-btn" class="lwc-speak-btn">🔊 Speak</button>
          ${state.activeWorkout ? `<button type="button" id="lwc-stop-btn" class="lwc-speak-btn" style="color:#dc2626;">⏹ Stop</button>` : ""}
        </div>
      </div>

      <div class="lwc-section-hdr">
        <span>Guided Movement Routines</span>
        ${isMobile() ? `<button type="button" id="lwc-toggle-all-routines" style="border:none;background:none;color:#ea580c;font-weight:700;cursor:pointer;">${state.showAllMobileRoutines ? "Show less" : "Show all"}</button>` : ""}
      </div>

      ${routines.map((r) => `
        <div class="lwc-routine-card">
          <div>
            <div class="lwc-routine-title">${escapeHtml(r.title)} <span style="font-weight:500;color:#64748b;">• ${escapeHtml(r.duration)}</span></div>
            <div class="lwc-routine-sub">${escapeHtml(r.summary)}</div>
          </div>
          <button type="button" class="lwc-start-btn" data-routine-id="${escapeHtml(r.id)}">Start</button>
        </div>
      `).join("")}
    `;

    const form = document.getElementById("lwc-prompt-form");
    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = document.getElementById("lwc-prompt-input");
        handlePromptSubmit(inp ? inp.value : "");
      });
    }

    const toggleSettings = document.getElementById("lwc-settings-toggle");
    if (toggleSettings) {
      toggleSettings.addEventListener("click", () => {
        state.showSettings = !state.showSettings;
        renderControlsBody();
      });
    }

    const saveApiBtn = document.getElementById("lwc-save-api");
    if (saveApiBtn) {
      saveApiBtn.addEventListener("click", () => {
        const apiInp = document.getElementById("lwc-api-input");
        state.apiKey = apiInp ? apiInp.value.trim() : "";
        localStorage.setItem(STORAGE_KEY_API, state.apiKey);
        state.showSettings = false;
        renderControlsBody();
      });
    }

    const speakBtn = document.getElementById("lwc-speak-btn");
    if (speakBtn) {
      speakBtn.addEventListener("click", () => speakText(state.lastReply));
    }

    const stopBtn = document.getElementById("lwc-stop-btn");
    if (stopBtn) {
      stopBtn.addEventListener("click", () => stopWorkout(true));
    }

    const toggleMobileRoutines = document.getElementById("lwc-toggle-all-routines");
    if (toggleMobileRoutines) {
      toggleMobileRoutines.addEventListener("click", () => {
        state.showAllMobileRoutines = !state.showAllMobileRoutines;
        renderControlsBody();
      });
    }

    container.querySelectorAll(".lwc-chip").forEach((chip) => {
      chip.addEventListener("click", () => handlePromptSubmit(chip.dataset.quick));
    });

    container.querySelectorAll(".lwc-start-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = BUILTIN_ROUTINES.find((r) => r.id === btn.dataset.routineId);
        if (found) startWorkout(found);
      });
    });
  }

  function closeWorkspace() {
    stopWorkout(false);
    stopSpeaking();
    const ws = document.getElementById("lwc-workspace");
    if (ws) ws.remove();
  }

  function openWorkspace() {
    injectStyles();
    const existing = document.getElementById("lwc-workspace");
    if (existing) existing.remove();

    const ws = document.createElement("div");
    ws.id = "lwc-workspace";
    if (state.layout.locked) ws.classList.add("lwc-locked");
    if (state.tvView) ws.classList.add("lwc-tv-mode");

    ws.innerHTML = `
      <div id="lwc-win-video" class="lwc-win">
        <div class="lwc-win-header" data-drag-handle>
          <div>
            <div class="lwc-win-title">Leanne's Wellness Coach</div>
            <div class="lwc-win-sub">Gentle Movement & Everyday Support</div>
          </div>
          <div class="lwc-hdr-actions">
            <button type="button" id="lwc-tv-btn" class="lwc-hdr-btn">TV View</button>
            <button type="button" id="lwc-lock-btn" class="lwc-hdr-btn lwc-desktop-only">${state.layout.locked ? "🔒 Locked" : "🔓 Lock"}</button>
            <button type="button" id="lwc-reset-btn" class="lwc-hdr-btn lwc-desktop-only">Reset Layout</button>
            <button type="button" class="lwc-close-btn" data-close-ws title="Close">×</button>
          </div>
        </div>
        <div id="lwc-stage" class="lwc-stage">
          <video id="lwc-vid-0" class="lwc-vid" src="${VIDEO_CLIPS.idle}" poster="coach-avatar.png" autoplay loop muted playsinline style="opacity:1;"></video>
          <video id="lwc-vid-1" class="lwc-vid" src="${VIDEO_CLIPS.talk}" poster="coach-avatar.png" loop muted playsinline style="opacity:0;"></video>

          <div class="lwc-top-badges">
            <span id="lwc-status-pill" class="lwc-badge">Coach Ready</span>
            <span class="lwc-badge"><span class="lwc-live-dot"></span>LIVE</span>
          </div>

          <div id="lwc-timer-hud" data-drag-handle>
            <div class="lwc-timer-hint">Timer • Drag / Resize</div>
            <div id="lwc-timer-val">0:45</div>
            <div class="lwc-resize-handle"></div>
          </div>

          <div id="lwc-zoom-hud" data-drag-handle>
            <button type="button" class="lwc-zoom-btn" data-cam="jacket">Jacket</button>
            <button type="button" class="lwc-zoom-btn" data-cam="closeup">Close-Up</button>
            <button type="button" class="lwc-zoom-btn active" data-cam="full">Full Body</button>
            <div class="lwc-resize-handle"></div>
          </div>
        </div>
        <div class="lwc-resize-handle"></div>
      </div>

      <div id="lwc-win-ctrl" class="lwc-win">
        <div class="lwc-win-header" data-drag-handle>
          <div>
            <div class="lwc-win-title">Coach Controls & Routines</div>
            <div class="lwc-win-sub">Drag header to move • Drag corner to resize</div>
          </div>
          <div class="lwc-hdr-actions">
            <button type="button" class="lwc-close-btn" data-close-ws title="Close">×</button>
          </div>
        </div>
        <div id="lwc-ctrl-body" class="lwc-ctrl-body"></div>
        <div class="lwc-resize-handle"></div>
      </div>
    `;

    document.body.appendChild(ws);
    applySavedBoxStyles();
    applyCamera(state.camera);
    renderControlsBody();

    const stage = document.getElementById("lwc-stage");
    makeDraggableAndResizable(document.getElementById("lwc-win-video"), "videoWin", null);
    makeDraggableAndResizable(document.getElementById("lwc-win-ctrl"), "ctrlWin", null);
    makeDraggableAndResizable(document.getElementById("lwc-timer-hud"), "timerHud", stage);
    makeDraggableAndResizable(document.getElementById("lwc-zoom-hud"), "zoomHud", stage);

    ws.querySelectorAll("[data-close-ws]").forEach((b) => b.addEventListener("click", closeWorkspace));

    ws.querySelectorAll(".lwc-zoom-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        applyCamera(btn.dataset.cam);
      });
    });

    const tvBtn = document.getElementById("lwc-tv-btn");
    if (tvBtn) {
      tvBtn.addEventListener("click", () => {
        state.tvView = !state.tvView;
        ws.classList.toggle("lwc-tv-mode", state.tvView);
        tvBtn.classList.toggle("active", state.tvView);
      });
    }

    const lockBtn = document.getElementById("lwc-lock-btn");
    if (lockBtn) {
      lockBtn.addEventListener("click", () => {
        state.layout.locked = !state.layout.locked;
        ws.classList.toggle("lwc-locked", state.layout.locked);
        lockBtn.textContent = state.layout.locked ? "🔒 Locked" : "🔓 Lock";
        saveLayout();
      });
    }

    const resetBtn = document.getElementById("lwc-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        state.layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
        saveLayout();
        ws.classList.remove("lwc-locked", "lwc-tv-mode");
        if (lockBtn) lockBtn.textContent = "🔓 Lock";
        if (tvBtn) tvBtn.classList.remove("active");
        state.tvView = false;
        applySavedBoxStyles();
      });
    }
  }

  function bindLauncherTriggers() {
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-open-coach], #open-coach-btn, .open-coach-btn");
      if (trigger) {
        e.preventDefault();
        openWorkspace();
      }
    });

    const existingModal = document.querySelector("[role='dialog'], .coach-modal, #coach-modal");
    if (existingModal) {
      existingModal.style.display = "none";
      openWorkspace();
    }
  }

  window.LeannesCoach = {
    version: APP_VERSION,
    open: openWorkspace,
    close: closeWorkspace,
    startRoutine: (id) => {
      const r = BUILTIN_ROUTINES.find((item) => item.id === id);
      if (r) startWorkout(r);
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindLauncherTriggers);
  } else {
    bindLauncherTriggers();
  }
})();
