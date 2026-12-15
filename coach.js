// coach.js — v23 Single-Column Modal Fix, Zero-503 Gemini Routing & Honest Video-Clip Explanations
(function () {
  const GEMINI_KEY_STORAGE = "wellness_gemini_api_key";
  // Prioritizes stable GA endpoints first to avoid 503 overload on preview models
  const GEMINI_MODELS = [
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-3-flash-preview"
  ];

  const BASE_ROUTINES = [
    {
      id: "morning-wakeup",
      title: "Gentle Morning Wake-Up",
      durationLabel: "2 min",
      subtitle: "Slow belly breathing, overhead arm reaches & shallow mini squats",
      steps: [
        {
          name: "Slow Belly Breathing",
          seconds: 35,
          clip: "breathe",
          cue: "Step 1 of 3. Stand tall with relaxed shoulders and take slow, steady belly breaths. Inhale gently for four counts, and exhale smoothly for six."
        },
        {
          name: "Slow Overhead Arm Reaches",
          seconds: 40,
          clip: "arms",
          cue: "Step 2 of 3. Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides."
        },
        {
          name: "Gentle Mini Squats",
          seconds: 45,
          clip: "squat",
          cue: "Step 3 of 3. Finish with shallow, comfortable mini squats. Keep your chest lifted and only bend as far as feels easy."
        }
      ]
    },
    {
      id: "energy-lift",
      title: "3-Minute Energy Lift",
      durationLabel: "3 min",
      subtitle: "Overhead arm sweeps, shallow mini squats & energizing breaths",
      steps: [
        {
          name: "Wide Overhead Arm Sweeps",
          seconds: 50,
          clip: "arms",
          cue: "Step 1 of 3. Sweep both arms wide and overhead in a smooth, unhurried rhythm to open your chest and wake up your upper body."
        },
        {
          name: "Steady Mini Squats",
          seconds: 50,
          clip: "squat",
          cue: "Step 2 of 3. Move into steady, shallow mini squats. Press evenly through your heels and stand tall with each breath."
        },
        {
          name: "Deep Energizing Breaths",
          seconds: 40,
          clip: "breathe",
          cue: "Step 3 of 3. Stand tall with feet hip-width apart and take deep, energizing breaths to finish refreshed."
        }
      ]
    },
    {
      id: "calm-reset",
      title: "Calm & Reset Breathwork",
      durationLabel: "2 min",
      subtitle: "Paced 4-6 breathing & breath-synced arm raises",
      steps: [
        {
          name: "Paced 4-6 Calming Breaths",
          seconds: 45,
          clip: "breathe",
          cue: "Step 1 of 3. Let your shoulders drop away from your ears. Breathe in slowly for four seconds, and exhale softly for six."
        },
        {
          name: "Breath-Synced Arm Raises",
          seconds: 40,
          clip: "arms",
          cue: "Step 2 of 3. Match your breath to slow overhead arm raises. Inhale as your arms lift up, and exhale as they float back down."
        },
        {
          name: "Quiet Stillness Breaths",
          seconds: 35,
          clip: "breathe",
          cue: "Step 3 of 3. Settle into quiet stillness for slow, unhurried breaths, letting your jaw and hands soften completely."
        }
      ]
    },
    {
      id: "lower-body-ease",
      title: "Lower Body & Leg Strength",
      durationLabel: "2.5 min",
      subtitle: "Two gentle sets of shallow mini squats with standing breath recovery",
      steps: [
        {
          name: "Shallow Mini Squats (Set 1)",
          seconds: 45,
          clip: "squat",
          cue: "Step 1 of 3. Start with slow, shallow mini squats. Keep your weight balanced in your heels and stay within a comfortable range."
        },
        {
          name: "Standing Breath Recovery",
          seconds: 30,
          clip: "breathe",
          cue: "Step 2 of 3. Pause standing tall and take slow, steady recovery breaths."
        },
        {
          name: "Shallow Mini Squats (Set 2)",
          seconds: 45,
          clip: "squat",
          cue: "Step 3 of 3. One more gentle set of shallow mini squats at your own pace, keeping your chest tall and breath smooth."
        }
      ]
    }
  ];

  const CLIPS = {
    idle: "coach-idle.mp4",
    talk: "coach-talk.mp4",
    arms: "coach-arms.mp4",
    squat: "coach-squat.mp4",
    breathe: "coach-breathe.mp4"
  };

  let routines = BASE_ROUTINES.slice();
  let activeRoutine = null;
  let activeStepIndex = 0;
  let stepRemaining = 0;
  let stepTimerId = null;
  let currentFraming = "jacket";
  let lastReplyText = "";
  let initializedModal = null;

  const videoEls = {};

  function getApiKey() {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("key");
    if (fromUrl && fromUrl.trim().length > 10) {
      localStorage.setItem(GEMINI_KEY_STORAGE, fromUrl.trim());
    }
    return (
      localStorage.getItem(GEMINI_KEY_STORAGE) ||
      localStorage.getItem("gemini_api_key") ||
      ""
    ).trim();
  }

  function setApiKey(k) {
    localStorage.setItem(GEMINI_KEY_STORAGE, (k || "").trim());
  }

  function applyFraming() {
    Object.entries(videoEls).forEach(([key, v]) => {
      if (!v) return;
      v.style.transition = "transform 0.28s ease";
      if (currentFraming === "full") {
        v.style.objectFit = "contain";
        v.style.objectPosition = "center center";
        v.style.transform = "scale(1)";
      } else if (currentFraming === "closeup") {
        v.style.objectFit = "cover";
        v.style.objectPosition = "center 18%";
        v.style.transform = "scale(1.48)";
      } else {
        v.style.objectFit = "cover";
        v.style.objectPosition = "center 22%";
        v.style.transform = key === "talk" ? "scale(1.06)" : "scale(1.18)";
      }
    });
  }

  function switchClip(key, restart = false) {
    const targetKey = CLIPS[key] ? key : "idle";
    Object.entries(videoEls).forEach(([k, v]) => {
      if (!v) return;
      if (k === targetKey) {
        if (restart) {
          try { v.currentTime = 0; } catch (_) {}
        }
        v.style.opacity = "1";
        v.style.zIndex = "3";
        v.play().catch(() => {});
      } else {
        v.style.opacity = "0";
        v.style.zIndex = "2";
      }
    });
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  function updateStagePill() {
    const pill = document.getElementById("coach-v23-step-pill");
    if (!pill) return;
    if (!activeRoutine) {
      pill.style.display = "none";
      return;
    }
    const step = activeRoutine.steps[activeStepIndex];
    pill.style.display = "inline-flex";
    pill.textContent = `Step ${activeStepIndex + 1}/${activeRoutine.steps.length} • ${step.name} • ${formatSec(stepRemaining)}`;
  }

  function updateStatusFooter(sourceLabel) {
    const el = document.getElementById("coach-v23-status");
    if (!el) return;
    const voiceLabel = window.CoachVoice ? window.CoachVoice.getStatusLabel() : "Coach Voice Ready";
    el.textContent = `${sourceLabel} • Voice: ${voiceLabel}`;
  }

  function setReplyBox(text, sourceLabel = "Offline Coach") {
    lastReplyText = text;
    const box = document.getElementById("coach-v23-reply-text");
    if (box) box.textContent = text;
    updateStatusFooter(sourceLabel);
  }

  function speakCoaching(text, { useTalkClip = true, onDone = null } = {}) {
    if (!window.CoachVoice) {
      if (onDone) onDone();
      return;
    }
    window.CoachVoice.speak(text, {
      onStart: () => {
        if (useTalkClip && !activeRoutine) {
          switchClip("talk", true);
        }
      },
      onEnd: () => {
        if (activeRoutine) {
          const step = activeRoutine.steps[activeStepIndex];
          switchClip(step ? step.clip : "idle", false);
        } else {
          switchClip("idle", false);
        }
        if (onDone) onDone();
      }
    });
  }

  function stopRoutine(silent = false) {
    if (stepTimerId) {
      clearInterval(stepTimerId);
      stepTimerId = null;
    }
    activeRoutine = null;
    activeStepIndex = 0;
    stepRemaining = 0;
    updateStagePill();
    renderRoutinesList();
    if (!silent && window.CoachVoice) {
      window.CoachVoice.stop();
    }
    switchClip("idle", false);
  }

  function runRoutineStep(index) {
    if (!activeRoutine) return;
    if (index >= activeRoutine.steps.length) {
      const doneTitle = activeRoutine.title;
      stopRoutine(true);
      const msg = `Wonderful job finishing ${doneTitle}! Take a sip of water and enjoy how refreshed you feel.`;
      setReplyBox(msg, "Routine Complete");
      speakCoaching(msg, { useTalkClip: true });
      return;
    }

    activeStepIndex = index;
    const step = activeRoutine.steps[index];
    stepRemaining = step.seconds;
    updateStagePill();
    renderRoutinesList();

    switchClip(step.clip, true);
    setReplyBox(step.cue, activeRoutine.title);

    if (window.CoachVoice) {
      window.CoachVoice.playStepChime();
      speakCoaching(step.cue, { useTalkClip: false });
    }

    if (stepTimerId) clearInterval(stepTimerId);
    stepTimerId = setInterval(() => {
      if (!activeRoutine) {
        clearInterval(stepTimerId);
        stepTimerId = null;
        return;
      }
      stepRemaining -= 1;
      updateStagePill();
      if (stepRemaining <= 0) {
        clearInterval(stepTimerId);
        stepTimerId = null;
        runRoutineStep(activeStepIndex + 1);
      }
    }, 1000);
  }

  function startRoutineById(id) {
    const found = routines.find(r => r.id === id);
    if (!found) return;
    if (activeRoutine && activeRoutine.id === id) {
      stopRoutine(false);
      setReplyBox("Routine paused. Tap Start whenever you're ready to begin again.", "Offline Coach");
      return;
    }
    stopRoutine(false);
    activeRoutine = found;
    runRoutineStep(0);
  }

  function checkUnfilmedMove(text) {
    const q = text.toLowerCase();
    const unfilmed = [
      { key: /push[\s-]?up/, name: "push-ups" },
      { key: /plank/, name: "planks" },
      { key: /lunge/, name: "lunges" },
      { key: /sit[\s-]?up|crunch/, name: "sit-ups" },
      { key: /burpee/, name: "burpees" },
      { key: /jumping jack/, name: "jumping jacks" },
      { key: /yoga|downward dog/, name: "floor yoga poses" }
    ];
    return unfilmed.find(m => m.key.test(q)) || null;
  }

  function buildCustomWorkoutFromPrompt(promptText) {
    const q = promptText.toLowerCase();
    const minMatch = q.match(/(\d+)\s*(?:min|minute)/);
    const totalMinutes = minMatch ? Math.min(10, Math.max(1, parseInt(minMatch[1], 10))) : 3;
    const totalSec = totalMinutes * 60;

    const wantsArms = /arm|shoulder|upper|chest|reach|wake|energy/.test(q);
    const wantsLegs = /leg|squat|lower|knee|hip|strength|glute/.test(q);
    const wantsCalm = /calm|breath|relax|stress|sleep|cool|slow/.test(q);

    const blocks = [];
    if (wantsCalm && !wantsArms && !wantsLegs) {
      blocks.push(
        { name: "Slow Belly Breathing", clip: "breathe", cue: "Begin with slow, steady belly breathing. Inhale gently for four counts and exhale softly for six." },
        { name: "Breath-Synced Arm Raises", clip: "arms", cue: "Float both arms slowly overhead as you inhale, then lower them smoothly back down as you exhale." },
        { name: "Quiet Stillness Breaths", clip: "breathe", cue: "Finish with quiet, unhurried breaths, letting your shoulders and hands soften completely." }
      );
    } else if (wantsLegs && !wantsArms) {
      blocks.push(
        { name: "Centering Warm-Up Breaths", clip: "breathe", cue: "Start with tall posture and slow, steady warm-up breaths." },
        { name: "Shallow Mini Squats (Set 1)", clip: "squat", cue: "Move into slow, shallow mini squats. Keep your weight in your heels and stay within an easy range." },
        { name: "Overhead Arm Reaches", clip: "arms", cue: "Stand tall and reach both arms overhead to lengthen your spine between sets." },
        { name: "Shallow Mini Squats (Set 2)", clip: "squat", cue: "Finish with a second smooth set of shallow mini squats at your own pace." }
      );
    } else if (wantsArms && !wantsLegs) {
      blocks.push(
        { name: "Centering Warm-Up Breaths", clip: "breathe", cue: "Begin standing tall with slow, centering breaths." },
        { name: "Overhead Arm Reaches", clip: "arms", cue: "Float both arms slowly overhead and lower them with control." },
        { name: "Wide Overhead Arm Sweeps", clip: "arms", cue: "Sweep both arms wide and overhead in a smooth, energizing rhythm." },
        { name: "Deep Recovery Breaths", clip: "breathe", cue: "Finish with deep, steady breaths to settle your heart rate." }
      );
    } else {
      blocks.push(
        { name: "Centering Warm-Up Breaths", clip: "breathe", cue: "Begin with slow, steady belly breaths to center your posture." },
        { name: "Overhead Arm Reaches", clip: "arms", cue: "Reach both arms smoothly overhead as you breathe in, then lower them gently." },
        { name: "Shallow Mini Squats", clip: "squat", cue: "Move into comfortable, shallow mini squats with your chest tall." },
        { name: "Deep Cool-Down Breaths", clip: "breathe", cue: "Finish standing tall with slow, refreshing cool-down breaths." }
      );
    }

    const perStep = Math.max(20, Math.round(totalSec / blocks.length));
    const steps = blocks.map((b, i) => ({
      name: b.name,
      seconds: perStep,
      clip: b.clip,
      cue: `Step ${i + 1} of ${blocks.length}. ${b.cue}`
    }));

    const title = `Custom ${totalMinutes}-Min Routine`;
    const customRoutine = {
      id: "custom-" + Date.now(),
      title,
      durationLabel: `${totalMinutes} min`,
      subtitle: steps.map(s => s.name).join(" • "),
      steps
    };

    routines = [customRoutine, ...routines.filter(r => !r.id.startsWith("custom-"))];
    renderRoutinesList();
    return customRoutine;
  }

  function isWorkoutRequest(text) {
    const q = text.toLowerCase();
    return /(build|create|make|give|start|custom|new).*(workout|routine|stretch|exercise|minute|min)/.test(q) ||
      /(workout|routine) for/.test(q);
  }

  function generateOfflineReply(promptText) {
    const q = promptText.toLowerCase();
    const missing = checkUnfilmedMove(q);
    if (missing) {
      return `I don't have a video recorded for ${missing.name} yet—right now my video demos cover slow belly breathing, overhead arm reaches, and shallow mini squats. Would you like me to build a custom standing routine using those movements instead?`;
    }
    if (/again|repeat|one more/.test(q) && lastReplyText) {
      return lastReplyText;
    }
    if (/stop|pause|cancel/.test(q)) {
      stopRoutine(true);
      return "I've stopped the active routine. Take a breather and let me know whenever you're ready for the next step.";
    }
    if (/water|hydrat|drink|thirst/.test(q)) {
      return "Drinking a full glass of water right now is one of the easiest ways to boost your energy and ease stiffness. Take a few slow sips before your next movement.";
    }
    if (/tired|fatigue|low energy|sluggish|sleep/.test(q)) {
      return "When your energy feels low, two minutes of slow overhead arm reaches and gentle mini squats will wake up your circulation without wearing you out. Tap Start on the 3-Minute Energy Lift whenever you're ready.";
    }
    if (/stress|anxi|overwhelm|calm|nervous/.test(q)) {
      return "Let's slow things down together. Drop your shoulders, breathe in gently through your nose for four seconds, and exhale for six. You can also tap Start on Calm & Reset Breathwork below.";
    }
    if (/knee|leg|squat|stiff|back|hip/.test(q)) {
      return "Keep every movement gentle and pain-free. Shallow mini squats paired with slow belly breathing help warm up your legs and lower body without straining your joints.";
    }
    return "I'm right here with you! You can tap Start on any guided routine below, or ask me to build a custom standing workout using breathing, arm reaches, and mini squats.";
  }

  async function askGeminiIfAvailable(promptText) {
    const key = getApiKey();
    if (!key || !navigator.onLine) return null;

    const systemPrompt =
      "You are Leanne's warm, encouraging wellness coach. Keep answers concise (2-3 short sentences, plain text without markdown asterisks or bullet points) so they sound natural when spoken aloud. IMPORTANT: Your video demos ONLY cover three movements: slow belly breathing, overhead arm reaches, and shallow mini squats. If the user asks you to demonstrate another exercise (like push-ups, planks, or lunges), explain briefly how to do it in words and politely note that you don't have a video clip for that move yet while offering a standing arm-and-squat routine instead.";

    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: promptText }] }],
              generationConfig: { temperature: 0.7, maxOutputTokens: 160 }
            })
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const reply =
          data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts &&
          data.candidates[0].content.parts.map(p => p.text).join(" ").trim();
        if (reply) {
          return { text: reply, source: `Gemini AI (${model})` };
        }
      } catch (_) {}
    }
    return null;
  }

  async function handleUserMessage(rawText) {
    const text = (rawText || "").trim();
    if (!text) return;

    const missing = checkUnfilmedMove(text);
    if (missing && isWorkoutRequest(text)) {
      const msg = `I don't have a video recorded for ${missing.name} yet—my video clips cover slow belly breathing, overhead arm reaches, and shallow mini squats. Say 'Build a 3-minute standing routine' anytime and I'll guide you through those!`;
      setReplyBox(msg, "Coach");
      speakCoaching(msg, { useTalkClip: true });
      return;
    }

    if (isWorkoutRequest(text)) {
      const custom = buildCustomWorkoutFromPrompt(text);
      const intro = `I built a ${custom.title} for you with ${custom.steps.length} video-matched steps. Starting Step 1 now!`;
      setReplyBox(intro, "Custom Workout Builder");
      startRoutineById(custom.id);
      return;
    }

    setReplyBox("Thinking...", "Coach");
    const online = await askGeminiIfAvailable(text);
    if (online) {
      setReplyBox(online.text, online.source);
      speakCoaching(online.text, { useTalkClip: true });
    } else {
      const offline = generateOfflineReply(text);
      setReplyBox(offline, "Offline Coach");
      speakCoaching(offline, { useTalkClip: true });
    }
  }

  function renderRoutinesList() {
    const list = document.getElementById("coach-v23-routines");
    if (!list) return;
    list.innerHTML = "";
    routines.forEach(r => {
      const isRunning = activeRoutine && activeRoutine.id === r.id;
      const card = document.createElement("div");
      card.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:14px;background:#fff;border:1px solid " +
        (isRunning ? "#ea580c" : "#e5e7eb") +
        ";margin-bottom:10px;box-shadow:0 1px 3px rgba(0,0,0,0.04);";

      const info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0;";
      info.innerHTML = `
        <div style="font-weight:700;font-size:14px;color:#111827;">${r.title} <span style="font-weight:500;color:#6b7280;font-size:12px;">• ${r.durationLabel}</span></div>
        <div style="font-size:12px;color:#4b5563;margin-top:2px;line-height:1.35;">${r.subtitle}</div>
      `;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = isRunning ? "Stop" : "Start";
      btn.style.cssText =
        "padding:8px 16px;border-radius:999px;border:none;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;" +
        (isRunning
          ? "background:#111827;color:#fff;"
          : "background:#ea580c;color:#fff;");
      btn.onclick = () => startRoutineById(r.id);

      card.appendChild(info);
      card.appendChild(btn);
      list.appendChild(card);
    });
  }

  // Targets the outer modal dialog container so TV View never splits into 2 columns
  function findCoachModal() {
    const allDivs = Array.from(document.querySelectorAll("div"));
    const matches = allDivs.filter(d => {
      const t = d.textContent || "";
      return (
        t.includes("Leanne's Wellness Coach") &&
        t.includes("GUIDED MOVEMENT ROUTINES") &&
        d.offsetHeight > 380 &&
        d.offsetWidth > 300
      );
    });
    if (!matches.length) return null;
    // Pick the outermost dialog container whose parent is the dark backdrop overlay
    matches.sort((a, b) => a.offsetWidth - b.offsetWidth);
    return matches[0];
  }

  function buildUnifiedCoachUI(modal) {
    if (!modal || initializedModal === modal) return;
    initializedModal = modal;

    // Force single-column block layout on modal and its wrapper so TV View never creates side-by-side columns
    modal.style.display = "flex";
    modal.style.flexDirection = "column";
    modal.style.overflow = "hidden";

    const children = Array.from(modal.children);
    const header = children[0];
    if (header) {
      header.style.position = "relative";
      header.style.zIndex = "10";
      header.style.width = "100%";
      const headerBtns = Array.from(header.querySelectorAll("button"));
      headerBtns.forEach(b => {
        if ((b.textContent || "").includes("TV View")) {
          b.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const isTv = modal.dataset.tvMode === "1";
            if (!isTv) {
              modal.dataset.tvMode = "1";
              modal.style.maxWidth = "92vw";
              modal.style.width = "92vw";
              const stg = document.getElementById("coach-v23-stage");
              if (stg) stg.style.height = "58vh";
              b.textContent = "Exit TV";
            } else {
              modal.dataset.tvMode = "0";
              modal.style.maxWidth = "";
              modal.style.width = "";
              const stg = document.getElementById("coach-v23-stage");
              if (stg) stg.style.height = "380px";
              b.textContent = "TV View";
            }
          };
        }
        if ((b.textContent || "").trim() === "×" || (b.textContent || "").trim() === "X") {
          b.addEventListener("click", () => stopRoutine(false));
        }
      });
    }

    // Remove ALL legacy panels below header so no duplicate column or duplicate camera buttons ever appear
    children.slice(1).forEach(el => el.remove());

    const body = document.createElement("div");
    body.id = "coach-v23-body";
    body.style.cssText =
      "width:100%;box-sizing:border-box;padding:14px 16px 20px;background:#f9fafb;overflow-y:auto;max-height:82vh;display:flex;flex-direction:column;gap:14px;";

    // 1. Single Video Stage
    const stage = document.createElement("div");
    stage.id = "coach-v23-stage";
    stage.style.cssText =
      "position:relative;width:100%;height:380px;border-radius:16px;overflow:hidden;background:#111827;box-shadow:0 4px 14px rgba(0,0,0,0.12);flex-shrink:0;";

    Object.entries(CLIPS).forEach(([key, src]) => {
      const v = document.createElement("video");
      v.src = src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = "auto";
      v.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;opacity:0;z-index:2;pointer-events:none;";
      stage.appendChild(v);
      videoEls[key] = v;
    });

    const livePill = document.createElement("div");
    livePill.style.cssText =
      "position:absolute;top:12px;left:12px;z-index:8;background:rgba(17,24,39,0.82);color:#fff;padding:5px 11px;border-radius:999px;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:6px;backdrop-filter:blur(4px);";
    livePill.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:#22c55e;display:inline-block;"></span> LIVE • Coach Ready`;
    stage.appendChild(livePill);

    const stepPill = document.createElement("div");
    stepPill.id = "coach-v23-step-pill";
    stepPill.style.cssText =
      "position:absolute;top:12px;right:12px;z-index:8;background:rgba(17,24,39,0.88);color:#fff;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;display:none;align-items:center;backdrop-filter:blur(4px);";
    stage.appendChild(stepPill);

    const camBar = document.createElement("div");
    camBar.style.cssText =
      "position:absolute;bottom:12px;left:50%;transform:translateX(-50%);z-index:8;display:flex;gap:6px;background:rgba(17,24,39,0.72);padding:5px;border-radius:999px;backdrop-filter:blur(4px);";

    const camModes = [
      { id: "jacket", label: "Jacket" },
      { id: "closeup", label: "Close-Up" },
      { id: "full", label: "Full Body" }
    ];

    const camBtns = {};
    function refreshCamButtons() {
      camModes.forEach(m => {
        const b = camBtns[m.id];
        if (!b) return;
        const active = currentFraming === m.id;
        b.style.background = active ? "#ea580c" : "rgba(255,255,255,0.92)";
        b.style.color = active ? "#fff" : "#111827";
      });
    }

    camModes.forEach(m => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = m.label;
      b.style.cssText =
        "border:none;border-radius:999px;padding:5px 13px;font-size:12px;font-weight:700;cursor:pointer;";
      b.onclick = () => {
        currentFraming = m.id;
        applyFraming();
        refreshCamButtons();
      };
      camBtns[m.id] = b;
      camBar.appendChild(b);
    });
    stage.appendChild(camBar);
    body.appendChild(stage);

    // 2. Q&A + Custom Workout Input Bar
    const qaCard = document.createElement("div");
    qaCard.style.cssText =
      "background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:12px;box-shadow:0 1px 4px rgba(0,0,0,0.04);display:flex;flex-direction:column;gap:10px;";

    const inputRow = document.createElement("div");
    inputRow.style.cssText = "display:flex;align-items:center;gap:8px;";

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Ask a question or say 'Build a 3-minute energy routine'...";
    input.style.cssText =
      "flex:1;min-width:0;padding:10px 12px;border:1px solid #d1d5db;border-radius:12px;font-size:13px;outline:none;color:#111827;";

    const micBtn = document.createElement("button");
    micBtn.type = "button";
    micBtn.title = "Speak your question";
    micBtn.textContent = "🎤";
    micBtn.style.cssText =
      "width:38px;height:38px;border-radius:12px;border:1px solid #fde68a;background:#fef3c7;cursor:pointer;font-size:16px;flex-shrink:0;";

    const sendBtn = document.createElement("button");
    sendBtn.type = "button";
    sendBtn.textContent = "Send";
    sendBtn.style.cssText =
      "padding:10px 16px;border-radius:12px;border:none;background:#ea580c;color:#fff;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;";

    const submitQuestion = () => {
      const val = input.value.trim();
      if (!val) return;
      input.value = "";
      handleUserMessage(val);
    };

    sendBtn.onclick = submitQuestion;
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitQuestion();
      }
    };

    micBtn.onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        setReplyBox("Voice microphone input is not supported in this browser—type your question above anytime!", "Offline Coach");
        return;
      }
      const rec = new SR();
      rec.lang = "en-US";
      micBtn.style.background = "#fca5a5";
      rec.onresult = (ev) => {
        const transcript = ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript;
        if (transcript) {
          input.value = transcript;
          submitQuestion();
        }
      };
      rec.onend = () => { micBtn.style.background = "#fef3c7"; };
      rec.onerror = () => { micBtn.style.background = "#fef3c7"; };
      rec.start();
    };

    inputRow.appendChild(input);
    inputRow.appendChild(micBtn);
    inputRow.appendChild(sendBtn);
    qaCard.appendChild(inputRow);

    const replyBox = document.createElement("div");
    replyBox.style.cssText =
      "background:#f3f4f6;border-radius:12px;padding:10px 12px;font-size:13px;color:#1f2937;line-height:1.45;";
    replyBox.innerHTML = `
      <div id="coach-v23-reply-text">Hi Leanne! I'm right here with you. Tap Start on any routine below, or ask me to build a custom standing workout whenever you're ready.</div>
      <div id="coach-v23-status" style="font-size:11px;color:#6b7280;margin-top:6px;"></div>
    `;
    qaCard.appendChild(replyBox);
    body.appendChild(qaCard);

    // 3. Guided Movement Routines
    const secHeader = document.createElement("div");
    secHeader.textContent = "GUIDED MOVEMENT ROUTINES";
    secHeader.style.cssText =
      "font-size:11px;font-weight:800;letter-spacing:0.06em;color:#6b7280;margin-top:2px;";
    body.appendChild(secHeader);

    const routinesWrap = document.createElement("div");
    routinesWrap.id = "coach-v23-routines";
    body.appendChild(routinesWrap);

    // 4. Voice & AI Key Setup Drawer
    const drawer = document.createElement("details");
    drawer.style.cssText =
      "background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:10px 14px;font-size:13px;color:#111827;";
    drawer.innerHTML = `
      <summary style="font-weight:700;cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;">
        <span>Voice & AI Key Setup</span>
        <span style="color:#ea580c;font-size:12px;">Tap to Configure</span>
      </summary>
      <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px;">
        <div>
          <label style="display:block;font-size:12px;font-weight:600;color:#4b5563;margin-bottom:4px;">Coach Voice Mode</label>
          <select id="coach-v23-voice-select" style="width:100%;padding:8px 10px;border-radius:10px;border:1px solid #d1d5db;font-size:13px;"></select>
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:600;color:#4b5563;margin-bottom:4px;">Optional Gemini API Key (For Open-Ended Online Chat)</label>
          <div style="display:flex;gap:8px;">
            <input id="coach-v23-key-input" type="password" placeholder="Paste Gemini API key..." style="flex:1;padding:8px 10px;border-radius:10px;border:1px solid #d1d5db;font-size:13px;" />
            <button id="coach-v23-save-key" type="button" style="padding:8px 14px;border-radius:10px;border:none;background:#111827;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">Save</button>
          </div>
        </div>
      </div>
    `;
    body.appendChild(drawer);
    modal.appendChild(body);

    const sel = document.getElementById("coach-v23-voice-select");
    if (sel && window.CoachVoice) {
      window.CoachVoice.getVoices().forEach(v => {
        const opt = document.createElement("option");
        opt.value = v.id;
        opt.textContent = v.label;
        sel.appendChild(opt);
      });
      sel.value = window.CoachVoice.getSelectedVoiceId();
      sel.onchange = () => {
        window.CoachVoice.setVoice(sel.value);
        updateStatusFooter("Voice Updated");
        speakCoaching("Hi Leanne! This is my coach voice.", { useTalkClip: true });
      };
    }

    const keyInput = document.getElementById("coach-v23-key-input");
    const saveKeyBtn = document.getElementById("coach-v23-save-key");
    if (keyInput) keyInput.value = getApiKey();
    if (saveKeyBtn && keyInput) {
      saveKeyBtn.onclick = () => {
        setApiKey(keyInput.value);
        setReplyBox("API key saved! Online AI coaching is ready whenever you're connected.", "Settings Saved");
      };
    }

    applyFraming();
    refreshCamButtons();
    switchClip("idle", true);
    renderRoutinesList();
    updateStatusFooter("Offline Coach");
  }

  window.addEventListener("coach-voice-ready", () => {
    updateStatusFooter(activeRoutine ? activeRoutine.title : "Offline Coach");
  });

  const observer = new MutationObserver(() => {
    const modal = findCoachModal();
    if (modal && initializedModal !== modal) {
      buildUnifiedCoachUI(modal);
    }
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(() => {
    const modal = findCoachModal();
    if (modal && initializedModal !== modal) {
      buildUnifiedCoachUI(modal);
    }
  }, 600);
})();
