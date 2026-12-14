// coach.js — Leanne's Wellness Coach Controller (Offline-Resilient Q&A + Guided Routines + Fallback Chain)
(function () {
  "use strict";

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const STORAGE_KEYS = {
    gemini: "leanne_gemini_key",
    groq: "leanne_groq_key",
    openrouter: "leanne_openrouter_key",
    voiceName: "leanne_tts_voice",
    voiceEnabled: "leanne_voice_enabled"
  };

  const ROUTINES = [
    {
      id: "morning-wakeup",
      title: "Gentle Morning Wake-Up",
      durationLabel: "3 min · 4 gentle moves",
      description: "Slow overhead reach, easy side bends, and calm breathing to loosen stiff muscles.",
      steps: [
        {
          name: "Overhead Arm & Shoulder Reach",
          seconds: 35,
          pose: "arms",
          instruction: "Stand or sit tall, inhale slowly as you float both arms overhead, and hold a gentle stretch."
        },
        {
          name: "Gentle Side Bend (Both Sides)",
          seconds: 40,
          pose: "sidebend",
          instruction: "Reach one arm softly overhead and lean to the side for an easy ribcage stretch, switching halfway."
        },
        {
          name: "Low-Impact Mini Squat & Knee Lift",
          seconds: 35,
          pose: "squat",
          instruction: "Keep your chest lifted and bend your knees slightly with arms out front for steady balance."
        },
        {
          name: "Calming Heart & Belly Breath",
          seconds: 30,
          pose: "breathe",
          instruction: "Rest one hand over your heart and one on your belly. Inhale slowly through your nose and exhale."
        }
      ]
    },
    {
      id: "neck-upper-back",
      title: "Neck & Upper Back Relief",
      durationLabel: "2.5 min · 3 gentle moves",
      description: "Eases shoulder tension and upper-back tightness without strain.",
      steps: [
        {
          name: "Easy Overhead Chest Opener",
          seconds: 35,
          pose: "arms",
          instruction: "Lift your arms softly overhead and draw your shoulder blades gently down your back."
        },
        {
          name: "Slow Side Neck & Rib Stretch",
          seconds: 40,
          pose: "sidebend",
          instruction: "Tilt gently to one side while keeping both shoulders relaxed, then switch sides halfway."
        },
        {
          name: "Restorative Deep Breathing",
          seconds: 35,
          pose: "breathe",
          instruction: "Let your shoulders drop away from your ears as you take slow, unhurried breaths."
        }
      ]
    },
    {
      id: "chair-balance",
      title: "Low-Impact Chair & Balance",
      durationLabel: "3 min · 3 gentle moves",
      description: "Builds steady leg strength and hip mobility at a comfortable pace.",
      steps: [
        {
          name: "Supported Mini Squat Hold",
          seconds: 40,
          pose: "squat",
          instruction: "Hinge gently at your hips and bend your knees slightly, keeping weight balanced through your heels."
        },
        {
          name: "Standing Side Reach",
          seconds: 40,
          pose: "sidebend",
          instruction: "Stand tall with feet hip-width apart and reach smoothly over to each side."
        },
        {
          name: "Grounding Breath & Posture Reset",
          seconds: 30,
          pose: "breathe",
          instruction: "Stand tall with hands on heart and belly, feeling steady and grounded."
        }
      ]
    },
    {
      id: "evening-unwind",
      title: "Evening Tension Release",
      durationLabel: "2 min · 3 gentle moves",
      description: "Slows your breathing and releases tightness before rest.",
      steps: [
        {
          name: "Slow Evening Overhead Stretch",
          seconds: 35,
          pose: "arms",
          instruction: "Reach upward on a slow inhale and let tension melt out of your arms and shoulders."
        },
        {
          name: "Soft Side Lengthening",
          seconds: 35,
          pose: "sidebend",
          instruction: "Gently lengthen each side of your waist with slow, comfortable breathing."
        },
        {
          name: "Quiet Evening Wind-Down Breath",
          seconds: 45,
          pose: "breathe",
          instruction: "Close your eyes if comfortable, place hands on heart and belly, and take four slow breaths."
        }
      ]
    }
  ];

  const state = {
    activeRoutine: null,
    stepIndex: 0,
    secondsLeft: 0,
    paused: false,
    timerId: null,
    isSending: false
  };

  function getSavedKey(type) {
    try {
      return (localStorage.getItem(STORAGE_KEYS[type]) || "").trim();
    } catch (_) {
      return "";
    }
  }

  function saveKey(type, val) {
    try {
      if (val && val.trim()) {
        localStorage.setItem(STORAGE_KEYS[type], val.trim());
      } else {
        localStorage.removeItem(STORAGE_KEYS[type]);
      }
    } catch (_) {}
  }

  function speakSafe(text, opts) {
    if (!text) return Promise.resolve();
    try {
      if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
        return window.FamilyVoice.speak(text, opts || {});
      }
    } catch (_) {}
    return Promise.resolve();
  }

  function buildOfflineWellnessReply(prompt) {
    const q = (prompt || "").toLowerCase();

    if (/\b(tired|fatigue|exhausted|low energy|sleepy|drained)\b/.test(q)) {
      return "When your energy feels low, keep things extra gentle today. Start with a full glass of water, a protein-rich snack, and try the 2-minute Evening Tension Release or a slow overhead stretch—no need to push hard.";
    }
    if (/\b(stiff|sore|tight|ache|back|neck|shoulder|pain)\b/.test(q)) {
      return "Gentle movement helps ease stiffness without strain. Try the Neck & Upper Back Relief routine right below—move only within a comfortable range, breathe slowly, and stop anytime something feels sharp.";
    }
    if (/\b(stress|anxious|overwhelmed|worry|nervous|tense|calm)\b/.test(q)) {
      return "Take one slow breath in through your nose for 4 seconds, and exhale softly for 6 seconds. You can also tap Evening Tension Release below for a guided 2-minute calming breath session.";
    }
    if (/\b(water|hydrate|hydration|drink|thirsty)\b/.test(q)) {
      return "Sipping water steadily through the day supports energy, joints, and focus. Aim for one glass now and log it in your Food & Hydration tab whenever you're ready.";
    }
    if (/\b(sleep|insomnia|rest|bedtime|wake)\b/.test(q)) {
      return "A calm wind-down helps signal rest: dim bright screens 30 minutes before bed, sip warm herbal tea or water, and try the Evening Tension Release breathing routine below.";
    }
    if (/\b(stretch|exercise|workout|routine|move|walk)\b/.test(q)) {
      return "You can tap any of the Guided Movement Routines right below—Gentle Morning Wake-Up and Low-Impact Chair & Balance are both easy on your joints and take just 3 minutes.";
    }
    if (/\b(well|good|great|okay|fine|hello|hi|hey)\b/.test(q)) {
      return "I'm so glad you checked in, Leanne! Whenever you're ready, we can do a gentle 2-minute stretch together, log how you're feeling, or talk through any wellness question on your mind.";
    }

    return "I'm right here with you, Leanne. Focus on one small, supportive step right now—a glass of water, a few slow breaths, or one of the gentle guided stretches below. Would you like to start a quick routine or log how you're feeling?";
  }

  async function askGemini(prompt, key) {
    const url =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
      encodeURIComponent(key);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "You are Leanne's warm, encouraging personal wellness coach. Keep answers concise (2-3 friendly sentences), practical, safe, and supportive.\n\nUser: " +
                  prompt
              }
            ]
          }
        ]
      })
    });
    if (!res.ok) throw new Error("Gemini HTTP " + res.status);
    const data = await res.json();
    const text =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;
    if (!text) throw new Error("Empty Gemini response");
    return text.trim();
  }

  async function askOpenAICompatible(endpoint, model, key, prompt, extraHeaders) {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: Object.assign(
        {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key
        },
        extraHeaders || {}
      ),
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content:
              "You are Leanne's warm, encouraging personal wellness coach. Keep answers concise (2-3 friendly sentences), practical, safe, and supportive."
          },
          { role: "user", content: prompt }
        ],
        max_tokens: 180,
        temperature: 0.7
      })
    });
    if (!res.ok) throw new Error("API HTTP " + res.status);
    const data = await res.json();
    const text =
      data &&
      data.choices &&
      data.choices[0] &&
      data.choices[0].message &&
      data.choices[0].message.content;
    if (!text) throw new Error("Empty API response");
    return text.trim();
  }

  async function generateCoachResponse(prompt) {
    const geminiKey = getSavedKey("gemini");
    if (geminiKey) {
      try {
        const reply = await askGemini(prompt, geminiKey);
        return { text: reply, source: "Gemini" };
      } catch (_) {}
    }

    const groqKey = getSavedKey("groq");
    if (groqKey) {
      try {
        const reply = await askOpenAICompatible(
          "https://api.groq.com/openai/v1/chat/completions",
          "llama-3.3-70b-versatile",
          groqKey,
          prompt
        );
        return { text: reply, source: "Groq" };
      } catch (_) {}
    }

    const openrouterKey = getSavedKey("openrouter");
    if (openrouterKey) {
      try {
        const reply = await askOpenAICompatible(
          "https://openrouter.ai/api/v1/chat/completions",
          "meta-llama/llama-3.3-70b-instruct:free",
          openrouterKey,
          prompt,
          { "HTTP-Referer": window.location.origin, "X-Title": "Leanne Wellness Helper" }
        );
        return { text: reply, source: "OpenRouter" };
      } catch (_) {}
    }

    return { text: buildOfflineWellnessReply(prompt), source: "Offline Coach" };
  }

  function renderReplyBox(userText, coachText, sourceLabel) {
    const box = document.getElementById("coach-reply-box");
    if (!box) return;
    box.style.display = "block";
    box.innerHTML =
      '<div style="font-size:12px;color:#7a6f64;margin-bottom:4px;">You asked: <strong>' +
      escapeHtml(userText) +
      "</strong></div>" +
      '<div style="font-size:14px;line-height:1.5;color:#2b2623;">' +
      escapeHtml(coachText) +
      "</div>" +
      '<div style="font-size:11px;color:#8c7f72;margin-top:6px;">Answered via ' +
      escapeHtml(sourceLabel) +
      "</div>";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function handleSendQuestion() {
    if (state.isSending) return;
    const input = document.getElementById("coach-ask-input");
    const sendBtn = document.getElementById("coach-ask-send");
    if (!input) return;

    const text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }

    state.isSending = true;
    input.value = "";
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = "...";
    }

    renderReplyBox(text, "Thinking...", "Wellness Coach");

    try {
      const result = await generateCoachResponse(text);
      renderReplyBox(text, result.text, result.source);
      speakSafe(result.text);
    } catch (_) {
      const fallback = buildOfflineWellnessReply(text);
      renderReplyBox(text, fallback, "Offline Coach");
      speakSafe(fallback);
    } finally {
      state.isSending = false;
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.textContent = "Send";
      }
    }
  }

  function startVoiceInput() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const input = document.getElementById("coach-ask-input");
    const micBtn = document.getElementById("coach-ask-mic");
    if (!SpeechRec) {
      if (input) {
        input.placeholder = "Type your question here and tap Send...";
        input.focus();
      }
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-US";
      rec.interimResults = false;
      if (micBtn) micBtn.textContent = "🎙️";
      if (window.CoachUI && typeof window.CoachUI.setListening === "function") {
        window.CoachUI.setListening(true);
      }
      rec.onresult = function (ev) {
        const transcript = ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript;
        if (transcript && input) {
          input.value = transcript;
          handleSendQuestion();
        }
      };
      rec.onend = function () {
        if (micBtn) micBtn.textContent = "🎤";
        if (window.CoachUI && typeof window.CoachUI.setListening === "function") {
          window.CoachUI.setListening(false);
        }
      };
      rec.start();
    } catch (_) {
      if (micBtn) micBtn.textContent = "🎤";
    }
  }

  function renderRoutinesList() {
    const list = document.getElementById("coach-routines-list");
    if (!list) return;

    if (state.activeRoutine) {
      renderActiveStepCard(list);
      return;
    }

    list.innerHTML = ROUTINES.map(function (r) {
      return (
        '<div class="coach-routine-card" data-routine-id="' +
        r.id +
        '" style="background:#fff;border:1px solid #ece5dc;border-radius:14px;padding:12px 14px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.03);">' +
        '<div style="flex:1;min-width:0;">' +
        '<div style="font-weight:700;font-size:15px;color:#2b2623;">' +
        escapeHtml(r.title) +
        "</div>" +
        '<div style="font-size:12px;color:#e06d24;font-weight:600;margin-top:2px;">' +
        escapeHtml(r.durationLabel) +
        "</div>" +
        '<div style="font-size:13px;color:#665c52;margin-top:4px;line-height:1.4;">' +
        escapeHtml(r.description) +
        "</div>" +
        "</div>" +
        '<button type="button" class="coach-start-routine-btn" data-routine-id="' +
        r.id +
        '" style="background:#f37021;color:#fff;border:none;border-radius:999px;padding:9px 16px;font-weight:700;font-size:13px;cursor:pointer;white-space:nowrap;">Start</button>' +
        "</div>"
      );
    }).join("");

    list.querySelectorAll("[data-routine-id]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        const id = el.getAttribute("data-routine-id");
        startRoutine(id);
      });
    });
  }

  function renderActiveStepCard(container) {
    const list = container || document.getElementById("coach-routines-list");
    if (!list || !state.activeRoutine) return;

    const routine = state.activeRoutine;
    const step = routine.steps[state.stepIndex];
    const totalSteps = routine.steps.length;
    const isLast = state.stepIndex >= totalSteps - 1;

    list.innerHTML =
      '<div style="background:#fff9f4;border:2px solid #f37021;border-radius:16px;padding:14px 16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
      '<span style="font-size:12px;font-weight:700;color:#e06d24;text-transform:uppercase;letter-spacing:0.4px;">' +
      escapeHtml(routine.title) +
      " · Step " +
      (state.stepIndex + 1) +
      " of " +
      totalSteps +
      "</span>" +
      '<span id="coach-step-timer" style="font-size:18px;font-weight:800;color:#2b2623;background:#fff;padding:2px 10px;border-radius:999px;border:1px solid #f0d9c8;">' +
      state.secondsLeft +
      "s</span>" +
      "</div>" +
      '<div style="font-size:17px;font-weight:800;color:#2b2623;margin-bottom:6px;">' +
      escapeHtml(step.name) +
      "</div>" +
      '<div style="font-size:14px;color:#4f463e;line-height:1.45;margin-bottom:14px;">' +
      escapeHtml(step.instruction) +
      "</div>" +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<button type="button" id="coach-step-pause-btn" style="flex:1;min-width:90px;background:#fff;color:#2b2623;border:1px solid #d9cfc4;border-radius:999px;padding:10px 14px;font-weight:700;font-size:13px;cursor:pointer;">' +
      (state.paused ? "Resume" : "Pause") +
      "</button>" +
      '<button type="button" id="coach-step-next-btn" style="flex:1;min-width:90px;background:#f37021;color:#fff;border:none;border-radius:999px;padding:10px 14px;font-weight:700;font-size:13px;cursor:pointer;">' +
      (isLast ? "Finish" : "Next Step") +
      "</button>" +
      '<button type="button" id="coach-step-done-btn" style="background:#5c9e31;color:#fff;border:none;border-radius:999px;padding:10px 16px;font-weight:700;font-size:13px;cursor:pointer;">Done</button>' +
      "</div>" +
      "</div>";

    const pauseBtn = document.getElementById("coach-step-pause-btn");
    const nextBtn = document.getElementById("coach-step-next-btn");
    const doneBtn = document.getElementById("coach-step-done-btn");

    if (pauseBtn) {
      pauseBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        togglePauseRoutine();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        advanceRoutineStep();
      });
    }
    if (doneBtn) {
      doneBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        completeRoutine(true);
      });
    }
  }

  function startRoutine(routineId) {
    const routine = ROUTINES.find(function (r) {
      return r.id === routineId;
    });
    if (!routine) return;

    stopRoutineTimer();
    state.activeRoutine = routine;
    state.stepIndex = 0;
    state.paused = false;
    beginCurrentStep();
  }

  function beginCurrentStep() {
    if (!state.activeRoutine) return;
    const step = state.activeRoutine.steps[state.stepIndex];
    if (!step) {
      completeRoutine(true);
      return;
    }

    state.secondsLeft = step.seconds;
    state.paused = false;
    renderActiveStepCard();

    if (window.CoachUI && typeof window.CoachUI.onRoutineStep === "function") {
      window.CoachUI.onRoutineStep(step, state.stepIndex, state.activeRoutine.steps.length);
    }

    speakSafe(step.instruction);
    startRoutineTimer();
  }

  function startRoutineTimer() {
    stopRoutineTimer();
    state.timerId = window.setInterval(function () {
      if (!state.activeRoutine || state.paused) return;
      state.secondsLeft -= 1;
      const timerEl = document.getElementById("coach-step-timer");
      if (timerEl) timerEl.textContent = Math.max(0, state.secondsLeft) + "s";

      if (state.secondsLeft <= 0) {
        advanceRoutineStep();
      }
    }, 1000);
  }

  function stopRoutineTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function togglePauseRoutine() {
    if (!state.activeRoutine) return;
    state.paused = !state.paused;
    renderActiveStepCard();
    if (window.CoachUI && typeof window.CoachUI.onRoutinePause === "function") {
      window.CoachUI.onRoutinePause(state.paused);
    }
  }

  function advanceRoutineStep() {
    if (!state.activeRoutine) return;
    stopRoutineTimer();
    if (state.stepIndex + 1 < state.activeRoutine.steps.length) {
      state.stepIndex += 1;
      beginCurrentStep();
    } else {
      completeRoutine(true);
    }
  }

  function completeRoutine(withPraise) {
    stopRoutineTimer();
    state.activeRoutine = null;
    state.stepIndex = 0;
    state.paused = false;
    renderRoutinesList();

    if (window.CoachUI && typeof window.CoachUI.onRoutineComplete === "function") {
      window.CoachUI.onRoutineComplete();
    }

    if (withPraise) {
      const praise = "Wonderful job! You completed your gentle movement routine.";
      renderReplyBox("Routine Completed", praise, "Wellness Coach");
      speakSafe(praise);
    }
  }

  function mountFallbackKeysPanel() {
    const host =
      document.getElementById("coach-fallback-keys") ||
      document.getElementById("family-voice-picker-mount");
    if (!host) return;

    if (window.FamilyVoice && typeof window.FamilyVoice.mountPicker === "function") {
      const voiceSlot = document.getElementById("family-voice-picker") || host;
      try {
        window.FamilyVoice.mountPicker(voiceSlot);
      } catch (_) {}
    }

    const keysWrap = document.getElementById("coach-fallback-keys") || host;
    if (keysWrap.querySelector("#coach-api-keys-form")) return;

    const form = document.createElement("div");
    form.id = "coach-api-keys-form";
    form.style.cssText =
      "margin-top:10px;padding:12px;background:#faf7f2;border:1px solid #e6ddd2;border-radius:12px;font-size:13px;";
    form.innerHTML =
      '<div style="font-weight:700;color:#2b2623;margin-bottom:8px;">AI Chat & Voice Keys (Stored Locally on Device)</div>' +
      '<div style="display:grid;gap:8px;">' +
      '<label style="display:block;"><span style="font-size:12px;color:#665c52;">Google Gemini Key (Primary + Neural Voice)</span>' +
      '<input id="coach-key-gemini" type="password" placeholder="AIza..." value="' +
      escapeHtml(getSavedKey("gemini")) +
      '" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #d6ccc0;border-radius:8px;font-size:13px;box-sizing:border-box;" /></label>' +
      '<label style="display:block;"><span style="font-size:12px;color:#665c52;">Groq Free Key (Fast Backup Q&A)</span>' +
      '<input id="coach-key-groq" type="password" placeholder="gsk_..." value="' +
      escapeHtml(getSavedKey("groq")) +
      '" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #d6ccc0;border-radius:8px;font-size:13px;box-sizing:border-box;" /></label>' +
      '<label style="display:block;"><span style="font-size:12px;color:#665c52;">OpenRouter Free Key (Backup Q&A)</span>' +
      '<input id="coach-key-openrouter" type="password" placeholder="sk-or-..." value="' +
      escapeHtml(getSavedKey("openrouter")) +
      '" style="width:100%;margin-top:3px;padding:8px 10px;border:1px solid #d6ccc0;border-radius:8px;font-size:13px;box-sizing:border-box;" /></label>' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">' +
      '<span id="coach-keys-status" style="font-size:12px;color:#5c9e31;font-weight:600;">Offline Coach Q&A always active</span>' +
      '<button type="button" id="coach-save-keys-btn" style="background:#f37021;color:#fff;border:none;border-radius:999px;padding:7px 14px;font-weight:700;font-size:12px;cursor:pointer;">Save Keys</button>' +
      "</div>" +
      "</div>";

    keysWrap.appendChild(form);

    const saveBtn = document.getElementById("coach-save-keys-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        const g = document.getElementById("coach-key-gemini");
        const q = document.getElementById("coach-key-groq");
        const o = document.getElementById("coach-key-openrouter");
        if (g) saveKey("gemini", g.value);
        if (q) saveKey("groq", q.value);
        if (o) saveKey("openrouter", o.value);
        const st = document.getElementById("coach-keys-status");
        if (st) st.textContent = "Saved on device!";
      });
    }
  }

  function wireControls() {
    const sendBtn = document.getElementById("coach-ask-send");
    const input = document.getElementById("coach-ask-input");
    const micBtn = document.getElementById("coach-ask-mic");

    if (sendBtn && !sendBtn.dataset.wired) {
      sendBtn.dataset.wired = "1";
      sendBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        handleSendQuestion();
      });
    }

    if (input && !input.dataset.wired) {
      input.dataset.wired = "1";
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          handleSendQuestion();
        }
      });
    }

    if (micBtn && !micBtn.dataset.wired) {
      micBtn.dataset.wired = "1";
      micBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();
        startVoiceInput();
      });
    }

    renderRoutinesList();
    mountFallbackKeysPanel();
  }

  function ensureCornerStatusBadge() {
    let badge = document.getElementById("coach-corner-badge");
    if (!badge) {
      badge = document.createElement("button");
      badge.id = "coach-corner-badge";
      badge.type = "button";
      badge.style.cssText =
        "position:fixed;right:14px;bottom:14px;z-index:9990;background:#1d2420;color:#fff;border:1px solid #3c5443;border-radius:14px;padding:8px 13px;font-size:12px;line-height:1.25;text-align:left;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,0.22);";
      badge.innerHTML =
        '<div style="font-weight:700;display:flex;align-items:center;gap:6px;"><span style="width:8px;height:8px;border-radius:50%;background:#78be20;display:inline-block;"></span>Coach Ready</div>' +
        '<div style="font-size:10px;color:#b8c7bc;">Photorealistic + Offline Q&A</div>';
      badge.addEventListener("click", function (e) {
        e.stopPropagation();
        if (window.CoachUI && typeof window.CoachUI.open === "function") {
          window.CoachUI.open();
        }
      });
      document.body.appendChild(badge);
    }
  }

  function setupMainAppNavigation() {
    document.addEventListener("click", function (e) {
      const overlay = document.getElementById("coach-drawer-overlay");
      if (overlay && overlay.contains(e.target)) {
        return;
      }
      const btn = e.target.closest("button, a, [role='button']");
      if (!btn) return;
      const label = (btn.textContent || btn.getAttribute("aria-label") || "").toLowerCase();
      if (/\b(wellness coach|open coach|gentle movement)\b/.test(label)) {
        if (window.CoachUI && typeof window.CoachUI.open === "function") {
          window.CoachUI.open();
        }
      }
    });
  }

  function init() {
    ensureCornerStatusBadge();
    setupMainAppNavigation();

    if (window.CoachUI && typeof window.CoachUI.init === "function") {
      window.CoachUI.init();
    }

    wireControls();

    const observer = new MutationObserver(function () {
      const list = document.getElementById("coach-routines-list");
      const sendBtn = document.getElementById("coach-ask-send");
      if ((list && list.children.length === 0 && !state.activeRoutine) || (sendBtn && !sendBtn.dataset.wired)) {
        wireControls();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    window.setTimeout(function () {
      if (window.CoachUI && typeof window.CoachUI.open === "function") {
        window.CoachUI.open();
      }
      wireControls();
    }, 120);
  }

  window.LeanneCoach = {
    init: init,
    startRoutine: startRoutine,
    ask: function (q) {
      const input = document.getElementById("coach-ask-input");
      if (input) input.value = q;
      handleSendQuestion();
    },
    greetingText: GREETING_TEXT
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
