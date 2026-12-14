/* coach.js — Gentle Wellness Coach Logic, Routines, Dual-Provider AI Chat & Smart Dock (v67) */
(function () {
  "use strict";

  const LS_GEMINI_KEY = "leanne_gemini_api_key";
  const LS_GROQ_KEY = "leanne_groq_api_key";
  const LS_OR_KEY = "leanne_openrouter_api_key";
  const LS_COACH_HISTORY = "leanne_coach_chat_history_v1";

  const GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ];

  const OPENROUTER_FREE_MODELS = [
    "openrouter/free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "google/gemma-3-27b-it:free",
    "mistralai/mistral-small-3.1-24b-instruct:free"
  ];

  const ROUTINES = [
    {
      id: "morning-wakeup",
      title: "Gentle Morning Wake-Up",
      durationLabel: "3 min • 4 easy moves",
      steps: [
        {
          name: "Overhead Arm Reach",
          seconds: 35,
          cue: "Reach both arms gently overhead, take a slow deep breath in, and lengthen your spine."
        },
        {
          name: "Gentle Side Bend",
          seconds: 40,
          cue: "Slide one hand down your side and reach the other arm softly overhead, switching sides halfway."
        },
        {
          name: "Shoulder Rolls & Chest Open",
          seconds: 35,
          cue: "Roll your shoulders slowly back and down, opening your chest with calm, steady breaths."
        },
        {
          name: "Calming Breath Finish",
          seconds: 30,
          cue: "Rest one hand on your heart and one on your belly, breathing slowly in and out."
        }
      ]
    },
    {
      id: "neck-upper-back",
      title: "Neck & Upper Back Relief",
      durationLabel: "3 min • 4 gentle stretches",
      steps: [
        {
          name: "Slow Neck Side Tilt",
          seconds: 40,
          cue: "Gently tilt your right ear toward your right shoulder, keeping both shoulders relaxed."
        },
        {
          name: "Seated Spinal Twist",
          seconds: 45,
          cue: "Sit tall and turn your shoulders gently to the side, breathing softly into your upper back."
        },
        {
          name: "Overhead Reach & Release",
          seconds: 35,
          cue: "Lift your arms up softly on an inhale, then lower them slowly as you exhale."
        },
        {
          name: "Heart & Belly Reset",
          seconds: 30,
          cue: "Close your eyes if comfortable and take three slow, unhurried breaths."
        }
      ]
    },
    {
      id: "chair-balance",
      title: "Low-Impact Chair & Balance",
      durationLabel: "3 min • 4 steady moves",
      steps: [
        {
          name: "Supported Mini Squat",
          seconds: 40,
          cue: "Feet hip-width apart, bend your knees slightly like sitting into a chair, keeping your chest lifted."
        },
        {
          name: "Overhead Balance Reach",
          seconds: 35,
          cue: "Press lightly through your heels and reach both arms toward the ceiling."
        },
        {
          name: "Gentle Side Reach",
          seconds: 40,
          cue: "Keep your feet grounded and lean softly from side to side at your own comfortable pace."
        },
        {
          name: "Grounded Breathing",
          seconds: 30,
          cue: "Stand or sit comfortably with hands over your heart and belly, letting your heart rate settle."
        }
      ]
    },
    {
      id: "evening-release",
      title: "Evening Tension Release",
      durationLabel: "2.5 min • 3 restful moves",
      steps: [
        {
          name: "Soft Side Sway",
          seconds: 45,
          cue: "Let your arms feel heavy and sway gently side to side, releasing the day."
        },
        {
          name: "Slow Reach & Exhale",
          seconds: 40,
          cue: "Reach up softly as you breathe in, and let your shoulders drop on a long exhale."
        },
        {
          name: "Deep Sleep Prep Breath",
          seconds: 45,
          cue: "Place your hands on your heart and belly, inhaling for four counts and exhaling for six."
        }
      ]
    }
  ];

  let activeRoutine = null;
  let stepIndex = 0;
  let remainingSec = 0;
  let timerId = null;
  let isPaused = false;
  let chatHistory = [];

  try {
    const saved = JSON.parse(localStorage.getItem(LS_COACH_HISTORY) || "[]");
    if (Array.isArray(saved)) chatHistory = saved.slice(-12);
  } catch (e) {}

  function saveHistory() {
    try {
      localStorage.setItem(LS_COACH_HISTORY, JSON.stringify(chatHistory.slice(-12)));
    } catch (e) {}
  }

  function absorbUrlKeys() {
    try {
      const url = new URL(window.location.href);
      let changed = false;
      const gKey = url.searchParams.get("key") || url.searchParams.get("geminiKey");
      const groqKey = url.searchParams.get("groqKey");
      const orKey = url.searchParams.get("orKey") || url.searchParams.get("openrouterKey");
      if (gKey && gKey.trim()) {
        localStorage.setItem(LS_GEMINI_KEY, gKey.trim());
        url.searchParams.delete("key");
        url.searchParams.delete("geminiKey");
        changed = true;
      }
      if (groqKey && groqKey.trim()) {
        localStorage.setItem(LS_GROQ_KEY, groqKey.trim());
        url.searchParams.delete("groqKey");
        changed = true;
      }
      if (orKey && orKey.trim()) {
        localStorage.setItem(LS_OR_KEY, orKey.trim());
        url.searchParams.delete("orKey");
        url.searchParams.delete("openrouterKey");
        changed = true;
      }
      if (changed && window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, url.toString());
      }
    } catch (e) {}
  }

  function speakText(text, opts) {
    if (!text) return Promise.resolve();
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      return window.FamilyVoice.speak(text, opts || {});
    }
    return Promise.resolve();
  }

  function renderChatLog() {
    const log = document.getElementById("coach-chat-log");
    if (!log) return;
    if (!chatHistory.length) {
      log.innerHTML = "";
      return;
    }
    log.innerHTML = chatHistory
      .map((m) => {
        const isUser = m.role === "user";
        return `<div style="padding:9px 12px;border-radius:12px;font-size:0.9rem;line-height:1.4;${
          isUser
            ? "background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;align-self:flex-end;max-width:88%;"
            : "background:#f0fdf4;border:1px solid #bbf7d0;color:#14532d;align-self:flex-start;max-width:94%;"
        }">${escapeHtml(m.text)}</div>`;
      })
      .join("");
    log.scrollTop = log.scrollHeight;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderRoutineList() {
    const list = document.getElementById("coach-routine-list");
    if (!list) return;
    list.innerHTML = ROUTINES.map(
      (r) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;border-radius:13px;background:#f8fafc;border:1px solid #e2e8f0;">
        <div>
          <div style="font-weight:700;color:#1e293b;font-size:0.94rem;">${escapeHtml(r.title)}</div>
          <div style="font-size:0.8rem;color:#64748b;margin-top:2px;">${escapeHtml(r.durationLabel)}</div>
        </div>
        <button type="button" data-start-routine="${r.id}" style="background:linear-gradient(135deg,#78BE20,#5a9a10);color:#fff;border:none;border-radius:10px;padding:8px 14px;font-weight:700;font-size:0.86rem;cursor:pointer;flex-shrink:0;">Start</button>
      </div>`
    ).join("");

    list.querySelectorAll("[data-start-routine]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-start-routine");
        startRoutine(id);
      });
    });
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function startRoutine(routineId) {
    const found = ROUTINES.find((r) => r.id === routineId);
    if (!found) return;
    stopTimer();
    activeRoutine = found;
    stepIndex = 0;
    isPaused = false;
    beginStep(0);
  }

  function beginStep(idx) {
    if (!activeRoutine) return;
    if (idx >= activeRoutine.steps.length) {
      completeRoutine();
      return;
    }
    stepIndex = idx;
    const step = activeRoutine.steps[stepIndex];
    remainingSec = step.seconds;

    const listEl = document.getElementById("coach-routine-list");
    const activeEl = document.getElementById("coach-active-step");
    const nameEl = document.getElementById("coach-step-name");
    const cueEl = document.getElementById("coach-step-cue");
    const timerEl = document.getElementById("coach-step-timer");
    const pauseBtn = document.getElementById("coach-pause-btn");

    if (listEl) listEl.style.display = "none";
    if (activeEl) activeEl.style.display = "block";
    if (nameEl) nameEl.textContent = `Step ${stepIndex + 1} of ${activeRoutine.steps.length}: ${step.name}`;
    if (cueEl) cueEl.textContent = step.cue;
    if (timerEl) timerEl.textContent = formatSec(remainingSec);
    if (pauseBtn) pauseBtn.textContent = "Pause";

    if (window.CoachUI && typeof window.CoachUI.onRoutineStep === "function") {
      window.CoachUI.onRoutineStep(step, stepIndex, activeRoutine.steps.length);
    }

    speakText(step.cue);

    stopTimer();
    timerId = setInterval(() => {
      if (isPaused || !activeRoutine) return;
      remainingSec -= 1;
      if (timerEl) timerEl.textContent = formatSec(remainingSec);
      if (remainingSec <= 0) {
        stopTimer();
        beginStep(stepIndex + 1);
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function completeRoutine() {
    stopTimer();
    activeRoutine = null;
    isPaused = false;

    const listEl = document.getElementById("coach-routine-list");
    const activeEl = document.getElementById("coach-active-step");
    if (activeEl) activeEl.style.display = "none";
    if (listEl) listEl.style.display = "flex";

    if (window.CoachUI && typeof window.CoachUI.onRoutineComplete === "function") {
      window.CoachUI.onRoutineComplete();
    }

    const doneLine = "Wonderful job! You completed your gentle movement routine.";
    chatHistory.push({ role: "coach", text: doneLine });
    saveHistory();
    renderChatLog();
    speakText(doneLine);
  }

  async function askCoach(question) {
    const q = String(question || "").trim();
    if (!q) return;

    chatHistory.push({ role: "user", text: q });
    saveHistory();
    renderChatLog();

    if (window.CoachUI && typeof window.CoachUI.setListening === "function") {
      window.CoachUI.setListening(false);
    }

    const systemPrompt =
      "You are Leanne's warm, encouraging personal wellness coach. Keep replies concise (2 to 3 short sentences), gentle, practical, and easy to follow.";

    let reply = await tryGeminiChat(systemPrompt, q);
    if (!reply) reply = await tryGroqChat(systemPrompt, q);
    if (!reply) reply = await tryOpenRouterChat(systemPrompt, q);
    if (!reply) {
      reply =
        "Take a slow breath, keep your shoulders relaxed, and move only within a gentle, comfortable range today.";
    }

    chatHistory.push({ role: "coach", text: reply });
    saveHistory();
    renderChatLog();
    speakText(reply);
  }

  async function tryGeminiChat(systemPrompt, userText) {
    const key = (localStorage.getItem(LS_GEMINI_KEY) || "").trim();
    if (!key) return null;
    for (const model of GEMINI_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: "user", parts: [{ text: userText }] }],
              generationConfig: { temperature: 0.7, maxOutputTokens: 180 }
            })
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const text =
          data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts &&
          data.candidates[0].content.parts[0] &&
          data.candidates[0].content.parts[0].text;
        if (text && text.trim()) return text.trim();
      } catch (e) {}
    }
    return null;
  }

  async function tryGroqChat(systemPrompt, userText) {
    const key = (localStorage.getItem(LS_GROQ_KEY) || "").trim();
    if (!key) return null;
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userText }
          ],
          temperature: 0.7,
          max_tokens: 180
        })
      });
      if (!res.ok) return null;
      const data = await res.json();
      const text =
        data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      return text && text.trim() ? text.trim() : null;
    } catch (e) {
      return null;
    }
  }

  async function tryOpenRouterChat(systemPrompt, userText) {
    const key = (localStorage.getItem(LS_OR_KEY) || "").trim();
    if (!key) return null;
    for (const model of OPENROUTER_FREE_MODELS) {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
            "HTTP-Referer": window.location.origin,
            "X-Title": "Leanne's Wellness Helper"
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userText }
            ],
            temperature: 0.7,
            max_tokens: 180
          })
        });
        if (!res.ok) continue;
        const data = await res.json();
        const text =
          data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (text && text.trim()) return text.trim();
      } catch (e) {}
    }
    return null;
  }

  function mountFallbackKeyBox() {
    const host = document.getElementById("family-voice-picker-mount");
    if (!host || document.getElementById("coach-fallback-keys-box")) return;

    const box = document.createElement("div");
    box.id = "coach-fallback-keys-box";
    box.style.cssText =
      "margin-top:12px;padding:12px;border-radius:12px;background:#ffffff;border:1px solid #e2e8f0;";
    box.innerHTML = `
      <div style="font-weight:700;font-size:0.86rem;color:#1e293b;margin-bottom:6px;">Free Chat Fallback Keys (Optional)</div>
      <div style="font-size:0.78rem;color:#64748b;margin-bottom:8px;">If Google Gemini hits its daily free limit, Q&A switches automatically to Groq or OpenRouter.</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        <input id="coach-groq-key-input" type="password" placeholder="Groq API Key (gsk_...)" value="${escapeHtml(
          localStorage.getItem(LS_GROQ_KEY) || ""
        )}" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:0.84rem;" />
        <input id="coach-or-key-input" type="password" placeholder="OpenRouter API Key (sk-or-...)" value="${escapeHtml(
          localStorage.getItem(LS_OR_KEY) || ""
        )}" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;font-size:0.84rem;" />
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span id="coach-fallback-status" style="font-size:0.76rem;color:#15803d;font-weight:600;">${
            localStorage.getItem(LS_OR_KEY) || localStorage.getItem(LS_GROQ_KEY)
              ? "Fallback Armed"
              : "No fallback key saved"
          }</span>
          <button id="coach-save-fallback-btn" type="button" style="background:#0f172a;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-size:0.8rem;font-weight:700;cursor:pointer;">Save Keys</button>
        </div>
      </div>
    `;
    host.appendChild(box);

    const saveBtn = document.getElementById("coach-save-fallback-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", () => {
        const gVal = (document.getElementById("coach-groq-key-input")?.value || "").trim();
        const oVal = (document.getElementById("coach-or-key-input")?.value || "").trim();
        if (gVal) localStorage.setItem(LS_GROQ_KEY, gVal);
        else localStorage.removeItem(LS_GROQ_KEY);
        if (oVal) localStorage.setItem(LS_OR_KEY, oVal);
        else localStorage.removeItem(LS_OR_KEY);

        const st = document.getElementById("coach-fallback-status");
        if (st) st.textContent = gVal || oVal ? "Saved & Armed!" : "Cleared";
        updateFloatingBadge();
      });
    }
  }

  function updateFloatingBadge() {
    let badge = document.getElementById("coach-ready-floating-badge");
    if (!badge) {
      badge = document.createElement("button");
      badge.id = "coach-ready-floating-badge";
      badge.type = "button";
      badge.style.cssText = [
        "position:fixed",
        "right:18px",
        "bottom:78px",
        "z-index:99990",
        "display:flex",
        "align-items:center",
        "gap:9px",
        "padding:7px 13px 7px 8px",
        "border-radius:999px",
        "border:1px solid rgba(255,255,255,0.18)",
        "background:#0f172a",
        "color:#f8fafc",
        "box-shadow:0 10px 25px rgba(15,23,42,0.35)",
        "cursor:pointer",
        "font-family:inherit",
        "text-align:left"
      ].join(";");
      badge.addEventListener("click", () => {
        if (window.CoachUI && typeof window.CoachUI.open === "function") {
          window.CoachUI.open();
        }
      });
      document.body.appendChild(badge);
    }

    const hasFallback = Boolean(localStorage.getItem(LS_OR_KEY) || localStorage.getItem(LS_GROQ_KEY));
    badge.innerHTML = `
      <img src="coach-avatar-hd.png" alt="Coach" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:1.5px solid #78BE20;" />
      <div style="line-height:1.15;">
        <div style="font-size:0.78rem;font-weight:800;color:#ffffff;display:flex;align-items:center;gap:5px;">
          <span style="width:7px;height:7px;border-radius:50%;background:#78BE20;display:inline-block;"></span>
          Coach Ready
        </div>
        <div style="font-size:0.68rem;color:#cbd5e1;">Photorealistic + ${hasFallback ? "Fallback Armed" : "Voice Ready"}</div>
      </div>
    `;
  }

  function wireControls() {
    const sendBtn = document.getElementById("coach-send-btn");
    const inputEl = document.getElementById("coach-chat-input");
    const pauseBtn = document.getElementById("coach-pause-btn");
    const nextBtn = document.getElementById("coach-next-btn");
    const doneBtn = document.getElementById("coach-done-btn");

    if (sendBtn && inputEl && !sendBtn.dataset.wired) {
      sendBtn.dataset.wired = "1";
      sendBtn.addEventListener("click", () => {
        const val = inputEl.value;
        inputEl.value = "";
        askCoach(val);
      });
      inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const val = inputEl.value;
          inputEl.value = "";
          askCoach(val);
        }
      });
    }

    if (pauseBtn && !pauseBtn.dataset.wired) {
      pauseBtn.dataset.wired = "1";
      pauseBtn.addEventListener("click", () => {
        if (!activeRoutine) return;
        isPaused = !isPaused;
        pauseBtn.textContent = isPaused ? "Resume" : "Pause";
        if (isPaused && window.CoachUI && typeof window.CoachUI.onRoutinePause === "function") {
          window.CoachUI.onRoutinePause();
        } else if (!isPaused && window.CoachUI && typeof window.CoachUI.onRoutineStep === "function") {
          window.CoachUI.onRoutineStep(activeRoutine.steps[stepIndex], stepIndex, activeRoutine.steps.length);
        }
      });
    }

    if (nextBtn && !nextBtn.dataset.wired) {
      nextBtn.dataset.wired = "1";
      nextBtn.addEventListener("click", () => {
        if (!activeRoutine) return;
        stopTimer();
        beginStep(stepIndex + 1);
      });
    }

    if (doneBtn && !doneBtn.dataset.wired) {
      doneBtn.dataset.wired = "1";
      doneBtn.addEventListener("click", () => {
        completeRoutine();
      });
    }
  }

  function setupSmartDock() {
    document.addEventListener(
      "click",
      (e) => {
        const overlay = document.getElementById("coach-drawer-overlay");
        if (overlay && overlay.contains(e.target)) {
          return;
        }
        const btn = e.target.closest("button, a, [role='button']");
        if (!btn) return;
        const label = (btn.textContent || btn.getAttribute("aria-label") || "").toLowerCase();
        if (/(daily check-?in|food|hydration|pattern insights|visit summary|settings)/.test(label)) {
          if (window.CoachUI && typeof window.CoachUI.close === "function") {
            window.CoachUI.close();
          }
        }
      },
      true
    );
  }

  function boot() {
    absorbUrlKeys();
    if (window.CoachUI && typeof window.CoachUI.init === "function") {
      window.CoachUI.init();
    }
    renderRoutineList();
    renderChatLog();
    wireControls();
    mountFallbackKeyBox();
    updateFloatingBadge();
    setupSmartDock();

    setTimeout(() => {
      if (window.CoachUI && typeof window.CoachUI.open === "function") {
        window.CoachUI.open();
      }
    }, 250);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.WellnessCoach = {
    startRoutine,
    askCoach,
    completeRoutine
  };
})();
