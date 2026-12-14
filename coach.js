/* coach.js — Wellness Coach Controller (Photorealistic 3-View + Smart Dock + Dual-Provider AI Failover) */
(function () {
  "use strict";

  const GREETING_TEXT = "Hi Leanne! I'm right here whenever you're ready for a gentle stretch, or a quick check-in.";

  const ROUTINES = [
    {
      id: "morning-wakeup",
      title: "Gentle Morning Wake-Up",
      duration: "4 min",
      desc: "Slow overhead reaches, shoulder rolls, and easy breathing to wake up stiff joints.",
      steps: [
        { name: "Deep Calming Breaths", seconds: 30, cue: "Stand or sit tall, rest one hand over your heart, and take slow, easy breaths in through your nose and out through your mouth." },
        { name: "Overhead Arm Reach", seconds: 35, cue: "Reach both arms gently overhead as you breathe in, lengthening through your fingertips without straining your shoulders." },
        { name: "Gentle Side Bend", seconds: 40, cue: "Slide one hand down your side and arc the opposite arm softly overhead, breathing into your ribs." },
        { name: "Shoulder & Chest Opener", seconds: 30, cue: "Roll your shoulders back and down, open your chest, and take one more deep, relaxing breath." }
      ]
    },
    {
      id: "neck-upper-back",
      title: "Neck & Upper Back Relief",
      duration: "4 min",
      desc: "Release upper-shoulder tension with unhurried side tilts and gentle torso rotations.",
      steps: [
        { name: "Slow Neck Side Tilts", seconds: 40, cue: "Gently tilt your right ear toward your right shoulder, letting the left side of your neck soften." },
        { name: "Seated Torso Twist", seconds: 40, cue: "Sit tall and rotate your shoulders gently to one side, keeping your hips steady and breathing smoothly." },
        { name: "Overhead Stretch & Release", seconds: 35, cue: "Reach your arms up slowly, then float them back down to your sides as you exhale." }
      ]
    },
    {
      id: "chair-balance",
      title: "Low-Impact Chair & Balance",
      duration: "5 min",
      desc: "Supported half-squats, heel raises, and steady posture work using a chair for balance.",
      steps: [
        { name: "Posture & Breath Reset", seconds: 25, cue: "Stand comfortably near a sturdy chair, soften your knees, and take two steady breaths." },
        { name: "Gentle Half-Squats", seconds: 45, cue: "Sit your hips back slightly into a shallow, comfortable half-squat, keeping your chest lifted and knees tracking over your toes." },
        { name: "Overhead Reach & Reset", seconds: 30, cue: "Stand tall, reach both arms overhead for a gentle full-body stretch, and lower slowly." }
      ]
    },
    {
      id: "evening-release",
      title: "Evening Tension Release",
      duration: "4 min",
      desc: "Unwind tight muscles and settle your nervous system before rest.",
      steps: [
        { name: "Side Body Unwind", seconds: 40, cue: "Reach one arm softly overhead into an easy side bend, letting your shoulders drop away from your ears." },
        { name: "Heart & Belly Breathing", seconds: 45, cue: "Place one hand on your heart and one on your belly, slowing your exhale so each breath feels unhurried." }
      ]
    }
  ];

  let activeRoutine = null;
  let stepIndex = 0;
  let secondsLeft = 0;
  let isPaused = false;
  let timerHandle = null;
  let tvMode = false;

  function speak(text, opts) {
    if (!text) return Promise.resolve();
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      return window.FamilyVoice.speak(text, opts || {});
    }
    if ("speechSynthesis" in window) {
      return new Promise((resolve) => {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(text);
          u.rate = 0.94;
          u.onstart = () => {
            if (window.CoachUI && window.CoachUI.setSpeaking) window.CoachUI.setSpeaking(true);
          };
          u.onend = () => {
            if (window.CoachUI && window.CoachUI.setSpeaking) window.CoachUI.setSpeaking(false);
            resolve();
          };
          u.onerror = () => {
            if (window.CoachUI && window.CoachUI.setSpeaking) window.CoachUI.setSpeaking(false);
            resolve();
          };
          window.speechSynthesis.speak(u);
        } catch (e) {
          resolve();
        }
      });
    }
    return Promise.resolve();
  }

  function stopSpeech() {
    if (window.FamilyVoice && typeof window.FamilyVoice.stop === "function") {
      window.FamilyVoice.stop();
    } else if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    if (window.CoachUI && window.CoachUI.setSpeaking) {
      window.CoachUI.setSpeaking(false);
    }
  }

  function renderRoutinesList() {
    const listEl = document.getElementById("coach-routines-list");
    if (!listEl) return;
    listEl.innerHTML = ROUTINES.map((r) => `
      <div style="border:1px solid #e2e8f0; border-radius:14px; padding:12px 14px; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <div style="min-width:0;">
          <div style="font-weight:700; font-size:0.95rem; color:#0f172a;">${r.title} <span style="font-weight:600; font-size:0.78rem; color:#f97316; background:#fff7ed; padding:2px 8px; border-radius:999px; margin-left:4px;">${r.duration}</span></div>
          <div style="font-size:0.82rem; color:#64748b; margin-top:3px; line-height:1.35;">${r.desc}</div>
        </div>
        <button type="button" data-start-routine="${r.id}" style="flex-shrink:0; background:#f97316; color:#fff; border:none; border-radius:999px; padding:8px 16px; font-weight:700; font-size:0.85rem; cursor:pointer;">Start</button>
      </div>
    `).join("");

    listEl.querySelectorAll("[data-start-routine]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-start-routine");
        startRoutine(id);
      });
    });
  }

  function startRoutine(routineId) {
    const found = ROUTINES.find((r) => r.id === routineId);
    if (!found) return;
    activeRoutine = found;
    stepIndex = 0;
    isPaused = false;
    runCurrentStep();
  }

  function runCurrentStep() {
    if (!activeRoutine) return;
    const step = activeRoutine.steps[stepIndex];
    if (!step) {
      completeRoutine();
      return;
    }

    secondsLeft = step.seconds;
    const activeCard = document.getElementById("coach-active-routine");
    const listEl = document.getElementById("coach-routines-list");
    if (activeCard) activeCard.style.display = "block";
    if (listEl) listEl.style.display = "none";

    updateActiveStepUI();

    if (window.CoachUI && typeof window.CoachUI.onRoutineStep === "function") {
      window.CoachUI.onRoutineStep(step.name, step.cue, step.seconds);
    }

    speak(step.cue, { isRoutine: true });

    clearInterval(timerHandle);
    timerHandle = setInterval(() => {
      if (isPaused || !activeRoutine) return;
      secondsLeft -= 1;
      if (secondsLeft <= 0) {
        clearInterval(timerHandle);
        stepIndex += 1;
        runCurrentStep();
      } else {
        updateActiveStepUI();
      }
    }, 1000);
  }

  function updateActiveStepUI() {
    if (!activeRoutine) return;
    const step = activeRoutine.steps[stepIndex];
    if (!step) return;
    const titleEl = document.getElementById("coach-step-title");
    const cueEl = document.getElementById("coach-step-cue");
    const timerEl = document.getElementById("coach-step-timer");
    const pauseBtn = document.getElementById("coach-step-pause");

    if (titleEl) titleEl.textContent = `${activeRoutine.title} • Step ${stepIndex + 1}/${activeRoutine.steps.length}: ${step.name}`;
    if (cueEl) cueEl.textContent = step.cue;
    if (timerEl) {
      const m = Math.floor(secondsLeft / 60);
      const s = String(secondsLeft % 60).padStart(2, "0");
      timerEl.textContent = `${m}:${s}`;
    }
    if (pauseBtn) pauseBtn.textContent = isPaused ? "Resume" : "Pause";
  }

  function completeRoutine() {
    clearInterval(timerHandle);
    activeRoutine = null;
    isPaused = false;

    const activeCard = document.getElementById("coach-active-routine");
    const listEl = document.getElementById("coach-routines-list");
    if (activeCard) activeCard.style.display = "none";
    if (listEl) listEl.style.display = "flex";

    if (window.CoachUI && typeof window.CoachUI.onRoutineComplete === "function") {
      window.CoachUI.onRoutineComplete();
    }

    speak("Wonderful job! You finished your movement session. Take a sip of water whenever you're ready.");
  }

  function appendChatBubble(sender, text) {
    const log = document.getElementById("coach-chat-log");
    if (!log) return;
    const isUser = sender === "user";
    const row = document.createElement("div");
    row.style.cssText = `display:flex; justify-content:${isUser ? "flex-end" : "flex-start"}; margin-bottom:8px;`;
    const bubble = document.createElement("div");
    bubble.style.cssText = isUser
      ? "background:#f97316; color:#fff; padding:9px 13px; border-radius:14px 14px 4px 14px; max-width:82%; font-size:0.9rem; line-height:1.4;"
      : "background:#f1f5f9; color:#0f172a; padding:9px 13px; border-radius:14px 14px 14px 4px; max-width:85%; font-size:0.9rem; line-height:1.4; border:1px solid #e2e8f0;";
    bubble.textContent = text;
    row.appendChild(bubble);
    log.appendChild(row);
    log.scrollTop = log.scrollHeight;
  }

  function getStoredKeys() {
    return {
      gemini: localStorage.getItem("leanne_gemini_api_key") || localStorage.getItem("gemini_api_key") || "",
      groq: localStorage.getItem("leanne_groq_api_key") || "",
      openrouter: localStorage.getItem("leanne_openrouter_api_key") || ""
    };
  }

  async function askCoachAI(question) {
    const keys = getStoredKeys();
    const systemPrompt = "You are Leanne's warm, encouraging, concise personal wellness and gentle movement coach. Keep answers supportive, practical, safe, and under 3 short sentences so they sound great spoken aloud.";

    // 1. Try Google Gemini first if key is present
    if (keys.gemini) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(keys.gemini)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nLeanne asks: ${question}` }] }]
          })
        });
        if (res.ok) {
          const data = await res.json();
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) return reply;
        }
      } catch (e) {}
    }

    // 2. Try Groq fallback if key is present
    if (keys.groq) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${keys.groq}`
          },
          body: JSON.stringify({
            model: "llama-3.1-8b-instant",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: question }
            ],
            max_tokens: 180
          })
        });
        if (res.ok) {
          const data = await res.json();
          const reply = data?.choices?.[0]?.message?.content?.trim();
          if (reply) return reply;
        }
      } catch (e) {}
    }

    // 3. Try OpenRouter free fallback if key is present
    if (keys.openrouter) {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${keys.openrouter}`
          },
          body: JSON.stringify({
            model: "meta-llama/llama-3.2-3b-instruct:free",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: question }
            ],
            max_tokens: 180
          })
        });
        if (res.ok) {
          const data = await res.json();
          const reply = data?.choices?.[0]?.message?.content?.trim();
          if (reply) return reply;
        }
      } catch (e) {}
    }

    // 4. Built-in offline helpful fallback
    const q = question.toLowerCase();
    if (q.includes("shoulder") || q.includes("neck")) {
      return "Try rolling your shoulders slowly backward five times, then gently tilting one ear toward your shoulder for three calm breaths on each side.";
    }
    if (q.includes("tired") || q.includes("energy") || q.includes("fatigue")) {
      return "Be extra gentle with yourself today. A glass of water and two minutes of slow overhead reaches and deep breathing can give you a soft lift.";
    }
    if (q.includes("back") || q.includes("hip") || q.includes("stiff")) {
      return "A gentle seated torso twist or a supported half-squat near a sturdy chair helps loosen stiffness without straining your joints.";
    }
    return "I'm right here with you, Leanne. Try one of our 4-minute gentle movement routines above, or take a slow deep breath and a sip of water.";
  }

  function mountFallbackKeysUI() {
    const mount = document.getElementById("family-voice-picker-mount");
    if (!mount || document.getElementById("coach-fallback-keys-box")) return;

    const keys = getStoredKeys();
    const box = document.createElement("div");
    box.id = "coach-fallback-keys-box";
    box.style.cssText = "margin-top:12px; padding-top:12px; border-top:1px dashed #cbd5e1; display:flex; flex-direction:column; gap:8px;";
    box.innerHTML = `
      <div style="font-weight:700; font-size:0.86rem; color:#0f172a;">Backup AI Chat Keys (Optional Free Failover)</div>
      <div style="font-size:0.78rem; color:#64748b;">Used automatically for Q&A chat if Google Gemini daily quota is resting.</div>
      <input id="coach-groq-key-input" type="password" placeholder="Groq API Key (gsk_...)" value="${keys.groq}" style="padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.84rem;" />
      <input id="coach-or-key-input" type="password" placeholder="OpenRouter API Key (sk-or-...)" value="${keys.openrouter}" style="padding:8px 10px; border:1px solid #cbd5e1; border-radius:8px; font-size:0.84rem;" />
      <button type="button" id="coach-save-fallback-keys" style="align-self:flex-start; background:#0f172a; color:#fff; border:none; border-radius:8px; padding:7px 14px; font-size:0.82rem; font-weight:700; cursor:pointer;">Save Backup Keys</button>
    `;
    mount.appendChild(box);

    const saveBtn = document.getElementById("coach-save-fallback-keys");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const gVal = (document.getElementById("coach-groq-key-input")?.value || "").trim();
        const oVal = (document.getElementById("coach-or-key-input")?.value || "").trim();
        if (gVal) localStorage.setItem("leanne_groq_api_key", gVal);
        else localStorage.removeItem("leanne_groq_api_key");
        if (oVal) localStorage.setItem("leanne_openrouter_api_key", oVal);
        else localStorage.removeItem("leanne_openrouter_api_key");
        saveBtn.textContent = "Saved!";
        setTimeout(() => { saveBtn.textContent = "Save Backup Keys"; }, 1800);
      });
    }
  }

  function wireControls() {
    renderRoutinesList();

    const pauseBtn = document.getElementById("coach-step-pause");
    const nextBtn = document.getElementById("coach-step-next");
    const doneBtn = document.getElementById("coach-step-done");
    const tvBtn = document.getElementById("coach-tv-toggle");
    const voiceToggleBtn = document.getElementById("coach-voice-settings-toggle");
    const chatInput = document.getElementById("coach-chat-input");
    const chatSend = document.getElementById("coach-chat-send");
    const micBtn = document.getElementById("coach-mic-btn");

    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        isPaused = !isPaused;
        updateActiveStepUI();
        if (window.CoachUI && window.CoachUI.onRoutinePause) {
          window.CoachUI.onRoutinePause(isPaused);
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        clearInterval(timerHandle);
        stepIndex += 1;
        runCurrentStep();
      });
    }

    if (doneBtn) {
      doneBtn.addEventListener("click", () => {
        completeRoutine();
      });
    }

    if (tvBtn) {
      tvBtn.addEventListener("click", () => {
        tvMode = !tvMode;
        tvBtn.style.background = tvMode ? "#16a34a" : "rgba(255,255,255,0.22)";
        if (window.CoachUI && window.CoachUI.setTvMode) {
          window.CoachUI.setTvMode(tvMode);
        }
      });
    }

    if (voiceToggleBtn) {
      voiceToggleBtn.addEventListener("click", () => {
        const panel = document.getElementById("coach-voice-panel");
        if (!panel) return;
        const willShow = panel.style.display === "none" || !panel.style.display;
        panel.style.display = willShow ? "block" : "none";
        if (willShow) {
          if (window.FamilyVoice && typeof window.FamilyVoice.renderPicker === "function") {
            const mount = document.getElementById("family-voice-picker-mount");
            if (mount && !mount.dataset.rendered) {
              window.FamilyVoice.renderPicker(mount);
              mount.dataset.rendered = "1";
            }
          }
          mountFallbackKeysUI();
        }
      });
    }

    async function handleSendChat() {
      if (!chatInput) return;
      const text = chatInput.value.trim();
      if (!text) return;
      chatInput.value = "";
      if (window.CoachUI && window.CoachUI.setListening) window.CoachUI.setListening(false);
      appendChatBubble("user", text);

      const reply = await askCoachAI(text);
      appendChatBubble("coach", reply);
      speak(reply);
    }

    if (chatSend) {
      chatSend.addEventListener("click", handleSendChat);
    }
    if (chatInput) {
      chatInput.addEventListener("focus", () => {
        if (window.CoachUI && window.CoachUI.setListening) window.CoachUI.setListening(true);
      });
      chatInput.addEventListener("blur", () => {
        if (window.CoachUI && window.CoachUI.setListening) window.CoachUI.setListening(false);
      });
      chatInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handleSendChat();
        }
      });
    }

    if (micBtn) {
      micBtn.addEventListener("click", () => {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
          appendChatBubble("coach", "Voice typing isn't supported in this browser, so feel free to type your question below.");
          return;
        }
        try {
          const rec = new SpeechRec();
          rec.lang = "en-US";
          if (window.CoachUI && window.CoachUI.setListening) window.CoachUI.setListening(true);
          micBtn.style.background = "#fee2e2";
          rec.onresult = (ev) => {
            const transcript = ev.results?.[0]?.[0]?.transcript || "";
            if (chatInput && transcript) {
              chatInput.value = transcript;
              handleSendChat();
            }
          };
          rec.onend = () => {
            micBtn.style.background = "#f1f5f9";
            if (window.CoachUI && window.CoachUI.setListening) window.CoachUI.setListening(false);
          };
          rec.start();
        } catch (e) {}
      });
    }
  }

  function setupFloatingBadgeAndSmartDock() {
    if (!document.getElementById("coach-floating-badge")) {
      const badge = document.createElement("button");
      badge.id = "coach-floating-badge";
      badge.type = "button";
      badge.style.cssText = [
        "position:fixed",
        "bottom:78px",
        "right:18px",
        "z-index:99998",
        "background:#0f172a",
        "color:#fff",
        "border:1px solid rgba(255,255,255,0.18)",
        "border-radius:14px",
        "padding:8px 13px",
        "display:flex",
        "align-items:center",
        "gap:9px",
        "box-shadow:0 8px 22px rgba(15,23,42,0.28)",
        "cursor:pointer",
        "font-family:inherit",
        "text-align:left"
      ].join(";");
      badge.innerHTML = `
        <span style="width:9px; height:9px; border-radius:50%; background:#4ade80; box-shadow:0 0 8px #4ade80; flex-shrink:0;"></span>
        <span>
          <div style="font-weight:700; font-size:0.8rem; line-height:1.15;">Coach Ready</div>
          <div style="font-size:0.68rem; color:#94a3b8; line-height:1.15;">Photorealistic + Voice Ready</div>
        </span>
      `;
      badge.addEventListener("click", () => {
        if (window.CoachUI && typeof window.CoachUI.open === "function") {
          window.CoachUI.open();
        }
      });
      document.body.appendChild(badge);
    }

    // Smart dock: minimize coach only when user clicks navigation outside the coach drawer
    document.addEventListener("click", (ev) => {
      const overlay = document.getElementById("coach-drawer-overlay");
      if (overlay && overlay.contains(ev.target)) return;
      const badge = document.getElementById("coach-floating-badge");
      if (badge && badge.contains(ev.target)) return;

      const btn = ev.target.closest("button, a, [role='button']");
      if (!btn) return;
      const label = (btn.textContent || btn.getAttribute("aria-label") || "").trim().toLowerCase();
      if (!label) return;

      if (/(open|wellness coach|coach)/.test(label)) {
        if (window.CoachUI && typeof window.CoachUI.open === "function") {
          window.CoachUI.open();
        }
        return;
      }

      if (/(daily check-?in|food|hydration|pattern insights|visit summary|settings)/.test(label)) {
        if (window.CoachUI && typeof window.CoachUI.close === "function") {
          window.CoachUI.close();
        }
      }
    }, true);
  }

  function initCoach() {
    if (window.CoachUI && typeof window.CoachUI.init === "function") {
      window.CoachUI.init();
    }
    wireControls();
    setupFloatingBadgeAndSmartDock();

    // Auto-open drawer on launch without calling speak() before first user gesture
    setTimeout(() => {
      if (window.CoachUI && typeof window.CoachUI.open === "function") {
        window.CoachUI.open();
      }
    }, 250);
  }

  window.WellnessCoach = {
    GREETING_TEXT,
    ROUTINES,
    startRoutine,
    completeRoutine,
    speak,
    stopSpeech,
    open: () => window.CoachUI && window.CoachUI.open && window.CoachUI.open(),
    close: () => window.CoachUI && window.CoachUI.close && window.CoachUI.close()
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCoach);
  } else {
    initCoach();
  }
})();
