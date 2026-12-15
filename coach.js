/* coach.js - Wellness Coach Engine (v21: Full Original Routines + Hip Circles + Custom Workout Builder + Distinct Camera Crops) */
(function () {
  "use strict";

  const CLIPS = {
    idle: "./coach-idle.mp4",
    talk: "./coach-talk.mp4",
    arms: "./coach-arms.mp4",
    squat: "./coach-squat.mp4",
    breathe: "./coach-breathe.mp4"
  };

  const GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3-flash-preview",
    "gemini-2.5-flash-lite"
  ];

  const DEFAULT_ROUTINES = [
    {
      id: "morning",
      title: "GENTLE MORNING WAKE-UP",
      meta: "4 MIN • 5 FULL MOVES",
      desc: "Slow belly breaths, shoulder rolls, slow hip circles, overhead arm reaches, and easy side bends.",
      steps: [
        {
          clip: "breathe",
          seconds: 35,
          label: "Slow Belly Breathing",
          cue: "Step 1 of 5: Begin with slow, steady belly breathing. Inhale gently through your nose for four counts, and exhale smoothly for six."
        },
        {
          clip: "arms",
          seconds: 35,
          label: "Gentle Shoulder Rolls",
          cue: "Step 2 of 5: Roll both shoulders slowly up, back, and down in smooth circles to release morning tightness."
        },
        {
          clip: "squat",
          seconds: 40,
          label: "Slow Hip Circles & Rotations",
          cue: "Step 3 of 5: Place your hands lightly on your hips and draw slow, gentle circles with your pelvis — three times clockwise, then three times counterclockwise."
        },
        {
          clip: "arms",
          seconds: 35,
          label: "Overhead Arm Reaches",
          cue: "Step 4 of 5: Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides."
        },
        {
          clip: "arms",
          seconds: 35,
          label: "Easy Standing Side Bends",
          cue: "Step 5 of 5: Reach one arm gently up and lean slightly to the opposite side to lengthen your waist, switching sides slowly with each breath."
        }
      ]
    },
    {
      id: "hips_back",
      title: "HIP MOBILITY & LOWER BACK EASE",
      meta: "4 MIN • 4 SOOTHING MOVES",
      desc: "Slow hip rotations, gentle hip sways, shallow mini squats, and standing recovery breaths.",
      steps: [
        {
          clip: "squat",
          seconds: 45,
          label: "Slow Hip Rotations",
          cue: "Step 1 of 4: Stand with feet slightly wider than hip-width and make slow, unhurried hip circles to lubricate your hip joints and lower back."
        },
        {
          clip: "breathe",
          seconds: 35,
          label: "Gentle Side-to-Side Hip Sway",
          cue: "Step 2 of 4: Shift your weight softly from left foot to right foot in a calm, easy sway while letting your lower back relax."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Shallow Supported Mini Squats",
          cue: "Step 3 of 4: Bend your knees just a couple of inches into a shallow mini squat, keeping your chest tall and heels grounded."
        },
        {
          clip: "breathe",
          seconds: 35,
          label: "Standing Spinal Decompression Breaths",
          cue: "Step 4 of 4: Stand tall, soften your knees, and take four slow, deep breaths letting your tailbone drop heavily toward the floor."
        }
      ]
    },
    {
      id: "energy",
      title: "3-MINUTE ENERGY LIFT",
      meta: "3 MIN • 4 CIRCULATING MOVES",
      desc: "Overhead arm sweeps, brisk hip circles, gentle mini squats, and deep energizing breaths.",
      steps: [
        {
          clip: "arms",
          seconds: 35,
          label: "Overhead Arm Sweeps",
          cue: "Step 1 of 4: Reach both arms wide and overhead in a smooth, uplifting rhythm to open your chest and wake up your upper body."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Energizing Hip Circles",
          cue: "Step 2 of 4: Circle your hips smoothly in both directions to wake up circulation through your core and lower body."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Gentle Mini Squats",
          cue: "Step 3 of 4: Move into gentle mini squats. Press evenly through your heels and stand tall with each breath."
        },
        {
          clip: "breathe",
          seconds: 30,
          label: "Deep Energizing Breaths",
          cue: "Step 4 of 4: Stand tall with feet hip-width apart and take four deep, energizing breaths to finish strong."
        }
      ]
    },
    {
      id: "calm",
      title: "CALM & RESET BREATHWORK",
      meta: "3 MIN • 3 SOOTHING STEPS",
      desc: "Paced 4-6 breathing, breath-synced arm raises, and quiet stillness breaths to lower tension.",
      steps: [
        {
          clip: "breathe",
          seconds: 40,
          label: "Paced 4-6 Breathing",
          cue: "Step 1 of 3: Let your shoulders drop away from your ears. Breathe in slowly for four seconds, and exhale softly for six."
        },
        {
          clip: "arms",
          seconds: 35,
          label: "Breath-Synced Arm Raises",
          cue: "Step 2 of 3: Match your breath to slow overhead arm raises. Inhale as your arms lift up, and exhale as they float down."
        },
        {
          clip: "breathe",
          seconds: 35,
          label: "Quiet Stillness Breaths",
          cue: "Step 3 of 3: Settle back into stillness for five quiet, unhurried breaths, letting your jaw and hands soften completely."
        }
      ]
    },
    {
      id: "legs",
      title: "LOWER BODY & KNEE EASE",
      meta: "3 MIN • 4 STEADY MOVES",
      desc: "Hip circles, supported shallow mini squats, and standing recovery breaths for steady legs.",
      steps: [
        {
          clip: "squat",
          seconds: 35,
          label: "Warm-Up Hip Circles",
          cue: "Step 1 of 4: Begin with easy hip circles to warm up your hips, glutes, and knees before bending."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Supported Mini Squats",
          cue: "Step 2 of 4: Move into slow, shallow mini squats. Keep your weight balanced in your heels and stay within a comfortable range."
        },
        {
          clip: "breathe",
          seconds: 30,
          label: "Standing Recovery Breaths",
          cue: "Step 3 of 4: Pause standing tall and take three slow, steady recovery breaths."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Steady Mini Squats",
          cue: "Step 4 of 4: One more gentle set of mini squats at your own pace, keeping your chest lifted and breath smooth."
        }
      ]
    }
  ];

  const state = {
    routines: [...DEFAULT_ROUTINES],
    activeClip: "idle",
    framing: "jacket",
    tvMode: false,
    routine: null,
    stepIndex: 0,
    secondsLeft: 0,
    timerId: null,
    videos: {},
    history: [],
    lastReply: "",
    lastRoutineId: "morning"
  };

  function getApiKey() {
    try {
      const urlKey = new URLSearchParams(window.location.search).get("key");
      if (urlKey && urlKey.trim()) {
        localStorage.setItem("gemini_api_key", urlKey.trim());
        return urlKey.trim();
      }
      return (
        localStorage.getItem("gemini_api_key") ||
        localStorage.getItem("GEMINI_API_KEY") ||
        localStorage.getItem("wellness_gemini_key") ||
        ""
      ).trim();
    } catch (_) {
      return "";
    }
  }

  function findCoachModal() {
    const els = Array.from(document.querySelectorAll("div, section, dialog, aside"));
    let best = null;
    let bestScore = -1;
    for (const el of els) {
      const txt = el.textContent || "";
      if (
        txt.includes("Leanne's Wellness Coach") &&
        txt.includes("Jacket") &&
        txt.includes("Close-Up") &&
        txt.includes("Full Body")
      ) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 280 && rect.height > 320 && rect.width <= window.innerWidth * 0.99) {
          const hasBottom = txt.includes("GUIDED MOVEMENT ROUTINES") || txt.includes("Voice & AI Key Setup");
          const score = (hasBottom ? 10000000 : 0) - rect.width * rect.height;
          if (score > bestScore) {
            bestScore = score;
            best = el;
          }
        }
      }
    }
    return best;
  }

  function findStage(modal) {
    const buttons = Array.from(modal.querySelectorAll("button")).filter((b) => {
      const t = (b.textContent || "").trim();
      return t === "Jacket" || t === "Close-Up" || t === "Full Body";
    });
    if (!buttons.length) return null;

    let node = buttons[0].parentElement;
    while (node && node !== modal) {
      const txt = node.textContent || "";
      const rect = node.getBoundingClientRect();
      if (
        txt.includes("Jacket") &&
        txt.includes("Close-Up") &&
        txt.includes("Full Body") &&
        rect.height >= 160 &&
        rect.height <= 680 &&
        !txt.includes("GUIDED MOVEMENT ROUTINES")
      ) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function hideLegacyOverlays(stage) {
    Array.from(stage.querySelectorAll("button, span, div, img, video")).forEach((el) => {
      if (el.dataset.v21Keep === "1" || el.closest("[data-v21-keep='1']")) return;
      const t = (el.textContent || "").trim();
      if (
        el.tagName === "IMG" ||
        el.tagName === "VIDEO" ||
        t === "Tap to Hear Greeting" ||
        /^\d+s$/.test(t) ||
        t.includes("Tap to hear") ||
        t.includes("KlingAI") ||
        t.startsWith("LIVE")
      ) {
        el.style.display = "none";
      }
    });
  }

  function applyFraming(framing) {
    state.framing = framing;
    const stage = document.getElementById("v21-coach-stage");
    if (stage) {
      if (state.tvMode) {
        stage.style.height = "56vh";
      } else if (framing === "full") {
        stage.style.height = "430px";
      } else if (framing === "closeup") {
        stage.style.height = "260px";
      } else {
        stage.style.height = "285px";
      }
    }

    Object.entries(state.videos).forEach(([key, v]) => {
      if (framing === "closeup") {
        // Tight portrait head & shoulders crop
        v.style.objectFit = "cover";
        v.style.objectPosition = "50% 10%";
        v.style.transformOrigin = "50% 12%";
        v.style.transform = "scale(1.55)";
      } else if (framing === "full") {
        // Uncropped full-body letterboxed view
        v.style.objectFit = "contain";
        v.style.objectPosition = "50% 50%";
        v.style.transformOrigin = "50% 50%";
        v.style.transform = "scale(1)";
        v.style.background = "#182026";
      } else {
        // Jacket (waist-up medium shot)
        v.style.objectFit = "cover";
        v.style.objectPosition = "50% 24%";
        v.style.transformOrigin = "50% 25%";
        v.style.transform = key === "talk" ? "scale(1.04)" : "scale(1.18)";
      }
    });

    document.querySelectorAll("[data-v21-frame]").forEach((btn) => {
      const active = btn.dataset.v21Frame === framing;
      btn.style.background = active ? "#f97316" : "rgba(255,255,255,0.94)";
      btn.style.color = active ? "#ffffff" : "#1f2937";
    });
  }

  function switchClip(name, restart) {
    const targetName = CLIPS[name] ? name : "idle";
    state.activeClip = targetName;

    Object.entries(state.videos).forEach(([key, vid]) => {
      if (key === targetName) {
        vid.style.opacity = "1";
        vid.style.zIndex = "3";
        if (restart) {
          try {
            vid.currentTime = 0;
          } catch (_) {}
        }
        vid.play().catch(() => {});
      } else {
        vid.style.opacity = "0";
        vid.style.zIndex = "2";
        try {
          vid.pause();
        } catch (_) {}
      }
    });
  }

  function buildVideoStage(stage) {
    if (document.getElementById("v21-video-layer")) return;

    stage.id = "v21-coach-stage";
    stage.style.position = "relative";
    stage.style.overflow = "hidden";
    stage.style.borderRadius = "14px";
    stage.style.background = "#182026";
    stage.style.transition = "height 0.25s ease";

    Array.from(stage.querySelectorAll("button")).forEach((btn) => {
      const label = (btn.textContent || "").trim();
      if (label === "Jacket" || label === "Close-Up" || label === "Full Body") {
        btn.dataset.v21Keep = "1";
        if (btn.parentElement) {
          btn.parentElement.style.zIndex = "8";
          btn.parentElement.dataset.v21Keep = "1";
        }
        if (label === "Jacket") {
          btn.dataset.v21Frame = "jacket";
          btn.onclick = (e) => {
            e.stopPropagation();
            applyFraming("jacket");
          };
        } else if (label === "Close-Up") {
          btn.dataset.v21Frame = "closeup";
          btn.onclick = (e) => {
            e.stopPropagation();
            applyFraming("closeup");
          };
        } else if (label === "Full Body") {
          btn.dataset.v21Frame = "full";
          btn.onclick = (e) => {
            e.stopPropagation();
            applyFraming("full");
          };
        }
      }
    });

    hideLegacyOverlays(stage);

    const layer = document.createElement("div");
    layer.id = "v21-video-layer";
    layer.dataset.v21Keep = "1";
    layer.style.cssText =
      "position:absolute;inset:0;z-index:2;pointer-events:none;background:#182026;";

    Object.entries(CLIPS).forEach(([key, src]) => {
      const v = document.createElement("video");
      v.src = src;
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.preload = "auto";
      v.setAttribute("muted", "");
      v.setAttribute("playsinline", "");
      v.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 24%;opacity:0;transition:opacity 0.2s ease, transform 0.25s ease;";
      layer.appendChild(v);
      state.videos[key] = v;
    });

    stage.appendChild(layer);

    const livePill = document.createElement("div");
    livePill.id = "v21-live-pill";
    livePill.dataset.v21Keep = "1";
    livePill.style.cssText =
      "position:absolute;top:12px;left:12px;z-index:8;background:rgba(15,23,42,0.84);color:#4ade80;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;";
    livePill.textContent = "● LIVE • Coach Ready";
    stage.appendChild(livePill);

    const badge = document.createElement("div");
    badge.id = "v21-step-badge";
    badge.dataset.v21Keep = "1";
    badge.style.cssText =
      "position:absolute;top:12px;right:12px;z-index:8;background:rgba(15,23,42,0.88);color:#fff;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;display:none;box-shadow:0 2px 8px rgba(0,0,0,0.25);";
    stage.appendChild(badge);

    applyFraming("jacket");
    switchClip("idle", true);
  }

  function updateBadge() {
    const badge = document.getElementById("v21-step-badge");
    if (!badge) return;
    if (!state.routine) {
      badge.style.display = "none";
      return;
    }
    const step = state.routine.steps[state.stepIndex];
    const mins = Math.floor(state.secondsLeft / 60);
    const secs = String(state.secondsLeft % 60).padStart(2, "0");
    badge.textContent = `Step ${state.stepIndex + 1}/${state.routine.steps.length} • ${step.label} • ${mins}:${secs}`;
    badge.style.display = "block";
  }

  function stopRoutine(silent) {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.routine = null;
    updateBadge();
    if (window.CoachVoice) window.CoachVoice.stop();
    switchClip("idle", false);
    if (!silent) {
      showReply("Routine paused. Tap Start anytime when you're ready for another gentle move.");
    }
  }

  function runRoutineStep() {
    if (!state.routine) return;
    const step = state.routine.steps[state.stepIndex];
    if (!step) {
      const finishedTitle = state.routine.title;
      stopRoutine(true);
      if (window.CoachVoice) window.CoachVoice.playChime("done");
      const doneMsg = `Wonderful job finishing ${finishedTitle}! Take a sip of water and enjoy how good you feel.`;
      showReply(doneMsg);
      speakClip(doneMsg, "talk", "idle");
      return;
    }

    state.secondsLeft = step.seconds;
    updateBadge();
    showReply(step.cue);

    speakClip(step.cue, step.clip, step.clip);

    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(() => {
      if (!state.routine) return;
      state.secondsLeft -= 1;
      updateBadge();
      if (state.secondsLeft <= 0) {
        clearInterval(state.timerId);
        state.timerId = null;
        if (window.CoachVoice) window.CoachVoice.playChime("step");
        state.stepIndex += 1;
        runRoutineStep();
      }
    }, 1000);
  }

  function startRoutine(routineId) {
    const found = state.routines.find((r) => r.id === routineId) || state.routines[0];
    state.lastRoutineId = found.id;
    state.routine = found;
    state.stepIndex = 0;
    runRoutineStep();
  }

  function addAndStartCustomRoutine(customObj) {
    const cleanSteps = (customObj.steps || [])
      .filter((s) => s && s.cue && s.label)
      .slice(0, 6)
      .map((s, idx, arr) => ({
        clip: ["arms", "squat", "breathe", "idle"].includes(s.clip) ? s.clip : "breathe",
        seconds: Math.min(60, Math.max(20, Number(s.seconds) || 35)),
        label: String(s.label).trim(),
        cue: /^Step\s+\d+/i.test(String(s.cue).trim())
          ? String(s.cue).trim()
          : `Step ${idx + 1} of ${arr.length}: ${String(s.cue).trim()}`
      }));

    if (!cleanSteps.length) return false;

    const totalSec = cleanSteps.reduce((acc, s) => acc + s.seconds, 0);
    const totalMin = Math.max(1, Math.round(totalSec / 60));
    const newRoutine = {
      id: "custom_" + Date.now(),
      title: String(customObj.title || "CUSTOM WELLNESS ROUTINE").toUpperCase(),
      meta: `${totalMin} MIN • ${cleanSteps.length} CUSTOM MOVES`,
      desc: String(customObj.desc || "Personalized movement sequence built just for you."),
      steps: cleanSteps,
      isCustom: true
    };

    state.routines = [newRoutine, ...state.routines.filter((r) => !r.isCustom)];
    const modal = findCoachModal();
    if (modal) {
      const oldList = document.getElementById("v21-routines-list");
      if (oldList) oldList.remove();
      renderRoutineCards(modal);
    }
    startRoutine(newRoutine.id);
    return true;
  }

  function buildOfflineCustomRoutine(queryText) {
    const q = queryText.toLowerCase();
    const steps = [];

    if (/hip|back|pelvis|waist|stiff/.test(q)) {
      steps.push({
        clip: "squat",
        seconds: 40,
        label: "Slow Hip Circles",
        cue: "Place your hands on your hips and draw slow, soothing circles with your pelvis — three times each direction."
      });
      steps.push({
        clip: "arms",
        seconds: 35,
        label: "Easy Standing Side Bends",
        cue: "Reach one arm overhead and lean gently to the side to open your waist and lower back, alternating smoothly."
      });
    }
    if (/shoulder|neck|upper|arm|chest|posture/.test(q)) {
      steps.push({
        clip: "arms",
        seconds: 35,
        label: "Slow Shoulder Rolls",
        cue: "Roll both shoulders slowly up toward your ears, back, and down to melt away upper-body tension."
      });
      steps.push({
        clip: "arms",
        seconds: 35,
        label: "Overhead Breath Reaches",
        cue: "Sweep both arms overhead as you inhale deeply, and float them down slowly as you exhale."
      });
    }
    if (/leg|knee|quad|balance|squat|lower/.test(q)) {
      steps.push({
        clip: "squat",
        seconds: 35,
        label: "Shallow Supported Mini Squats",
        cue: "Bend your knees just a couple of inches into a comfortable mini squat, keeping your weight balanced in your heels."
      });
    }
    if (!steps.length || /breathe|calm|stress|relax|sleep|morning|energy|quick/.test(q)) {
      steps.unshift({
        clip: "breathe",
        seconds: 35,
        label: "Centering Belly Breaths",
        cue: "Begin with slow, steady breaths — four counts in through your nose, and six counts softly out."
      });
      if (steps.length < 3) {
        steps.push({
          clip: "squat",
          seconds: 35,
          label: "Gentle Hip Rotations",
          cue: "Loosen your hips with slow, unhurried hip rotations in both directions."
        });
        steps.push({
          clip: "arms",
          seconds: 35,
          label: "Overhead Arm Reaches",
          cue: "Finish with two slow overhead arm reaches paired with deep, refreshing breaths."
        });
      }
    }

    return {
      title: "CUSTOM REQUESTED ROUTINE",
      desc: "Tailored movement sequence built from your request.",
      steps: steps.slice(0, 4)
    };
  }

  function isWorkoutRequest(text) {
    const q = text.toLowerCase();
    return /(build|create|make|give|start|want|need|custom).*(routine|workout|stretch|exercise|session|flow|moves)/i.test(q) ||
      /(\d+\s*-?\s*min(ute)?\s+(routine|workout|stretch))/i.test(q);
  }

  function speakClip(text, activeClip, afterClip) {
    switchClip(activeClip || "talk", true);

    if (!window.CoachVoice) {
      if (afterClip && afterClip !== activeClip) {
        switchClip(afterClip, true);
      }
      return;
    }

    window.CoachVoice.speak(text, {
      onStart: () => {
        if (activeClip === "talk") {
          switchClip("talk", false);
        }
        refreshStatusLine();
      },
      onEnd: () => {
        if (afterClip && afterClip !== activeClip) {
          switchClip(afterClip, true);
        }
        refreshStatusLine();
      },
      onStatus: () => {
        refreshStatusLine();
      }
    });
  }

  function buildOfflineReply(input) {
    const q = input.toLowerCase().trim();

    if (/\b(stop|pause|quiet|cancel|end)\b/.test(q)) {
      stopRoutine(true);
      return "All paused. Take a slow breath, and let me know whenever you'd like to start again.";
    }

    if (/\b(again|repeat|same|one more|redo)\b/.test(q)) {
      if (state.lastReply && !/routine|workout/i.test(q)) {
        return `Of course — here is that again: ${state.lastReply}`;
      }
      setTimeout(() => startRoutine(state.lastRoutineId), 400);
      return "Let's do that routine together one more time, nice and easy.";
    }

    if (/\b(next|skip)\b/.test(q) && state.routine) {
      state.stepIndex += 1;
      setTimeout(() => runRoutineStep(), 300);
      return "Moving right along to the next step.";
    }

    if (/\b(hip|hips|lower back|waist)\b/.test(q) && !isWorkoutRequest(q)) {
      return "Slow hip circles and gentle side bends are wonderful for freeing up tight hips and lower back stiffness. Tap Start on Hip Mobility & Lower Back Ease below, or ask me to build a custom hip routine!";
    }

    if (/\b(energy|tired|sleepy|sluggish|wake up|boost)\b/.test(q)) {
      return "When energy dips, three slow overhead arm reaches and a few hip circles followed by a glass of water lift circulation right away. Tap Start on 3-Minute Energy Lift anytime.";
    }

    if (/\b(stress|anxious|calm|overwhelmed|breathe|breathing|relax|tension)\b/.test(q)) {
      return "Let's lower tension right now: inhale gently through your nose for four counts, pause for one, and exhale slowly for six. Tap Start on Calm & Reset Breathwork if you'd like me to pace it with you.";
    }

    if (/\b(knee|leg|legs|sit|sitting|squat)\b/.test(q)) {
      return "For lower-body stiffness, warm up with slow hip circles followed by shallow mini squats — dipping just a couple of inches with heels grounded. Tap Lower Body & Knee Ease whenever you're ready.";
    }

    if (/\b(water|hydrate|hydration|drink|thirsty)\b/.test(q)) {
      return "Even mild dehydration can make your muscles feel tight or sluggish. A few slow sips of cool water right now is one of the easiest wins for your body.";
    }

    if (/\b(hello|hi|hey|how are you)\b/.test(q)) {
      return "Hi Leanne! I'm right here with you. Tap Start on any routine below, or ask me to build a custom workout just for how you're feeling today.";
    }

    return "I'm right here with you. You can tap Start on any routine below — including Gentle Morning Wake-Up or Hip Mobility — or tell me what kind of custom workout you'd like me to build!";
  }

  async function callGemini(promptText) {
    const apiKey = getApiKey();
    if (!apiKey || !navigator.onLine) return null;

    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: promptText }] }]
            })
          }
        );
        if (res.ok) {
          const data = await res.json();
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) return { reply, model };
        }
        if (res.status === 404) continue;
      } catch (_) {}
    }
    return null;
  }

  async function generateReply(userText) {
    if (isWorkoutRequest(userText)) {
      const jsonPrompt =
        'Create a gentle, safe guided movement routine for Leanne based on this request: "' +
        userText +
        '". Return ONLY valid JSON with no markdown fences in this exact schema: ' +
        '{"title":"SHORT ROUTINE TITLE","desc":"One-sentence summary","steps":[{"clip":"breathe|arms|squat|idle","seconds":35,"label":"Short Move Name","cue":"Warm spoken 1-2 sentence coaching instruction."}]}. ' +
        'Use 3 to 5 steps. Choose clip="arms" for arm reaches, shoulder rolls, or side bends; clip="squat" for hip circles, hip rotations, or mini squats; clip="breathe" for breathing or calm recovery.';

      const aiRes = await callGemini(jsonPrompt);
      if (aiRes && aiRes.reply) {
        try {
          const cleanedJson = aiRes.reply.replace(/```json|```/gi, "").trim();
          const parsed = JSON.parse(cleanedJson);
          if (addAndStartCustomRoutine(parsed)) {
            return {
              text: `I built your custom ${parsed.title} routine and added it to the top of your list — let's begin!`,
              source: `Gemini AI (${aiRes.model})`,
              alreadyStarted: true
            };
          }
        } catch (_) {}
      }

      const offlinePlan = buildOfflineCustomRoutine(userText);
      addAndStartCustomRoutine(offlinePlan);
      return {
        text: "I put together a custom movement routine tailored to your request and started Step 1 for you!",
        source: "Offline Coach",
        alreadyStarted: true
      };
    }

    const chatPrompt =
      "You are Leanne's warm, encouraging personal wellness coach. Keep answers concise (2-3 natural spoken sentences), practical, and supportive. User says: " +
      userText;

    const aiChat = await callGemini(chatPrompt);
    if (aiChat && aiChat.reply) {
      return { text: aiChat.reply, source: `Gemini AI (${aiChat.model})` };
    }

    return { text: buildOfflineReply(userText), source: "Offline Coach" };
  }

  function refreshStatusLine() {
    const statusEl = document.getElementById("v21-reply-status");
    if (!statusEl) return;
    const voiceLabel = window.CoachVoice
      ? window.CoachVoice.getActiveVoiceLabel()
      : "Default";
    const src = statusEl.dataset.source || "Offline Coach";
    statusEl.textContent = `${src} • Voice: ${voiceLabel}`;
  }

  function showReply(text, source) {
    state.lastReply = text;
    const box = document.getElementById("v21-reply-box");
    const body = document.getElementById("v21-reply-text");
    const statusEl = document.getElementById("v21-reply-status");
    if (!box || !body) return;

    body.textContent = text;
    if (statusEl) {
      if (source) statusEl.dataset.source = source;
      refreshStatusLine();
    }
    box.style.display = "block";
  }

  async function handleUserMessage(raw) {
    const msg = (raw || "").trim();
    if (!msg) return;

    state.history.push({ role: "user", text: msg });
    showReply("Thinking...", getApiKey() && navigator.onLine ? "Gemini AI" : "Offline Coach");

    const res = await generateReply(msg);
    state.history.push({ role: "coach", text: res.text });

    if (!res.alreadyStarted) {
      showReply(res.text, res.source);
      const idleOrRoutineClip = state.routine ? state.routine.steps[state.stepIndex]?.clip : "idle";
      speakClip(res.text, "talk", idleOrRoutineClip);
    } else {
      const statusEl = document.getElementById("v21-reply-status");
      if (statusEl && res.source) {
        statusEl.dataset.source = res.source;
        refreshStatusLine();
      }
    }
  }

  function populateVoiceDropdown(modal) {
    const selects = Array.from(modal.querySelectorAll("select"));
    if (!selects.length || !window.CoachVoice) return;

    const voices = window.CoachVoice.listVoices();
    const selected = window.CoachVoice.getSelectedVoiceId();

    selects.forEach((sel) => {
      if (sel.dataset.v21Populated === "1") return;
      sel.dataset.v21Populated = "1";
      sel.innerHTML = "";
      voices.forEach((v) => {
        const opt = document.createElement("option");
        opt.value = v.id;
        opt.textContent = v.label;
        if (v.id === selected) opt.selected = true;
        sel.appendChild(opt);
      });

      sel.onchange = () => {
        window.CoachVoice.setPreferredVoice(sel.value);
        refreshStatusLine();
        if (sel.value.startsWith("af_")) {
          window.CoachVoice.ensureKokoroReady(() => refreshStatusLine());
        }
      };
    });
  }

  function renderRoutineCards(modal) {
    const headings = Array.from(modal.querySelectorAll("*")).filter(
      (el) => (el.textContent || "").trim() === "GUIDED MOVEMENT ROUTINES"
    );
    if (!headings.length) return;
    const headerEl = headings[0];
    const listContainer = headerEl.parentElement;
    if (!listContainer || document.getElementById("v21-routines-list")) return;

    Array.from(listContainer.children).forEach((child) => {
      if (child !== headerEl && child.id !== "v21-qa-wrapper") {
        child.style.display = "none";
      }
    });

    const wrap = document.createElement("div");
    wrap.id = "v21-routines-list";
    wrap.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:8px;";

    state.routines.forEach((r) => {
      const card = document.createElement("div");
      card.style.cssText = r.isCustom
        ? "display:flex;align-items:center;justify-content:space-between;gap:12px;background:#ecfdf5;border:1.5px solid #6ee7b7;border-radius:12px;padding:12px 14px;"
        : "display:flex;align-items:center;justify-content:space-between;gap:12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 14px;";

      const info = document.createElement("div");
      info.innerHTML = `
        <div style="font-weight:800;font-size:13px;color:#1e293b;">${r.isCustom ? "✨ " : ""}${r.title}</div>
        <div style="font-weight:700;font-size:11px;color:${r.isCustom ? "#059669" : "#ea580c"};margin:2px 0;">${r.meta}</div>
        <div style="font-size:12px;color:#475569;line-height:1.35;">${r.desc}</div>
      `;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Start";
      btn.style.cssText = `background:${r.isCustom ? "#10b981" : "#f97316"};color:#fff;border:none;border-radius:999px;padding:8px 16px;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;`;
      btn.onclick = () => startRoutine(r.id);

      card.appendChild(info);
      card.appendChild(btn);
      wrap.appendChild(card);
    });

    listContainer.appendChild(wrap);
  }

  function ensureQaAndReplyUi(modal, stage) {
    if (document.getElementById("v21-qa-wrapper")) return;

    const qaWrap = document.createElement("div");
    qaWrap.id = "v21-qa-wrapper";
    qaWrap.style.cssText =
      "margin:12px 0 12px 0;position:relative;z-index:9;display:block;width:100%;box-sizing:border-box;";

    const bar = document.createElement("div");
    bar.style.cssText =
      "display:flex;align-items:center;gap:8px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;padding:6px 8px;box-shadow:0 2px 6px rgba(15,23,42,0.06);";

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Ask a question or say 'Build a 4-minute hip & back routine'...";
    input.style.cssText =
      "flex:1;border:none;outline:none;font-size:13px;color:#1e293b;background:transparent;padding:6px 4px;min-width:0;";

    const micBtn = document.createElement("button");
    micBtn.type = "button";
    micBtn.title = "Speak your question or workout request";
    micBtn.textContent = "🎤";
    micBtn.style.cssText =
      "background:#f1f5f9;color:#334155;border:none;border-radius:8px;padding:7px 10px;font-size:14px;cursor:pointer;flex-shrink:0;";

    const sendBtn = document.createElement("button");
    sendBtn.type = "button";
    sendBtn.textContent = "Send";
    sendBtn.style.cssText =
      "background:#f97316;color:#fff;border:none;border-radius:8px;padding:7px 14px;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;";

    bar.appendChild(input);
    bar.appendChild(micBtn);
    bar.appendChild(sendBtn);
    qaWrap.appendChild(bar);

    const replyBox = document.createElement("div");
    replyBox.id = "v21-reply-box";
    replyBox.style.cssText =
      "display:block;margin-top:8px;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;color:#1e293b;line-height:1.45;";
    replyBox.innerHTML = `
      <div id="v21-reply-text">Hi Leanne! Ask me a wellness question, request a custom workout, or tap Start on any routine below.</div>
      <div id="v21-reply-status" style="margin-top:5px;font-size:11px;color:#64748b;">Offline Coach • Studio Voice Ready</div>
    `;
    qaWrap.appendChild(replyBox);

    const routinesHeader = Array.from(modal.querySelectorAll("*")).find(
      (el) => (el.textContent || "").trim() === "GUIDED MOVEMENT ROUTINES"
    );
    if (routinesHeader && routinesHeader.parentElement) {
      routinesHeader.parentElement.insertBefore(qaWrap, routinesHeader);
    } else if (stage && stage.parentElement) {
      stage.parentElement.insertBefore(qaWrap, stage.nextSibling);
    }

    const submit = () => {
      const val = input.value;
      input.value = "";
      handleUserMessage(val);
    };

    sendBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      submit();
    };

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        submit();
      }
    });

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      micBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rec = new SpeechRec();
        rec.lang = "en-US";
        rec.interimResults = false;
        micBtn.style.background = "#ef4444";
        micBtn.style.color = "#fff";
        rec.onresult = (ev) => {
          const spoken = ev.results?.[0]?.[0]?.transcript || "";
          if (spoken) handleUserMessage(spoken);
        };
        rec.onend = () => {
          micBtn.style.background = "#f1f5f9";
          micBtn.style.color = "#334155";
        };
        rec.start();
      };
    } else {
      micBtn.style.display = "none";
    }

    if (window.CoachVoice && window.CoachVoice.onStatusChange) {
      window.CoachVoice.onStatusChange(() => refreshStatusLine());
    }
    setTimeout(refreshStatusLine, 500);
  }

  function wireLayout(modal) {
    Array.from(modal.querySelectorAll("*")).forEach((el) => {
      const t = (el.textContent || "").trim();
      if (t.startsWith("Voice & AI Key Setup")) {
        el.style.position = "relative";
        el.style.zIndex = "1";
      }
    });

    Array.from(modal.querySelectorAll("button")).forEach((btn) => {
      const t = (btn.textContent || "").trim();
      if (t === "TV View" || t === "Exit TV") {
        btn.onclick = (e) => {
          e.stopPropagation();
          state.tvMode = !state.tvMode;
          btn.textContent = state.tvMode ? "Exit TV" : "TV View";
          modal.style.maxWidth = state.tvMode ? "96vw" : "";
          modal.style.width = state.tvMode ? "96vw" : "";
          applyFraming(state.framing);
        };
      }
    });
  }

  function initCoach() {
    const modal = findCoachModal();
    if (!modal) return;
    const stage = findStage(modal);
    if (!stage) return;

    buildVideoStage(stage);
    ensureQaAndReplyUi(modal, stage);
    renderRoutineCards(modal);
    wireLayout(modal);
    populateVoiceDropdown(modal);
  }

  const observer = new MutationObserver(() => initCoach());
  observer.observe(document.body, { childList: true, subtree: true });
  setInterval(initCoach, 1000);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCoach);
  } else {
    initCoach();
  }
})();
