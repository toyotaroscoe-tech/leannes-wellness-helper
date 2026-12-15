(function () {
  "use strict";

  const STORAGE_KEY_API = "leanne_gemini_api_key_v24";
  const STORAGE_KEY_CUSTOM = "leanne_custom_routines_v24";

  const CLIPS = {
    idle: "./coach-idle.mp4",
    talk: "./coach-talk.mp4",
    arms: "./coach-arms.mp4",
    squat: "./coach-squat.mp4",
    breathe: "./coach-breathe.mp4"
  };

  const DEFAULT_ROUTINES = [
    {
      id: "morning",
      title: "Gentle Morning Wake-Up",
      duration: "2 min",
      desc: "Slow belly breathing, overhead arm reaches & shallow mini squats",
      steps: [
        { name: "Slow Belly Breathing", secs: 35, clip: "breathe", cam: "closeup", cue: "Step 1 of 3: Begin with slow, steady belly breathing. Inhale gently through your nose for four counts, and exhale smoothly for six." },
        { name: "Overhead Arm Reaches", secs: 40, clip: "arms", cam: "full", cue: "Step 2 of 3: Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides." },
        { name: "Shallow Mini Squats", secs: 45, clip: "squat", cam: "full", cue: "Step 3 of 3: Finish with shallow, comfortable mini squats. Keep your chest tall and only dip as far as feels easy." }
      ]
    },
    {
      id: "energy",
      title: "3-Minute Energy Lift",
      duration: "3 min",
      desc: "Overhead arm sweeps, shallow mini squats & energizing breaths",
      steps: [
        { name: "Overhead Arm Sweeps", secs: 55, clip: "arms", cam: "full", cue: "Step 1 of 3: Reach both arms wide and overhead in a smooth, unhurried rhythm to open your chest and wake up your upper body." },
        { name: "Gentle Mini Squats", secs: 65, clip: "squat", cam: "full", cue: "Step 2 of 3: Move into gentle mini squats. Press evenly through your heels and stand tall with each breath." },
        { name: "Deep Energizing Breaths", secs: 60, clip: "breathe", cam: "closeup", cue: "Step 3 of 3: Stand tall with feet hip-width apart and take deep, energizing breaths to finish strong." }
      ]
    },
    {
      id: "calm",
      title: "Calm & Reset Breathwork",
      duration: "2 min",
      desc: "Paced 4-6 breathing & breath-synced arm raises",
      steps: [
        { name: "Paced 4-6 Breathing", secs: 45, clip: "breathe", cam: "closeup", cue: "Step 1 of 3: Let your shoulders drop away from your ears. Breathe in slowly for four seconds, and exhale softly for six." },
        { name: "Breath-Synced Arm Raises", secs: 40, clip: "arms", cam: "full", cue: "Step 2 of 3: Match your breath to slow overhead arm raises. Inhale as your arms lift up, and exhale as they float down." },
        { name: "Quiet Stillness Breaths", secs: 35, clip: "breathe", cam: "closeup", cue: "Step 3 of 3: Settle back into stillness for quiet, unhurried breaths, letting your jaw and hands soften completely." }
      ]
    },
    {
      id: "legs",
      title: "Lower Body & Leg Strength",
      duration: "2.5 min",
      desc: "Two gentle sets of shallow mini squats with standing breath recovery",
      steps: [
        { name: "Shallow Mini Squats (Set 1)", secs: 50, clip: "squat", cam: "full", cue: "Step 1 of 3: Start with slow, shallow mini squats. Keep your weight balanced in your heels and move within a comfortable range." },
        { name: "Standing Breath Recovery", secs: 45, clip: "breathe", cam: "closeup", cue: "Step 2 of 3: Pause standing tall and take slow, steady recovery breaths." },
        { name: "Shallow Mini Squats (Set 2)", secs: 55, clip: "squat", cam: "full", cue: "Step 3 of 3: One more gentle set of mini squats at your own pace, keeping your chest lifted and breath smooth." }
      ]
    }
  ];

  let activeClip = "idle";
  let cameraMode = "full";
  let isTvView = false;
  let activeRoutine = null;
  let stepIndex = 0;
  let stepRemaining = 0;
  let stepTimer = null;
  let lastReplyText = "Hi Leanne! I'm right here with you. Tap Start on any routine below, or ask me for any exercise or custom workout whenever you're ready.";
  let lastSourceLabel = "Coach Ready";

  function getCustomRoutines() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY_CUSTOM) || "[]");
    } catch (_) {
      return [];
    }
  }

  function saveCustomRoutine(routine) {
    const list = getCustomRoutines().filter((r) => r.title !== routine.title);
    list.unshift(routine);
    localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(list.slice(0, 6)));
  }

  function allRoutines() {
    return [...getCustomRoutines(), ...DEFAULT_ROUTINES];
  }

  function setCamera(mode, manual) {
    cameraMode = mode;
    const stage = document.getElementById("cv27-stage");
    const vid = document.getElementById("cv27-video");
    if (!stage || !vid) return;

    const isMobile = window.innerWidth < 640;
    if (mode === "closeup") {
      stage.style.height = isTvView ? "46vh" : isMobile ? "240px" : "300px";
      vid.style.objectFit = "cover";
      vid.style.objectPosition = "50% 14%";
      vid.style.transform = "scale(1.48)";
    } else if (mode === "jacket") {
      stage.style.height = isTvView ? "46vh" : isMobile ? "250px" : "310px";
      vid.style.objectFit = "cover";
      vid.style.objectPosition = "50% 22%";
      vid.style.transform = "scale(1.08)";
    } else {
      stage.style.height = isTvView ? "50vh" : isMobile ? "290px" : "360px";
      vid.style.objectFit = "contain";
      vid.style.objectPosition = "50% 50%";
      vid.style.transform = "scale(1)";
    }

    ["jacket", "closeup", "full"].forEach((id) => {
      const btn = document.getElementById("cv27-cam-" + id);
      if (!btn) return;
      const on = id === mode;
      btn.style.background = on ? "#ea580c" : "rgba(255,255,255,0.92)";
      btn.style.color = on ? "#ffffff" : "#1f2937";
    });
  }

  function switchClip(name) {
    const target = CLIPS[name] ? name : "idle";
    const vid = document.getElementById("cv27-video");
    if (!vid) return;
    if (activeClip === target && vid.getAttribute("data-clip") === target) {
      if (vid.paused) vid.play().catch(() => {});
      return;
    }
    activeClip = target;
    vid.setAttribute("data-clip", target);
    vid.src = CLIPS[target];
    vid.load();
    vid.play().catch(() => {});
  }

  function updateReplyBox(text, sourceLabel) {
    lastReplyText = text;
    if (sourceLabel) lastSourceLabel = sourceLabel;
    const textEl = document.getElementById("cv27-reply-text");
    const metaEl = document.getElementById("cv27-reply-meta");
    if (textEl) textEl.textContent = text;
    if (metaEl) {
      const vLabel = window.CoachVoice ? window.CoachVoice.getActiveVoiceLabel() : "English Female";
      metaEl.textContent = `${lastSourceLabel} • Voice: ${vLabel}`;
    }
  }

  function speakText(text, clipWhileSpeaking) {
    if (!window.CoachVoice) return;
    window.CoachVoice.speak(text, {
      onStart: () => {
        if (clipWhileSpeaking) switchClip(clipWhileSpeaking);
      },
      onEnd: () => {
        if (!activeRoutine) {
          switchClip("idle");
          setCamera("full", false);
        }
      }
    });
  }

  function stopRoutine(silent) {
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }
    activeRoutine = null;
    const badge = document.getElementById("cv27-step-badge");
    if (badge) badge.style.display = "none";
    switchClip("idle");
    setCamera("full", false);
    renderRoutines();
    if (!silent) {
      updateReplyBox("Routine paused whenever you need a breather. Tap Start anytime to jump back in.", "Coach Ready");
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function runRoutineStep() {
    if (!activeRoutine) return;
    const steps = activeRoutine.steps;
    if (stepIndex >= steps.length) {
      const finishedTitle = activeRoutine.title;
      stopRoutine(true);
      const doneMsg = `Wonderful job finishing ${finishedTitle}! Take a sip of water and enjoy how refreshed you feel.`;
      updateReplyBox(doneMsg, "Routine Complete");
      setCamera("closeup", false);
      speakText(doneMsg, "talk");
      return;
    }

    const step = steps[stepIndex];
    stepRemaining = step.secs;
    const badge = document.getElementById("cv27-step-badge");
    if (badge) {
      badge.style.display = "block";
      badge.textContent = `Step ${stepIndex + 1}/${steps.length} • ${step.name} • ${formatTime(stepRemaining)}`;
    }

    setCamera(step.cam || "full", false);
    switchClip(step.clip || "breathe");
    updateReplyBox(step.cue, `Guided: ${activeRoutine.title}`);
    speakText(step.cue, null);

    if (stepTimer) clearInterval(stepTimer);
    stepTimer = setInterval(() => {
      if (!activeRoutine) {
        clearInterval(stepTimer);
        return;
      }
      stepRemaining--;
      if (badge) {
        badge.textContent = `Step ${stepIndex + 1}/${steps.length} • ${step.name} • ${formatTime(Math.max(0, stepRemaining))}`;
      }
      if (stepRemaining <= 0) {
        clearInterval(stepTimer);
        stepIndex++;
        runRoutineStep();
      }
    }, 1000);
  }

  function startRoutine(routine) {
    if (!routine) return;
    if (window.CoachVoice) window.CoachVoice.stop();
    activeRoutine = routine;
    stepIndex = 0;
    renderRoutines();
    runRoutineStep();
  }

  function renderRoutines() {
    const wrap = document.getElementById("cv27-routines");
    if (!wrap) return;
    const list = allRoutines();
    wrap.innerHTML = list
      .map((r) => {
        const running = activeRoutine && activeRoutine.id === r.id;
        return `
          <div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:700;font-size:15px;color:#111827;">${r.title} <span style="font-weight:500;color:#6b7280;font-size:13px;">• ${r.duration}</span></div>
              <div style="font-size:13px;color:#4b5563;margin-top:2px;line-height:1.35;">${r.desc}</div>
            </div>
            <button data-rid="${r.id}" style="background:${running ? "#dc2626" : "#ea580c"};color:#fff;border:none;border-radius:999px;padding:8px 18px;font-weight:700;font-size:14px;cursor:pointer;flex-shrink:0;">
              ${running ? "Stop" : "Start"}
            </button>
          </div>
        `;
      })
      .join("");

    wrap.querySelectorAll("button[data-rid]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-rid");
        if (activeRoutine && activeRoutine.id === id) {
          stopRoutine(false);
        } else {
          const found = allRoutines().find((x) => x.id === id);
          if (found) startRoutine(found);
        }
      };
    });
  }

  function buildOfflineCustomRoutine(prompt) {
    const p = prompt.toLowerCase();
    if (p.includes("pushup") || p.includes("push-up") || p.includes("push up")) {
      return {
        id: "custom_" + Date.now(),
        title: "Guided Wall or Floor Push-Ups",
        duration: "2 min",
        desc: "Shoulder warm-up reaches, slow push-up sets & recovery breathing",
        steps: [
          { name: "Shoulder & Chest Prep", secs: 35, clip: "arms", cam: "full", cue: "Step 1 of 3: Start by reaching both arms wide and overhead to warm up your shoulders, chest, and upper back." },
          { name: "Guided Push-Up Set", secs: 50, clip: "arms", cam: "full", cue: "Step 2 of 3: Place your hands shoulder-width apart on a wall, sturdy counter, or floor mat. Keep your body straight, bend your elbows slowly to lower your chest, and press smoothly back up for eight to ten steady reps." },
          { name: "Recovery Breathwork", secs: 35, clip: "breathe", cam: "closeup", cue: "Step 3 of 3: Stand tall, shake out your arms, and take slow, steady breaths to let your heart rate settle." }
        ]
      };
    }
    return {
      id: "custom_" + Date.now(),
      title: "Custom 2.5-Min Guided Routine",
      duration: "2.5 min",
      desc: "Centering breaths, overhead arm reaches & gentle mini squats",
      steps: [
        { name: "Centering Warm-Up Breaths", secs: 45, clip: "breathe", cam: "closeup", cue: "Step 1 of 3: Let's start your custom routine with slow, deep breaths in through your nose and out through your mouth." },
        { name: "Full-Body Arm Reaches", secs: 50, clip: "arms", cam: "full", cue: "Step 2 of 3: Reach both arms smoothly overhead to lengthen your spine and open your shoulders." },
        { name: "Gentle Mini Squats", secs: 55, clip: "squat", cam: "full", cue: "Step 3 of 3: Finish with controlled, comfortable mini squats at your own pace, keeping your chest lifted." }
      ]
    };
  }

  async function askGemini(prompt) {
    const apiKey = (localStorage.getItem(STORAGE_KEY_API) || "").trim();
    if (!apiKey) return null;

    const models = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];
    const sysPrompt =
      "You are Coach Leanne, a warm, encouraging wellness coach. Keep replies concise (2 to 3 short spoken sentences), friendly, and practical. Never refuse gentle fitness or push-up questions; guide the user safely with clear form cues.";

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `${sysPrompt}\n\nUser: ${prompt}` }] }]
          })
        });
        if (!res.ok) continue;
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim()) {
          return { text: text.trim(), source: `Gemini AI (${model})` };
        }
      } catch (_) {}
    }
    return null;
  }

  async function handleUserMessage(rawText) {
    const text = (rawText || "").trim();
    if (!text) return;
    if (window.CoachVoice) window.CoachVoice.stop();

    const lower = text.toLowerCase();
    const wantsWorkout =
      lower.includes("routine") ||
      lower.includes("workout") ||
      lower.includes("pushup") ||
      lower.includes("push-up") ||
      lower.includes("push up") ||
      lower.includes("exercise") ||
      lower.includes("stretch") ||
      lower.includes("show me");

    if (wantsWorkout) {
      const custom = buildOfflineCustomRoutine(text);
      saveCustomRoutine(custom);
      renderRoutines();
      startRoutine(custom);
      return;
    }

    updateReplyBox("Thinking...", "Coach Leanne");
    setCamera("closeup", false);
    switchClip("talk");

    const ai = await askGemini(text);
    if (ai) {
      updateReplyBox(ai.text, ai.source);
      speakText(ai.text, "talk");
      return;
    }

    let reply = "I'm right here with you, Leanne. Take one slow breath in, relax your shoulders, and let me know if you'd like to start a quick guided stretch or push-up routine.";
    if (lower.includes("tired") || lower.includes("energy") || lower.includes("fatigue")) {
      reply = "When energy feels low, even sixty seconds of slow overhead arm reaches and deep breathing boosts circulation. Tap Start on the 3-Minute Energy Lift whenever you're ready.";
    } else if (lower.includes("water") || lower.includes("drink") || lower.includes("hydrat")) {
      reply = "Sipping a glass of cool water is one of the easiest resets for steady energy and joint comfort. Take a few sips right now, and I'll be ready when you are.";
    } else if (lower.includes("stress") || lower.includes("anxi") || lower.includes("calm") || lower.includes("sleep")) {
      reply = "Let's slow things down together. Breathe in gently for four seconds, exhale for six seconds, or tap Start on Calm and Reset Breathwork for guided pacing.";
    } else if (lower.includes("again") || lower.includes("repeat")) {
      const first = allRoutines()[0];
      if (first) {
        startRoutine(first);
        return;
      }
    }

    updateReplyBox(reply, "Offline Coach");
    speakText(reply, "talk");
  }

  function startMicInput() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const input = document.getElementById("cv27-input");
    if (!SR) {
      updateReplyBox("Voice dictation isn't supported in this browser, so type your question in the box above and tap Send.", "Coach Notice");
      return;
    }
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    updateReplyBox("Listening... speak your question or workout request now.", "Microphone Active");
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || "";
      if (input) input.value = transcript;
      if (transcript) handleUserMessage(transcript);
    };
    rec.onerror = () => {
      updateReplyBox("I didn't catch that—tap the microphone again or type your message above.", "Coach Ready");
    };
    rec.start();
  }

  function buildCoachUi(modal) {
    if (!modal || modal.getAttribute("data-cv27-built") === "1") return;
    modal.setAttribute("data-cv27-built", "1");

    const closeBtn = Array.from(modal.querySelectorAll("button")).find((b) => (b.textContent || "").trim() === "×" || (b.textContent || "").trim().toLowerCase() === "x");

    modal.style.maxWidth = "680px";
    modal.style.width = "95vw";
    modal.style.margin = "12px auto";
    modal.style.borderRadius = "22px";
    modal.style.overflow = "hidden";
    modal.style.background = "#f9fafb";
    modal.style.boxShadow = "0 20px 50px rgba(0,0,0,0.35)";
    modal.style.display = "flex";
    modal.style.flexDirection = "column";
    modal.style.maxHeight = "92vh";

    const savedKey = localStorage.getItem(STORAGE_KEY_API) || "";

    modal.innerHTML = `
      <div style="background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-shrink:0;">
        <div>
          <div style="font-weight:800;font-size:18px;line-height:1.2;">Leanne's Wellness Coach</div>
          <div style="font-size:12px;opacity:0.92;">Gentle Movement & Everyday Support</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button id="cv27-tv-btn" style="background:#fff;color:#ea580c;border:none;border-radius:999px;padding:6px 14px;font-weight:700;font-size:13px;cursor:pointer;">TV View</button>
          <button id="cv27-close-btn" style="background:rgba(255,255,255,0.22);color:#fff;border:none;border-radius:999px;width:32px;height:32px;font-weight:700;font-size:16px;cursor:pointer;">×</button>
        </div>
      </div>

      <div id="cv27-scroll" style="overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:12px;flex:1;">
        <div id="cv27-stage" style="position:relative;width:100%;height:320px;background:#e5e7eb;border-radius:16px;overflow:hidden;flex-shrink:0;">
          <video id="cv27-video" src="${CLIPS.idle}" data-clip="idle" autoplay loop muted playsinline webkit-playsinline style="width:100%;height:100%;object-fit:contain;display:block;transition:transform 0.25s ease;"></video>
          <div style="position:absolute;top:10px;left:10px;background:rgba(17,24,39,0.75);color:#fff;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;">
            <span style="color:#22c55e;">●</span> LIVE • Coach Ready
          </div>
          <div id="cv27-step-badge" style="display:none;position:absolute;top:10px;right:10px;background:rgba(17,24,39,0.85);color:#fff;font-size:12px;font-weight:700;padding:5px 11px;border-radius:999px;"></div>
          <div style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;gap:6px;background:rgba(17,24,39,0.35);padding:5px;border-radius:999px;">
            <button id="cv27-cam-jacket" style="border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12px;cursor:pointer;">Jacket</button>
            <button id="cv27-cam-closeup" style="border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12px;cursor:pointer;">Close-Up</button>
            <button id="cv27-cam-full" style="border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12px;cursor:pointer;">Full Body</button>
          </div>
        </div>

        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;gap:8px;align-items:center;">
            <input id="cv27-input" type="text" placeholder="Ask anything (e.g., 'Show me a pushup' or '3-min workout')..." style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:12px;padding:10px 12px;font-size:14px;outline:none;" />
            <button id="cv27-mic-btn" title="Speak" style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:12px;width:40px;height:40px;font-size:16px;cursor:pointer;flex-shrink:0;">🎤</button>
            <button id="cv27-send-btn" style="background:#ea580c;color:#fff;border:none;border-radius:12px;padding:10px 16px;font-weight:700;font-size:14px;cursor:pointer;flex-shrink:0;">Send</button>
          </div>
          <div style="background:#f9fafb;border-radius:12px;padding:10px 12px;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
            <div style="flex:1;min-width:0;">
              <div id="cv27-reply-text" style="font-size:14px;color:#1f2937;line-height:1.45;">${lastReplyText}</div>
              <div id="cv27-reply-meta" style="font-size:11px;color:#6b7280;margin-top:5px;">Coach Ready</div>
            </div>
            <button id="cv27-speak-btn" style="background:#fff;border:1px solid #d1d5db;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;color:#111827;cursor:pointer;flex-shrink:0;">🔊 Speak</button>
          </div>
        </div>

        <div style="font-size:12px;font-weight:800;letter-spacing:0.06em;color:#6b7280;text-transform:uppercase;padding:0 2px;">Guided Movement Routines</div>
        <div id="cv27-routines" style="display:flex;flex-direction:column;gap:8px;"></div>

        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-weight:700;font-size:14px;color:#111827;">Voice & AI Key Setup</span>
            <span style="font-size:12px;font-weight:700;color:#ea580c;">Instant English Ready</span>
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:#4b5563;margin-bottom:4px;">Coach Voice Mode</label>
            <select id="cv27-voice-select" style="width:100%;border:1px solid #d1d5db;border-radius:10px;padding:9px 10px;font-size:14px;background:#fff;color:#111827;"></select>
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:#4b5563;margin-bottom:4px;">Optional Gemini API Key (For Open-Ended Online Chat)</label>
            <div style="display:flex;gap:8px;">
              <input id="cv27-key-input" type="password" value="${savedKey}" placeholder="Paste Gemini API key..." style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:10px;padding:9px 10px;font-size:14px;" />
              <button id="cv27-key-save" style="background:#111827;color:#fff;border:none;border-radius:10px;padding:9px 16px;font-weight:700;font-size:13px;cursor:pointer;">Save</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("cv27-close-btn").onclick = () => {
      stopRoutine(true);
      if (window.CoachVoice) window.CoachVoice.stop();
      if (closeBtn) {
        closeBtn.click();
      } else {
        modal.style.display = "none";
      }
    };

    document.getElementById("cv27-tv-btn").onclick = () => {
      isTvView = !isTvView;
      document.getElementById("cv27-tv-btn").textContent = isTvView ? "Exit TV" : "TV View";
      modal.style.maxWidth = isTvView ? "96vw" : "680px";
      setCamera(cameraMode, false);
    };

    document.getElementById("cv27-cam-jacket").onclick = () => setCamera("jacket", true);
    document.getElementById("cv27-cam-closeup").onclick = () => setCamera("closeup", true);
    document.getElementById("cv27-cam-full").onclick = () => setCamera("full", true);

    const inputEl = document.getElementById("cv27-input");
    document.getElementById("cv27-send-btn").onclick = () => {
      const val = inputEl.value;
      inputEl.value = "";
      handleUserMessage(val);
    };
    inputEl.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const val = inputEl.value;
        inputEl.value = "";
        handleUserMessage(val);
      }
    };

    document.getElementById("cv27-mic-btn").onclick = startMicInput;
    document.getElementById("cv27-speak-btn").onclick = () => {
      speakText(lastReplyText, activeRoutine ? null : "talk");
    };

    document.getElementById("cv27-key-save").onclick = () => {
      const val = document.getElementById("cv27-key-input").value.trim();
      localStorage.setItem(STORAGE_KEY_API, val);
      updateReplyBox(val ? "API key saved! Online AI coaching is active whenever connected." : "API key cleared. Offline coaching is ready.", "Settings Saved");
    };

    if (window.CoachVoice && typeof window.CoachVoice.populateSelects === "function") {
      window.CoachVoice.populateSelects();
    }

    setCamera("full", false);
    renderRoutines();
    updateReplyBox(lastReplyText, "Coach Ready");
  }

  function scanForCoachModal() {
    const candidates = Array.from(document.querySelectorAll("div, section"));
    for (const el of candidates) {
      if (el.getAttribute("data-cv27-built") === "1") return;
      const txt = el.textContent || "";
      if (
        txt.includes("Leanne's Wellness Coach") &&
        (txt.includes("GUIDED MOVEMENT ROUTINES") || txt.includes("Voice & AI Key Setup")) &&
        el.offsetParent !== null &&
        el.clientHeight > 300
      ) {
        buildCoachUi(el);
        return;
      }
    }
  }

  const obs = new MutationObserver(() => scanForCoachModal());
  obs.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(scanForCoachModal, 600);
  scanForCoachModal();
})();
