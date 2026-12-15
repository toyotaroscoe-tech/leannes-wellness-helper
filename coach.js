/* coach.js - Wellness Coach Engine (v18: Visible Q&A Always Injected + Kokoro-First Voice + Exact Sync) */
(function () {
  "use strict";

  const CLIPS = {
    idle: "./coach-idle.mp4",
    talk: "./coach-talk.mp4",
    arms: "./coach-arms.mp4",
    squat: "./coach-squat.mp4",
    breathe: "./coach-breathe.mp4"
  };

  const ROUTINES = [
    {
      id: "morning",
      title: "GENTLE MORNING WAKE-UP",
      meta: "3 MIN • 3 EASY MOVES",
      desc: "Slow belly breaths, overhead arm reaches, and shallow mini squats to wake up your body.",
      steps: [
        {
          clip: "breathe",
          seconds: 35,
          label: "Slow Belly Breathing",
          cue: "Step 1 of 3: Begin with slow, steady breathing. Inhale gently through your nose for four counts, and exhale smoothly for six."
        },
        {
          clip: "arms",
          seconds: 35,
          label: "Overhead Arm Reaches",
          cue: "Step 2 of 3: Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Shallow Mini Squats",
          cue: "Step 3 of 3: Finish with shallow, comfortable mini squats. Keep your chest tall and only dip as far as feels easy."
        }
      ]
    },
    {
      id: "energy",
      title: "3-MINUTE ENERGY LIFT",
      meta: "3 MIN • 3 CIRCULATING MOVES",
      desc: "Overhead arm sweeps, gentle mini squats, and deep energizing breaths.",
      steps: [
        {
          clip: "arms",
          seconds: 35,
          label: "Overhead Arm Sweeps",
          cue: "Step 1 of 3: Reach both arms wide and overhead in a smooth, unhurried rhythm to open your chest and wake up your upper body."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Gentle Mini Squats",
          cue: "Step 2 of 3: Move into gentle mini squats. Press evenly through your heels and stand tall with each breath."
        },
        {
          clip: "breathe",
          seconds: 35,
          label: "Deep Energizing Breaths",
          cue: "Step 3 of 3: Stand tall with feet hip-width apart and take four deep, energizing breaths to finish strong."
        }
      ]
    },
    {
      id: "calm",
      title: "CALM & RESET BREATHWORK",
      meta: "3 MIN • 3 SOOTHING STEPS",
      desc: "Paced breathing and slow breath-synced arm raises to lower tension right away.",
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
      meta: "3 MIN • 3 STEADY MOVES",
      desc: "Supported shallow mini squats paired with standing recovery breaths.",
      steps: [
        {
          clip: "squat",
          seconds: 35,
          label: "Supported Mini Squats",
          cue: "Step 1 of 3: Start with slow, shallow mini squats. Keep your weight balanced in your heels and move within a comfortable range."
        },
        {
          clip: "breathe",
          seconds: 30,
          label: "Standing Recovery Breaths",
          cue: "Step 2 of 3: Pause standing tall and take three slow, steady recovery breaths."
        },
        {
          clip: "squat",
          seconds: 35,
          label: "Steady Mini Squats",
          cue: "Step 3 of 3: One more gentle set of mini squats at your own pace, keeping your chest lifted and breath smooth."
        }
      ]
    }
  ];

  const state = {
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
      if (el.dataset.v18Keep === "1" || el.closest("[data-v18-keep='1']")) return;
      const t = (el.textContent || "").trim();
      if (
        el.tagName === "IMG" ||
        el.tagName === "VIDEO" ||
        t === "Tap to Hear Greeting" ||
        /^\d+s$/.test(t) ||
        t.includes("Tap to hear") ||
        t.includes("KlingAI")
      ) {
        el.style.display = "none";
      }
    });
  }

  function applyFraming(framing) {
    state.framing = framing;
    const stage = document.getElementById("v18-coach-stage");
    if (stage) {
      if (state.tvMode) {
        stage.style.height = "56vh";
      } else if (framing === "full") {
        stage.style.height = "410px";
      } else {
        stage.style.height = "260px";
      }
    }

    Object.values(state.videos).forEach((v) => {
      if (framing === "closeup") {
        v.style.objectFit = "cover";
        v.style.objectPosition = "50% 14%";
        v.style.transform = "scale(1.38)";
      } else if (framing === "full") {
        v.style.objectFit = "contain";
        v.style.objectPosition = "50% 50%";
        v.style.transform = "scale(1)";
        v.style.background = "#182026";
      } else {
        v.style.objectFit = "cover";
        v.style.objectPosition = "50% 20%";
        v.style.transform = "scale(1)";
      }
    });

    document.querySelectorAll("[data-v18-frame]").forEach((btn) => {
      const active = btn.dataset.v18Frame === framing;
      btn.style.background = active ? "#f97316" : "rgba(255,255,255,0.92)";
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
    if (document.getElementById("v18-video-layer")) return;

    stage.id = "v18-coach-stage";
    stage.style.position = "relative";
    stage.style.overflow = "hidden";
    stage.style.borderRadius = "14px";
    stage.style.background = "#182026";
    stage.style.transition = "height 0.25s ease";

    Array.from(stage.querySelectorAll("div, span")).forEach((el) => {
      const t = (el.textContent || "").trim();
      if (t.includes("LIVE") || t.includes("Coach Ready")) {
        el.dataset.v18Keep = "1";
        el.style.zIndex = "8";
        el.style.maxWidth = "44%";
        el.style.overflow = "hidden";
        el.style.textOverflow = "ellipsis";
        el.style.whiteSpace = "nowrap";
      }
    });

    Array.from(stage.querySelectorAll("button")).forEach((btn) => {
      const label = (btn.textContent || "").trim();
      if (label === "Jacket" || label === "Close-Up" || label === "Full Body") {
        btn.dataset.v18Keep = "1";
        if (btn.parentElement) {
          btn.parentElement.style.zIndex = "8";
          btn.parentElement.dataset.v18Keep = "1";
        }
        if (label === "Jacket") {
          btn.dataset.v18Frame = "jacket";
          btn.onclick = (e) => {
            e.stopPropagation();
            applyFraming("jacket");
          };
        } else if (label === "Close-Up") {
          btn.dataset.v18Frame = "closeup";
          btn.onclick = (e) => {
            e.stopPropagation();
            applyFraming("closeup");
          };
        } else if (label === "Full Body") {
          btn.dataset.v18Frame = "full";
          btn.onclick = (e) => {
            e.stopPropagation();
            applyFraming("full");
          };
        }
      }
    });

    hideLegacyOverlays(stage);

    const layer = document.createElement("div");
    layer.id = "v18-video-layer";
    layer.dataset.v18Keep = "1";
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
        "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 20%;opacity:0;transition:opacity 0.2s ease;";
      layer.appendChild(v);
      state.videos[key] = v;
    });

    stage.appendChild(layer);

    const badge = document.createElement("div");
    badge.id = "v18-step-badge";
    badge.dataset.v18Keep = "1";
    badge.style.cssText =
      "position:absolute;top:12px;right:12px;z-index:8;background:rgba(15,23,42,0.88);color:#fff;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;display:none;box-shadow:0 2px 8px rgba(0,0,0,0.25);";
    stage.appendChild(badge);

    applyFraming("jacket");
    switchClip("idle", true);
  }

  function updateBadge() {
    const badge = document.getElementById("v18-step-badge");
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

    // Show the exact exercise video immediately for this step and speak the instruction once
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
    const found = ROUTINES.find((r) => r.id === routineId) || ROUTINES[0];
    state.lastRoutineId = found.id;
    state.routine = found;
    state.stepIndex = 0;
    runRoutineStep();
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
      if (state.lastReply && !/routine/i.test(q)) {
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

    if (/\b(morning|wake|start)\b/.test(q)) {
      setTimeout(() => startRoutine("morning"), 400);
      return "Starting Gentle Morning Wake-Up — slow belly breaths, overhead arm reaches, and shallow mini squats.";
    }

    if (/\b(energy|tired|sleepy|sluggish|wake up|boost)\b/.test(q)) {
      return "When energy dips, three slow overhead arm reaches followed by a full glass of water can lift circulation in under two minutes. Would you like me to start the 3-Minute Energy Lift?";
    }

    if (/\b(stress|anxious|calm|overwhelmed|breathe|breathing|relax|tension)\b/.test(q)) {
      return "Let's lower tension right now: inhale gently through your nose for four counts, pause for one, and exhale slowly for six. Tap Start on Calm & Reset Breathwork anytime if you'd like me to pace it with you.";
    }

    if (/\b(knee|leg|legs|hip|stiff|sit|sitting|squat)\b/.test(q)) {
      return "For lower-body stiffness, slow shallow mini squats — only dipping a couple of inches while keeping your heels grounded — warm up the knees safely. Tap Lower Body & Knee Ease whenever you're ready.";
    }

    if (/\b(water|hydrate|hydration|drink|thirsty)\b/.test(q)) {
      return "Even mild dehydration can make you feel tired or stiff. A few slow sips of cool water right now is one of the easiest wins for your whole body.";
    }

    if (/\b(hello|hi|hey|how are you)\b/.test(q)) {
      return "Hi Leanne! I'm right here with you. You can tap Start on any routine below, or ask me about energy, breathing, hydration, or gentle movement.";
    }

    return "I'm right here with you. Focus on one small, supportive step right now — a slow four-second breath in, a six-second breath out, or tapping Start on any 3-minute routine below.";
  }

  async function generateReply(userText) {
    const apiKey = getApiKey();
    if (apiKey && navigator.onLine) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [
                    {
                      text:
                        "You are Leanne's warm, encouraging personal wellness coach. Keep answers concise (2-3 natural spoken sentences), practical, and supportive. User says: " +
                        userText
                    }
                  ]
                }
              ]
            })
          }
        );
        if (res.ok) {
          const data = await res.json();
          const reply =
            data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) {
            return { text: reply, source: "Gemini AI" };
          }
        }
      } catch (_) {}
    }

    return { text: buildOfflineReply(userText), source: "Offline Coach" };
  }

  function refreshStatusLine() {
    const statusEl = document.getElementById("v18-reply-status");
    if (!statusEl) return;
    const voiceLabel = window.CoachVoice
      ? window.CoachVoice.getActiveVoiceLabel()
      : "Default";
    const src = statusEl.dataset.source || "Offline Coach";
    statusEl.textContent = `${src} • Voice: ${voiceLabel}`;
  }

  function showReply(text, source) {
    state.lastReply = text;
    const box = document.getElementById("v18-reply-box");
    const body = document.getElementById("v18-reply-text");
    const statusEl = document.getElementById("v18-reply-status");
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

    const { text, source } = await generateReply(msg);
    state.history.push({ role: "coach", text });
    showReply(text, source);

    const idleOrRoutineClip = state.routine ? state.routine.steps[state.stepIndex]?.clip : "idle";
    speakClip(text, "talk", idleOrRoutineClip);
  }

  function populateVoiceDropdown(modal) {
    const selects = Array.from(modal.querySelectorAll("select"));
    if (!selects.length || !window.CoachVoice) return;

    const voices = window.CoachVoice.listVoices();
    const selected = window.CoachVoice.getSelectedVoiceId();

    selects.forEach((sel) => {
      if (sel.dataset.v18Populated === "1") return;
      sel.dataset.v18Populated = "1";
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
    if (!listContainer || document.getElementById("v18-routines-list")) return;

    Array.from(listContainer.children).forEach((child) => {
      if (child !== headerEl) child.style.display = "none";
    });

    const wrap = document.createElement("div");
    wrap.id = "v18-routines-list";
    wrap.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:8px;";

    ROUTINES.forEach((r) => {
      const card = document.createElement("div");
      card.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:12px 14px;";

      const info = document.createElement("div");
      info.innerHTML = `
        <div style="font-weight:800;font-size:13px;color:#1e293b;">${r.title}</div>
        <div style="font-weight:700;font-size:11px;color:#ea580c;margin:2px 0;">${r.meta}</div>
        <div style="font-size:12px;color:#475569;line-height:1.35;">${r.desc}</div>
      `;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Start";
      btn.style.cssText =
        "background:#f97316;color:#fff;border:none;border-radius:999px;padding:8px 16px;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;";
      btn.onclick = () => startRoutine(r.id);

      card.appendChild(info);
      card.appendChild(btn);
      wrap.appendChild(card);
    });

    listContainer.appendChild(wrap);
  }

  function ensureQaAndReplyUi(modal, stage) {
    if (document.getElementById("v18-qa-wrapper")) return;

    // Hide any broken/partially hidden original input rows so there are no duplicate or invisible inputs
    Array.from(modal.querySelectorAll("input")).forEach((oldInput) => {
      if (oldInput.type === "password") return;
      const row = oldInput.closest("div");
      if (row && !row.textContent.includes("Voice & AI Key Setup")) {
        row.style.display = "none";
      }
    });

    const qaWrap = document.createElement("div");
    qaWrap.id = "v18-qa-wrapper";
    qaWrap.style.cssText =
      "margin:12px 0 10px 0;position:relative;z-index:6;display:block;width:100%;";

    const bar = document.createElement("div");
    bar.style.cssText =
      "display:flex;align-items:center;gap:8px;background:#ffffff;border:1.5px solid #cbd5e1;border-radius:12px;padding:6px 8px;box-shadow:0 2px 6px rgba(15,23,42,0.06);";

    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Ask Coach Leanne anything (e.g., energy, stress, knees, water)...";
    input.style.cssText =
      "flex:1;border:none;outline:none;font-size:13px;color:#1e293b;background:transparent;padding:6px 4px;min-width:0;";

    const micBtn = document.createElement("button");
    micBtn.type = "button";
    micBtn.title = "Speak your question";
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
    replyBox.id = "v18-reply-box";
    replyBox.style.cssText =
      "display:block;margin-top:8px;padding:10px 12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;font-size:13px;color:#1e293b;line-height:1.45;";
    replyBox.innerHTML = `
      <div id="v18-reply-text">Hi Leanne! Ask me a question above or tap Start on any routine below.</div>
      <div id="v18-reply-status" style="margin-top:5px;font-size:11px;color:#64748b;">Offline Coach • Initializing Studio Voice...</div>
    `;
    qaWrap.appendChild(replyBox);

    // Anchor directly above GUIDED MOVEMENT ROUTINES (or right below the stage)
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

    setTimeout(refreshStatusLine, 600);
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
