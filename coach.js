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
      duration: "2.5 min",
      desc: "Slow belly breathing, overhead reaches, left & right side reaches & mini squats",
      steps: [
        { name: "Slow Belly Breathing", secs: 35, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 1 of 4: Begin with slow, steady belly breathing. Inhale gently through your nose for four counts, and exhale smoothly for six." },
        { name: "Overhead Arm Reaches", secs: 35, clip: "arms", cam: "full", tilt: 0, cue: "Step 2 of 4: Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides." },
        { name: "Reach Left & Right Side Stretch", secs: 45, clip: "arms", cam: "full", tilt: 5, cue: "Step 3 of 4: Reach up and gently lean to the left for a smooth side stretch, then flow softly over to the right side at an easy pace." },
        { name: "Shallow Mini Squats", secs: 35, clip: "squat", cam: "full", tilt: 0, cue: "Step 4 of 4: Finish with shallow, comfortable mini squats. Keep your chest tall and only dip as far as feels easy." }
      ]
    },
    {
      id: "energy",
      title: "3-Minute Energy Lift",
      duration: "3 min",
      desc: "Overhead sweeps, alternating left & right side reaches, mini squats & deep breaths",
      steps: [
        { name: "Overhead Arm Sweeps", secs: 45, clip: "arms", cam: "full", tilt: 0, cue: "Step 1 of 4: Reach both arms wide and overhead in a smooth, unhurried rhythm to open your chest and wake up your upper body." },
        { name: "Left & Right Side Reaches", secs: 45, clip: "arms", cam: "full", tilt: 6, cue: "Step 2 of 4: Extend one arm overhead and reach gently to the left, then switch sides and reach smoothly to the right." },
        { name: "Gentle Mini Squats", secs: 50, clip: "squat", cam: "full", tilt: 0, cue: "Step 3 of 4: Move into gentle mini squats. Press evenly through your heels and stand tall with each breath." },
        { name: "Deep Energizing Breaths", secs: 40, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 4 of 4: Stand tall with feet hip-width apart and take deep, energizing breaths to finish strong." }
      ]
    },
    {
      id: "calm",
      title: "Calm & Reset Breathwork",
      duration: "2.5 min",
      desc: "Paced 4-6 breathing, breath-synced arm raises & gentle left-right waist sway",
      steps: [
        { name: "Paced 4-6 Breathing", secs: 45, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 1 of 4: Let your shoulders drop away from your ears. Breathe in slowly for four seconds, and exhale softly for six." },
        { name: "Breath-Synced Arm Raises", secs: 35, clip: "arms", cam: "full", tilt: 0, cue: "Step 2 of 4: Match your breath to slow overhead arm raises. Inhale as your arms lift up, and exhale as they float down." },
        { name: "Gentle Left & Right Reach", secs: 35, clip: "arms", cam: "full", tilt: 4, cue: "Step 3 of 4: Reach softly toward the left and then toward the right, letting your ribs open and tension melt away." },
        { name: "Quiet Stillness Breaths", secs: 35, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 4 of 4: Settle back into stillness for quiet, unhurried breaths, letting your jaw and hands soften completely." }
      ]
    },
    {
      id: "hips_back",
      title: "Side Reach, Hip & Lower Back Ease",
      duration: "2.5 min",
      desc: "Left & right side reaches, gentle hip circles & supported mini squats",
      steps: [
        { name: "Reach Left & Right Side Openers", secs: 45, clip: "arms", cam: "full", tilt: 6, cue: "Step 1 of 3: Reach gently to the left side to lengthen your waist and lower back, then glide smoothly over to the right." },
        { name: "Slow Hip Circles & Sway", secs: 50, clip: "idle", cam: "full", tilt: 4, cue: "Step 2 of 3: Place your hands comfortably on your hips and trace slow, easy hip circles to loosen your lower back and pelvis." },
        { name: "Supported Mini Squats", secs: 55, clip: "squat", cam: "full", tilt: 0, cue: "Step 3 of 3: Finish with gentle, shallow mini squats to strengthen your hips and knees safely." }
      ]
    },
    {
      id: "legs",
      title: "Lower Body & Leg Strength",
      duration: "2.5 min",
      desc: "Two gentle sets of shallow mini squats with standing breath recovery",
      steps: [
        { name: "Shallow Mini Squats (Set 1)", secs: 50, clip: "squat", cam: "full", tilt: 0, cue: "Step 1 of 3: Start with slow, shallow mini squats. Keep your weight balanced in your heels and move within a comfortable range." },
        { name: "Standing Breath Recovery", secs: 45, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 2 of 3: Pause standing tall and take slow, steady recovery breaths." },
        { name: "Shallow Mini Squats (Set 2)", secs: 55, clip: "squat", cam: "full", tilt: 0, cue: "Step 3 of 3: One more gentle set of mini squats at your own pace, keeping your chest lifted and breath smooth." }
      ]
    }
  ];

  let activeClip = "idle";
  let cameraMode = "full";
  let currentTiltDeg = 0;
  let tiltTimer = null;
  let tiltDir = 1;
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
    localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(list.slice(0, 8)));
  }

  function allRoutines() {
    return [...getCustomRoutines(), ...DEFAULT_ROUTINES];
  }

  function applyVideoTransform(angleDeg) {
    const vid = document.getElementById("cv30-video");
    if (!vid) return;
    let baseScale = 1;
    if (cameraMode === "closeup") baseScale = 1.48;
    else if (cameraMode === "jacket") baseScale = 1.08;
    const rot = angleDeg ? ` rotate(${angleDeg}deg)` : "";
    vid.style.transform = `scale(${baseScale})${rot}`;
  }

  function setTiltMotion(maxDeg) {
    if (tiltTimer) {
      clearInterval(tiltTimer);
      tiltTimer = null;
    }
    currentTiltDeg = 0;
    applyVideoTransform(0);
    if (!maxDeg || maxDeg <= 0) return;

    tiltDir = 1;
    tiltTimer = setInterval(() => {
      currentTiltDeg += tiltDir * 0.45;
      if (currentTiltDeg >= maxDeg) {
        currentTiltDeg = maxDeg;
        tiltDir = -1;
      } else if (currentTiltDeg <= -maxDeg) {
        currentTiltDeg = -maxDeg;
        tiltDir = 1;
      }
      applyVideoTransform(currentTiltDeg.toFixed(2));
    }, 120);
  }

  function setCamera(mode) {
    cameraMode = mode;
    const stage = document.getElementById("cv30-stage");
    const vid = document.getElementById("cv30-video");
    if (!stage || !vid) return;

    const isMobile = window.innerWidth < 640;
    if (mode === "closeup") {
      stage.style.height = isTvView ? "46vh" : isMobile ? "225px" : "290px";
      vid.style.objectFit = "cover";
      vid.style.objectPosition = "50% 14%";
    } else if (mode === "jacket") {
      stage.style.height = isTvView ? "46vh" : isMobile ? "235px" : "300px";
      vid.style.objectFit = "cover";
      vid.style.objectPosition = "50% 22%";
    } else {
      stage.style.height = isTvView ? "50vh" : isMobile ? "255px" : "340px";
      vid.style.objectFit = "contain";
      vid.style.objectPosition = "50% 50%";
    }

    applyVideoTransform(currentTiltDeg);

    ["jacket", "closeup", "full"].forEach((id) => {
      const btn = document.getElementById("cv30-cam-" + id);
      if (!btn) return;
      const on = id === mode;
      btn.style.background = on ? "#ea580c" : "rgba(255,255,255,0.92)";
      btn.style.color = on ? "#ffffff" : "#1f2937";
    });
  }

  function switchClip(name) {
    const target = CLIPS[name] ? name : "idle";
    const vid = document.getElementById("cv30-video");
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
    const textEl = document.getElementById("cv30-reply-text");
    const metaEl = document.getElementById("cv30-reply-meta");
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
          setTiltMotion(0);
          setCamera("full");
        }
      }
    });
  }

  function stopRoutine(silent) {
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }
    setTiltMotion(0);
    activeRoutine = null;
    const badge = document.getElementById("cv30-step-badge");
    if (badge) badge.style.display = "none";
    switchClip("idle");
    setCamera("full");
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
      setCamera("closeup");
      speakText(doneMsg, "talk");
      return;
    }

    const step = steps[stepIndex];
    stepRemaining = step.secs;
    const badge = document.getElementById("cv30-step-badge");
    if (badge) {
      badge.style.display = "block";
      badge.textContent = `Step ${stepIndex + 1}/${steps.length} • ${step.name} • ${formatTime(stepRemaining)}`;
    }

    const scrollEl = document.getElementById("cv30-scroll");
    if (scrollEl) scrollEl.scrollTop = 0;

    setCamera(step.cam || "full");
    switchClip(step.clip || "breathe");
    setTiltMotion(step.tilt || 0);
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
    const wrap = document.getElementById("cv30-routines");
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
          { name: "Shoulder & Chest Prep", secs: 35, clip: "arms", cam: "full", tilt: 0, cue: "Step 1 of 3: Start by reaching both arms wide and overhead to warm up your shoulders, chest, and upper back." },
          { name: "Guided Push-Up Set", secs: 50, clip: "arms", cam: "full", tilt: 0, cue: "Step 2 of 3: Place your hands shoulder-width apart on a wall, sturdy counter, or floor mat. Keep your body straight, bend your elbows slowly to lower your chest, and press smoothly back up for eight to ten steady reps." },
          { name: "Recovery Breathwork", secs: 35, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 3 of 3: Stand tall, shake out your arms, and take slow, steady breaths to let your heart rate settle." }
        ]
      };
    }
    if (p.includes("plank") || p.includes("core") || p.includes("abs") || p.includes("stomach")) {
      return {
        id: "custom_" + Date.now(),
        title: "Guided Gentle Core & Plank Routine",
        duration: "2 min",
        desc: "Side waist reaches, counter or mat plank hold & recovery breaths",
        steps: [
          { name: "Standing Side Core Reaches", secs: 40, clip: "arms", cam: "full", tilt: 5, cue: "Step 1 of 3: Reach overhead and lean gently left and right to wake up your core and obliques." },
          { name: "Guided Plank Hold", secs: 45, clip: "idle", cam: "full", tilt: 0, cue: "Step 2 of 3: Rest your forearms or hands on a sturdy counter or floor mat, step your feet back into a straight line, pull your belly button gently inward, and hold steady while breathing smoothly." },
          { name: "Deep Core Recovery Breaths", secs: 35, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 3 of 3: Stand up tall and take slow, relaxing breaths to finish strong." }
        ]
      };
    }
    if (p.includes("lunge") || p.includes("glute") || p.includes("thigh") || p.includes("leg") || p.includes("knee")) {
      return {
        id: "custom_" + Date.now(),
        title: "Guided Lower Body & Lunge Flow",
        duration: "2.5 min",
        desc: "Hip circles, gentle shallow squats or step-back lunges & breath recovery",
        steps: [
          { name: "Warm-Up Hip Circles", secs: 40, clip: "idle", cam: "full", tilt: 4, cue: "Step 1 of 3: Trace slow, easy hip circles in both directions to warm up your hips and knees." },
          { name: "Shallow Squats or Step-Back Lunges", secs: 60, clip: "squat", cam: "full", tilt: 0, cue: "Step 2 of 3: Perform slow shallow mini squats, or step one foot gently back into a comfortable shallow lunge, alternating legs at an easy pace." },
          { name: "Standing Breath Recovery", secs: 50, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 3 of 3: Stand tall and take slow, steady breaths to let your legs recover." }
        ]
      };
    }
    if (p.includes("neck") || p.includes("shoulder") || p.includes("upper") || p.includes("arm")) {
      return {
        id: "custom_" + Date.now(),
        title: "Guided Neck, Shoulder & Arm Release",
        duration: "2 min",
        desc: "Slow overhead reaches, left-right side stretches & shoulder-melting breaths",
        steps: [
          { name: "Slow Overhead Arm Sweeps", secs: 40, clip: "arms", cam: "full", tilt: 0, cue: "Step 1 of 3: Sweep both arms smoothly overhead as you inhale, then lower them slowly to release shoulder tension." },
          { name: "Left & Right Side Stretches", secs: 45, clip: "arms", cam: "full", tilt: 6, cue: "Step 2 of 3: Reach gently to the left and then to the right to lengthen your neck, upper back, and sides." },
          { name: "Shoulder-Drop Breathwork", secs: 35, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 3 of 3: Let your shoulders drop heavy away from your ears as you take four slow, calming breaths." }
        ]
      };
    }
    if (p.includes("side") || p.includes("left") || p.includes("right") || p.includes("hip") || p.includes("back")) {
      return {
        id: "custom_" + Date.now(),
        title: "Custom Left & Right Reach + Hip Flow",
        duration: "2 min",
        desc: "Left & right side stretches, slow hip circles & supported mini squats",
        steps: [
          { name: "Reach Left & Right Side Stretch", secs: 40, clip: "arms", cam: "full", tilt: 6, cue: "Step 1 of 3: Reach up and lean gently to the left side for an easy waist stretch, then flow smoothly over to the right." },
          { name: "Slow Hip Circles", secs: 40, clip: "idle", cam: "full", tilt: 4, cue: "Step 2 of 3: Rest your hands on your hips and make slow, gentle hip circles to release lower back stiffness." },
          { name: "Gentle Mini Squats", secs: 40, clip: "squat", cam: "full", tilt: 0, cue: "Step 3 of 3: Finish with comfortable mini squats, keeping your chest tall and breathing steadily." }
        ]
      };
    }
    return {
      id: "custom_" + Date.now(),
      title: "Custom 2.5-Min Guided Routine",
      duration: "2.5 min",
      desc: "Centering breaths, left & right overhead reaches & gentle mini squats",
      steps: [
        { name: "Centering Warm-Up Breaths", secs: 45, clip: "breathe", cam: "closeup", tilt: 0, cue: "Step 1 of 3: Let's start your custom routine with slow, deep breaths in through your nose and out through your mouth." },
        { name: "Overhead & Left-Right Reaches", secs: 50, clip: "arms", cam: "full", tilt: 5, cue: "Step 2 of 3: Reach both arms overhead, then lean gently to the left and right to lengthen your spine and shoulders." },
        { name: "Gentle Mini Squats", secs: 55, clip: "squat", cam: "full", tilt: 0, cue: "Step 3 of 3: Finish with controlled, comfortable mini squats at your own pace, keeping your chest lifted." }
      ]
    };
  }

  async function buildGeminiCustomRoutine(prompt) {
    const apiKey = (localStorage.getItem(STORAGE_KEY_API) || "").trim();
    if (!apiKey) return null;

    const models = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];
    const schemaInstruction =
      'You are Coach Leanne. The user wants a guided exercise or workout routine. Respond ONLY with valid JSON (no markdown fences) in this exact format: {"title":"Short Routine Title","duration":"2 min","desc":"Brief summary","steps":[{"name":"Step Name","secs":40,"clip":"arms","cam":"full","tilt":0,"cue":"Step 1 of 3: Warm spoken coaching instruction for this move."}]}. Valid values for clip are ONLY "arms", "squat", "breathe", or "idle". Valid values for cam are "full" or "closeup". Set tilt to 5 for left/right side reaches or hip circles, otherwise 0. Create 3 steps (35-50 secs each). Never refuse any exercise like pushups, planks, or lunges—guide wall/counter or floor variations warmly.';

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `${schemaInstruction}\n\nUser request: ${prompt}` }] }]
          })
        });
        if (!res.ok) continue;
        const data = await res.json();
        let raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        raw = raw.replace(/```json|```/gi, "").trim();
        const parsed = JSON.parse(raw);
        if (parsed && parsed.title && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
          const validClips = ["arms", "squat", "breathe", "idle"];
          return {
            id: "custom_" + Date.now(),
            title: String(parsed.title).slice(0, 60),
            duration: String(parsed.duration || "2 min").slice(0, 15),
            desc: String(parsed.desc || "Custom guided movement routine").slice(0, 110),
            steps: parsed.steps.slice(0, 5).map((st, idx) => ({
              name: String(st.name || `Step ${idx + 1}`).slice(0, 45),
              secs: Math.min(Math.max(Number(st.secs) || 40, 20), 90),
              clip: validClips.includes(st.clip) ? st.clip : "arms",
              cam: st.cam === "closeup" ? "closeup" : "full",
              tilt: Number(st.tilt) > 0 ? 5 : 0,
              cue: String(st.cue || `Step ${idx + 1}: Move gently and breathe smoothly.`)
            }))
          };
        }
      } catch (_) {}
    }
    return null;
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
      lower.includes("plank") ||
      lower.includes("lunge") ||
      lower.includes("squat") ||
      lower.includes("exercise") ||
      lower.includes("stretch") ||
      lower.includes("reach") ||
      lower.includes("hip") ||
      lower.includes("shoulder") ||
      lower.includes("neck") ||
      lower.includes("core") ||
      lower.includes("yoga") ||
      lower.includes("guide me") ||
      lower.includes("how do i do") ||
      lower.includes("show me");

    if (wantsWorkout) {
      updateReplyBox("Building your guided routine right now...", "Coach Leanne");
      setCamera("closeup");
      switchClip("talk");
      const aiRoutine = await buildGeminiCustomRoutine(text);
      const custom = aiRoutine || buildOfflineCustomRoutine(text);
      saveCustomRoutine(custom);
      renderRoutines();
      startRoutine(custom);
      return;
    }

    updateReplyBox("Thinking...", "Coach Leanne");
    setCamera("closeup");
    switchClip("talk");

    const ai = await askGemini(text);
    if (ai) {
      updateReplyBox(ai.text, ai.source);
      speakText(ai.text, "talk");
      return;
    }

    let reply = "I'm right here with you, Leanne. Take one slow breath in, relax your shoulders, and let me know if you'd like to start a quick guided stretch, push-up, or side-reach routine.";
    if (lower.includes("tired") || lower.includes("energy") || lower.includes("fatigue")) {
      reply = "When energy feels low, even sixty seconds of slow overhead and left-to-right side reaches with deep breathing boosts circulation. Tap Start on the 3-Minute Energy Lift whenever you're ready.";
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
    const input = document.getElementById("cv30-input");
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
    if (!modal || modal.getAttribute("data-cv30-built") === "1") return;
    modal.setAttribute("data-cv30-built", "1");

    const closeBtn = Array.from(modal.querySelectorAll("button")).find((b) => (b.textContent || "").trim() === "×" || (b.textContent || "").trim().toLowerCase() === "x");

    modal.style.maxWidth = "680px";
    modal.style.width = "95vw";
    modal.style.margin = "8px auto";
    modal.style.borderRadius = "22px";
    modal.style.overflow = "hidden";
    modal.style.background = "#f9fafb";
    modal.style.boxShadow = "0 20px 50px rgba(0,0,0,0.35)";
    modal.style.display = "flex";
    modal.style.flexDirection = "column";
    modal.style.maxHeight = "93vh";

    const savedKey = localStorage.getItem(STORAGE_KEY_API) || "";

    modal.innerHTML = `
      <div style="background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-shrink:0;">
        <div>
          <div style="font-weight:800;font-size:17px;line-height:1.2;">Leanne's Wellness Coach</div>
          <div style="font-size:12px;opacity:0.92;">Gentle Movement & Everyday Support</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button id="cv30-tv-btn" style="background:#fff;color:#ea580c;border:none;border-radius:999px;padding:6px 14px;font-weight:700;font-size:13px;cursor:pointer;">TV View</button>
          <button id="cv30-close-btn" style="background:rgba(255,255,255,0.22);color:#fff;border:none;border-radius:999px;width:32px;height:32px;font-weight:700;font-size:16px;cursor:pointer;">×</button>
        </div>
      </div>

      <div id="cv30-scroll" style="overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;flex:1;">
        <div id="cv30-stage" style="position:relative;width:100%;height:255px;background:#e5e7eb;border-radius:16px;overflow:hidden;flex-shrink:0;">
          <video id="cv30-video" src="${CLIPS.idle}" data-clip="idle" autoplay loop muted playsinline webkit-playsinline style="width:100%;height:100%;object-fit:contain;display:block;transition:transform 0.2s ease;"></video>
          <div style="position:absolute;top:10px;left:10px;background:rgba(17,24,39,0.75);color:#fff;font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;">
            <span style="color:#22c55e;">●</span> LIVE • Coach Ready
          </div>
          <div id="cv30-step-badge" style="display:none;position:absolute;top:10px;right:10px;background:rgba(17,24,39,0.85);color:#fff;font-size:12px;font-weight:700;padding:5px 11px;border-radius:999px;"></div>
          <div style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;gap:6px;background:rgba(17,24,39,0.35);padding:5px;border-radius:999px;">
            <button id="cv30-cam-jacket" style="border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12px;cursor:pointer;">Jacket</button>
            <button id="cv30-cam-closeup" style="border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12px;cursor:pointer;">Close-Up</button>
            <button id="cv30-cam-full" style="border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12px;cursor:pointer;">Full Body</button>
          </div>
        </div>

        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:11px;display:flex;flex-direction:column;gap:9px;flex-shrink:0;">
          <div style="display:flex;gap:8px;align-items:center;">
            <input id="cv30-input" type="text" placeholder="Ask anything (e.g., 'Guide me through pushups' or 'Plank')..." style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:12px;padding:9px 12px;font-size:14px;outline:none;" />
            <button id="cv30-mic-btn" title="Speak" style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:12px;width:38px;height:38px;font-size:16px;cursor:pointer;flex-shrink:0;">🎤</button>
            <button id="cv30-send-btn" style="background:#ea580c;color:#fff;border:none;border-radius:12px;padding:9px 15px;font-weight:700;font-size:14px;cursor:pointer;flex-shrink:0;">Send</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="cv30-chip" data-q="Guide me through pushups" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;">💪 Guided Push-Ups</button>
            <button class="cv30-chip" data-q="Reach left and right stretch" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;">🙆 Left & Right Reach</button>
            <button class="cv30-chip" data-q="Guide me through a gentle plank" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;">🧘 Gentle Plank</button>
            <button class="cv30-chip" data-q="Neck and shoulder release" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;">✨ Neck & Shoulders</button>
          </div>
          <div style="background:#f9fafb;border-radius:12px;padding:9px 11px;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
            <div style="flex:1;min-width:0;">
              <div id="cv30-reply-text" style="font-size:13.5px;color:#1f2937;line-height:1.42;">${lastReplyText}</div>
              <div id="cv30-reply-meta" style="font-size:11px;color:#6b7280;margin-top:4px;">Coach Ready</div>
            </div>
            <button id="cv30-speak-btn" style="background:#fff;border:1px solid #d1d5db;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;color:#111827;cursor:pointer;flex-shrink:0;">🔊 Speak</button>
          </div>
        </div>

        <div style="font-size:12px;font-weight:800;letter-spacing:0.06em;color:#6b7280;text-transform:uppercase;padding:0 2px;">Guided Movement Routines</div>
        <div id="cv30-routines" style="display:flex;flex-direction:column;gap:8px;"></div>

        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-weight:700;font-size:14px;color:#111827;">Voice & AI Key Setup</span>
            <span style="font-size:12px;font-weight:700;color:#ea580c;">Instant English Ready</span>
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:#4b5563;margin-bottom:4px;">Coach Voice Mode</label>
            <select id="cv30-voice-select" style="width:100%;border:1px solid #d1d5db;border-radius:10px;padding:9px 10px;font-size:14px;background:#fff;color:#111827;"></select>
          </div>
          <div>
            <label style="display:block;font-size:12px;font-weight:600;color:#4b5563;margin-bottom:4px;">Optional Gemini API Key (For Open-Ended Online Chat)</label>
            <div style="display:flex;gap:8px;">
              <input id="cv30-key-input" type="password" value="${savedKey}" placeholder="Paste Gemini API key..." style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:10px;padding:9px 10px;font-size:14px;" />
              <button id="cv30-key-save" style="background:#111827;color:#fff;border:none;border-radius:10px;padding:9px 16px;font-weight:700;font-size:13px;cursor:pointer;">Save</button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById("cv30-close-btn").onclick = () => {
      stopRoutine(true);
      if (window.CoachVoice) window.CoachVoice.stop();
      if (closeBtn) {
        closeBtn.click();
      } else {
        modal.style.display = "none";
      }
    };

    document.getElementById("cv30-tv-btn").onclick = () => {
      isTvView = !isTvView;
      document.getElementById("cv30-tv-btn").textContent = isTvView ? "Exit TV" : "TV View";
      modal.style.maxWidth = isTvView ? "96vw" : "680px";
      setCamera(cameraMode);
    };

    document.getElementById("cv30-cam-jacket").onclick = () => setCamera("jacket");
    document.getElementById("cv30-cam-closeup").onclick = () => setCamera("closeup");
    document.getElementById("cv30-cam-full").onclick = () => setCamera("full");

    const inputEl = document.getElementById("cv30-input");
    document.getElementById("cv30-send-btn").onclick = () => {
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

    modal.querySelectorAll(".cv30-chip").forEach((chip) => {
      chip.onclick = () => handleUserMessage(chip.getAttribute("data-q") || "");
    });

    document.getElementById("cv30-mic-btn").onclick = startMicInput;
    document.getElementById("cv30-speak-btn").onclick = () => {
      speakText(lastReplyText, activeRoutine ? null : "talk");
    };

    document.getElementById("cv30-key-save").onclick = () => {
      const val = document.getElementById("cv30-key-input").value.trim();
      localStorage.setItem(STORAGE_KEY_API, val);
      updateReplyBox(val ? "API key saved! Online AI coaching is active whenever connected." : "API key cleared. Offline coaching is ready.", "Settings Saved");
    };

    if (window.CoachVoice && typeof window.CoachVoice.populateSelects === "function") {
      window.CoachVoice.populateSelects();
    }

    setCamera("full");
    renderRoutines();
    updateReplyBox(lastReplyText, "Coach Ready");
    const scrollEl = document.getElementById("cv30-scroll");
    if (scrollEl) scrollEl.scrollTop = 0;
  }

  function scanForCoachModal() {
    const candidates = Array.from(document.querySelectorAll("div, section"));
    for (const el of candidates) {
      if (el.getAttribute("data-cv30-built") === "1") return;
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
