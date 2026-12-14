(function () {
  "use strict";

  const ASSETS = {
    portrait: "coach-avatar-hd.png",
    listen: "coach-listen.png",
    calm: "coach-calm.png",
    fullBase: "coach-full.png",
    talkVideo: "coach-talk.mp4",
    videos: {
      idle: "coach-idle.mp4",
      arms: "coach-arms.mp4",
      squat: "coach-squat.mp4",
      breathe: "coach-breathe.mp4"
    },
    poses: {
      arms: "coach-pose-arms.png",
      sidebend: "coach-pose-sidebend.png",
      squat: "coach-pose-squat.png",
      breathe: "coach-pose-breathe.png"
    }
  };

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const state = {
    viewMode: "meet",
    speaking: false,
    listening: false,
    expression: "default",
    tvMode: false,
    activePose: null,
    routineActive: false,
    routinePaused: false,
    greeted: false,
    availableVideos: {},
    currentVideoKey: ""
  };

  let overlayEl = null;
  let cardEl = null;
  let stageEl = null;
  let portraitImg = null;
  let fullImg = null;
  let poseImg = null;
  let talkVideo = null;
  let fullVideo = null;
  let greetBtn = null;
  let liveLabelEl = null;
  let timerPillEl = null;
  let progressBarEl = null;
  let eqBars = [];
  let silenceTimer = null;
  let timerObserver = null;

  function probeVideos() {
    Object.keys(ASSETS.videos).forEach((key) => {
      const src = ASSETS.videos[key];
      fetch(src, { method: "HEAD" })
        .then((res) => {
          state.availableVideos[key] = !!(res && res.ok);
          if (state.availableVideos[key] && state.viewMode === "full") {
            syncFullMedia();
          }
        })
        .catch(() => {
          state.availableVideos[key] = false;
        });
    });
  }

  function injectStyles() {
    if (document.getElementById("coach-ui-live-styles")) return;
    const style = document.createElement("style");
    style.id = "coach-ui-live-styles";
    style.textContent = `
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(18, 22, 28, 0.56);
        backdrop-filter: blur(4px);
        z-index: 99990;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
        box-sizing: border-box;
      }
      #coach-drawer-overlay.is-open {
        display: flex;
      }
      #coach-drawer-card {
        width: 100%;
        max-width: 580px;
        max-height: 92vh;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.28);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #coach-drawer-card.is-tv {
        max-width: 96vw;
        max-height: 96vh;
      }
      .coach-topbar {
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      }
      .coach-topbar-title {
        font-size: 16px;
        font-weight: 800;
        line-height: 1.2;
      }
      .coach-topbar-sub {
        font-size: 11.5px;
        opacity: 0.92;
      }
      .coach-topbar-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .coach-pill-btn {
        border: 1px solid rgba(255, 255, 255, 0.45);
        background: rgba(255, 255, 255, 0.16);
        color: #ffffff;
        border-radius: 999px;
        padding: 6px 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .coach-pill-btn.is-active {
        background: #ffffff;
        color: #ea580c;
        border-color: #ffffff;
      }
      .coach-close-btn {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #coach-stage {
        position: relative;
        width: 100%;
        height: 256px;
        background: radial-gradient(circle at 50% 42%, #f4f1ec 0%, #e4dfd7 68%, #d6cfc5 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 1px solid #ece7df;
      }
      #coach-drawer-card.is-tv #coach-stage {
        height: 54vh;
      }
      .coach-stage-media {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        transition: opacity 0.45s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        user-select: none;
      }
      /* Subtle scale on full-body video to crop bottom-right corner cleanly */
      #coach-full-video {
        transform: scale(1.07);
        transform-origin: center center;
      }
      .coach-hud-top {
        position: absolute;
        top: 10px;
        left: 12px;
        right: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        z-index: 12;
        pointer-events: none;
      }
      .coach-live-badge {
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(6px);
        color: #1f2937;
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 11.5px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.08);
      }
      .coach-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #16a34a;
        box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.2);
      }
      .coach-eq {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 11px;
      }
      .coach-eq span {
        width: 2.5px;
        height: 4px;
        background: #16a34a;
        border-radius: 2px;
        transition: height 0.1s ease;
      }
      .coach-timer-hud {
        background: rgba(17, 24, 39, 0.84);
        color: #ffffff;
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.02em;
        display: none;
        align-items: center;
        gap: 6px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
      }
      .coach-timer-hud.is-visible {
        display: inline-flex;
      }
      #coach-greet-btn {
        position: absolute;
        bottom: 46px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 16;
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        border: 2px solid #ffffff;
        border-radius: 999px;
        padding: 9px 18px;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 8px 22px rgba(234, 88, 12, 0.38);
        white-space: nowrap;
        transition: transform 0.16s ease, opacity 0.25s ease;
      }
      #coach-greet-btn:hover {
        transform: translateX(-50%) scale(1.03);
      }
      #coach-greet-btn.is-hidden {
        opacity: 0;
        pointer-events: none;
      }
      .coach-view-switcher {
        position: absolute;
        bottom: 10px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 14;
        display: inline-flex;
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(6px);
        padding: 3px;
        border-radius: 999px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
        gap: 2px;
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #374151;
        font-size: 11.5px;
        font-weight: 700;
        padding: 5px 12px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .coach-view-btn.is-active {
        background: #ea580c;
        color: #ffffff;
      }
      .coach-progress-track {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 4px;
        background: rgba(0, 0, 0, 0.12);
        z-index: 15;
      }
      #coach-progress-fill {
        width: 0%;
        height: 100%;
        background: linear-gradient(90deg, #f97316, #16a34a);
        transition: width 0.35s linear;
      }
      #coach-body {
        padding: 14px 16px 18px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
        flex: 1;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById("coach-drawer-overlay")) {
      overlayEl = document.getElementById("coach-drawer-overlay");
      cardEl = document.getElementById("coach-drawer-card");
      return;
    }

    injectStyles();

    overlayEl = document.createElement("div");
    overlayEl.id = "coach-drawer-overlay";
    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl) {
        closeDrawer();
      }
    });

    cardEl = document.createElement("div");
    cardEl.id = "coach-drawer-card";
    cardEl.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    cardEl.innerHTML = `
      <div class="coach-topbar">
        <div>
          <div class="coach-topbar-title">Leanne's Wellness Coach</div>
          <div class="coach-topbar-sub">Guided Movement &amp; Gentle Check-Ins</div>
        </div>
        <div class="coach-topbar-actions">
          <button type="button" id="coach-tv-btn" class="coach-pill-btn">TV View</button>
          <button type="button" id="coach-close-btn" class="coach-close-btn" aria-label="Close">✕</button>
        </div>
      </div>

      <div id="coach-stage">
        <img id="coach-portrait-img" class="coach-stage-media" src="${ASSETS.portrait}" alt="Wellness Coach" />
        <video id="coach-talk-video" class="coach-stage-media" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto" style="opacity:0;"></video>
        <img id="coach-full-img" class="coach-stage-media" src="${ASSETS.fullBase}" alt="Full Body Coach" style="opacity:0;" />
        <img id="coach-pose-img" class="coach-stage-media" src="${ASSETS.poses.arms}" alt="Exercise Form" style="opacity:0;" />
        <video id="coach-full-video" class="coach-stage-media" muted playsinline loop preload="auto" style="opacity:0;"></video>

        <div class="coach-hud-top">
          <div class="coach-live-badge">
            <span class="coach-live-dot"></span>
            <span id="coach-live-text">LIVE • Coach Ready</span>
            <span class="coach-eq" aria-hidden="true"><span></span><span></span><span></span><span></span></span>
          </div>
          <div id="coach-timer-hud" class="coach-timer-hud">35s • HOLD STEADY</div>
        </div>

        <button type="button" id="coach-greet-btn">👋 Tap to Hear Greeting</button>

        <div class="coach-view-switcher" role="group" aria-label="Camera View">
          <button type="button" class="coach-view-btn is-active" data-view="meet">Jacket</button>
          <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
          <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
        </div>

        <div class="coach-progress-track">
          <div id="coach-progress-fill"></div>
        </div>
      </div>

      <div id="coach-body">
        <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:14px;padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:12.5px;font-weight:800;color:#1f2937;">Ask Coach or Log by Voice</span>
            <button type="button" id="coach-voice-toggle" style="border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:700;color:#374151;cursor:pointer;">Voice &amp; Key ▾</button>
          </div>
          <div style="display:flex;gap:6px;">
            <input id="coach-ask-input" type="text" placeholder="Ask about energy, stretches, hydration, or how you feel..." style="flex:1;border:1px solid #d1d5db;border-radius:10px;padding:8px 11px;font-size:13px;" />
            <button type="button" id="coach-ask-mic" title="Voice Input" style="border:1px solid #d1d5db;background:#fff;border-radius:10px;padding:0 11px;cursor:pointer;font-size:14px;">🎤</button>
            <button type="button" id="coach-ask-send" style="border:none;background:#ea580c;color:#fff;border-radius:10px;padding:0 14px;font-size:13px;font-weight:700;cursor:pointer;">Send</button>
          </div>
          <div id="coach-reply-box" style="margin-top:8px;font-size:13px;line-height:1.45;color:#1f2937;background:#fff;border:1px solid #f3f4f6;border-radius:10px;padding:9px 11px;">
            I'm right here with you, Leanne. Tap a routine below or ask me anything anytime.
          </div>
          <div id="coach-voice-panel" style="display:none;margin-top:10px;padding-top:10px;border-top:1px solid #e5e7eb;">
            <div id="family-voice-picker-mount"></div>
            <div id="family-voice-picker"></div>
            <div id="coach-fallback-keys"></div>
          </div>
        </div>

        <div id="coach-active-step-card" style="display:none;background:#fff7ed;border:1px solid #fed7aa;border-radius:14px;padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span id="coach-step-badge" style="font-size:11px;font-weight:800;color:#c2410c;text-transform:uppercase;">ROUTINE</span>
            <span id="coach-step-timer" style="font-size:13px;font-weight:800;color:#ea580c;background:#fff;padding:2px 9px;border-radius:999px;border:1px solid #fed7aa;">35s</span>
          </div>
          <div id="coach-step-title" style="font-size:15px;font-weight:800;color:#1f2937;margin-bottom:3px;"></div>
          <div id="coach-step-desc" style="font-size:12.5px;color:#4b5563;line-height:1.4;margin-bottom:10px;"></div>
          <div style="display:flex;gap:8px;">
            <button type="button" id="coach-step-pause" style="flex:1;border:1px solid #d1d5db;background:#fff;border-radius:10px;padding:7px;font-size:12.5px;font-weight:700;cursor:pointer;">Pause</button>
            <button type="button" id="coach-step-next" style="flex:1;border:none;background:#ea580c;color:#fff;border-radius:10px;padding:7px;font-size:12.5px;font-weight:700;cursor:pointer;">Next Step</button>
            <button type="button" id="coach-step-stop" style="border:none;background:#16a34a;color:#fff;border-radius:10px;padding:7px 12px;font-size:12.5px;font-weight:700;cursor:pointer;">Done</button>
          </div>
        </div>

        <div>
          <div style="font-size:13px;font-weight:800;color:#1f2937;margin-bottom:8px;">Guided Movement Routines</div>
          <div id="coach-routines-list" style="display:grid;grid-template-columns:1fr;gap:8px;"></div>
        </div>
      </div>
    `;

    overlayEl.appendChild(cardEl);
    document.body.appendChild(overlayEl);

    stageEl = document.getElementById("coach-stage");
    portraitImg = document.getElementById("coach-portrait-img");
    fullImg = document.getElementById("coach-full-img");
    poseImg = document.getElementById("coach-pose-img");
    talkVideo = document.getElementById("coach-talk-video");
    fullVideo = document.getElementById("coach-full-video");
    greetBtn = document.getElementById("coach-greet-btn");
    liveLabelEl = document.getElementById("coach-live-text");
    timerPillEl = document.getElementById("coach-timer-hud");
    progressBarEl = document.getElementById("coach-progress-fill");
    eqBars = Array.from(cardEl.querySelectorAll(".coach-eq span"));

    document.getElementById("coach-close-btn").addEventListener("click", closeDrawer);

    document.getElementById("coach-tv-btn").addEventListener("click", () => {
      setTvMode(!state.tvMode);
    });

    const voiceToggle = document.getElementById("coach-voice-toggle");
    const voicePanel = document.getElementById("coach-voice-panel");
    voiceToggle.addEventListener("click", () => {
      const open = voicePanel.style.display === "none";
      voicePanel.style.display = open ? "block" : "none";
      voiceToggle.textContent = open ? "Hide ▲" : "Voice & Key ▾";
      if (open && window.FamilyVoice && typeof window.FamilyVoice.mountPicker === "function") {
        const mount = document.getElementById("family-voice-picker-mount");
        if (mount && !mount.hasChildNodes()) {
          window.FamilyVoice.mountPicker(mount);
        }
      }
    });

    cardEl.querySelectorAll(".coach-view-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setViewMode(btn.getAttribute("data-view"));
      });
    });

    greetBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      greetOnOpen();
    });

    startTimerSyncObserver();
    bindVoiceListeners();
    applyViewVisuals();
  }

  function bindVoiceListeners() {
    if (!window.FamilyVoice) return;
    if (typeof window.FamilyVoice.addLevelListener === "function") {
      window.FamilyVoice.addLevelListener((lvl) => setAudioLevel(lvl));
    }
    if (typeof window.FamilyVoice.addSpeakingListener === "function") {
      window.FamilyVoice.addSpeakingListener((isSpk) => setSpeaking(isSpk));
    }
  }

  function startTimerSyncObserver() {
    if (timerObserver) timerObserver.disconnect();
    const stepTimerEl = document.getElementById("coach-step-timer");
    if (!stepTimerEl) return;

    let maxSeen = 35;
    timerObserver = new MutationObserver(() => {
      const text = (stepTimerEl.textContent || "").trim();
      const match = text.match(/(\d+)/);
      if (match) {
        const rem = parseInt(match[1], 10);
        if (rem > maxSeen || !state.routineActive) maxSeen = Math.max(rem, 1);
        state.routineActive = true;
        if (timerPillEl) {
          timerPillEl.textContent = `${rem}s • ${state.routinePaused ? "PAUSED" : "HOLD STEADY"}`;
          timerPillEl.classList.add("is-visible");
        }
        if (progressBarEl && maxSeen > 0) {
          const pct = Math.min(100, Math.max(0, ((maxSeen - rem) / maxSeen) * 100));
          progressBarEl.style.width = `${pct}%`;
        }
      }
    });
    timerObserver.observe(stepTimerEl, { childList: true, characterData: true, subtree: true });
  }

  function resolvePoseKey(stepOrKey) {
    const raw = typeof stepOrKey === "string"
      ? stepOrKey
      : `${stepOrKey?.pose || ""} ${stepOrKey?.title || ""} ${stepOrKey?.desc || ""}`;
    const s = raw.toLowerCase();
    if (/squat|chair|knee|balance|calf|heel|leg|march/.test(s)) return "squat";
    if (/breath|calm|relax|neck|heart|belly|wind|evening/.test(s)) return "breathe";
    if (/side|twist|bend/.test(s)) return "sidebend";
    return "arms";
  }

  function resolveVideoKey() {
    if (!state.routineActive || !state.activePose) return "idle";
    if (state.activePose === "squat") return "squat";
    if (state.activePose === "breathe") return "breathe";
    return "arms";
  }

  function syncFullMedia() {
    if (!fullImg || !poseImg || !fullVideo) return;

    if (state.viewMode !== "full") {
      fullImg.style.opacity = "0";
      poseImg.style.opacity = "0";
      fullVideo.style.opacity = "0";
      try { fullVideo.pause(); } catch (_) {}
      return;
    }

    const vidKey = resolveVideoKey();
    if (state.availableVideos[vidKey]) {
      const targetSrc = ASSETS.videos[vidKey];
      if (state.currentVideoKey !== vidKey) {
        state.currentVideoKey = vidKey;
        fullVideo.src = targetSrc;
        fullVideo.load();
      }
      fullVideo.muted = true;
      fullVideo.playsInline = true;
      fullVideo.style.opacity = "1";
      fullImg.style.opacity = "0";
      poseImg.style.opacity = "0";
      if (state.routinePaused && vidKey !== "idle") {
        try { fullVideo.pause(); } catch (_) {}
      } else {
        fullVideo.play().catch(() => {});
      }
      return;
    }

    fullVideo.style.opacity = "0";
    try { fullVideo.pause(); } catch (_) {}

    if (state.routineActive && state.activePose && ASSETS.poses[state.activePose]) {
      poseImg.src = ASSETS.poses[state.activePose];
      poseImg.style.opacity = "1";
      fullImg.style.opacity = "0";
    } else {
      fullImg.style.opacity = "1";
      poseImg.style.opacity = "0";
    }
  }

  function applyViewVisuals() {
    if (!portraitImg || !talkVideo) return;

    if (cardEl) {
      cardEl.querySelectorAll(".coach-view-btn").forEach((b) => {
        b.classList.toggle("is-active", b.getAttribute("data-view") === state.viewMode);
      });
    }

    const portraitSrc =
      state.expression === "listen"
        ? ASSETS.listen
        : state.expression === "calm"
        ? ASSETS.calm
        : ASSETS.portrait;
    if (!portraitImg.src.endsWith(portraitSrc)) {
      portraitImg.src = portraitSrc;
    }

    if (state.viewMode === "full") {
      portraitImg.style.opacity = "0";
      talkVideo.style.opacity = "0";
      try { talkVideo.pause(); } catch (_) {}
      syncFullMedia();
      return;
    }

    syncFullMedia();

    const transformVal =
      state.viewMode === "closeup"
        ? "scale(1.66) translateY(13%)"
        : "scale(1) translateY(0%)";

    portraitImg.style.transform = transformVal;
    talkVideo.style.transform = transformVal;

    if (state.speaking) {
      talkVideo.muted = true;
      talkVideo.playsInline = true;
      talkVideo.style.opacity = "1";
      portraitImg.style.opacity = "0";
      talkVideo.play().catch(() => {});
    } else {
      talkVideo.style.opacity = "0";
      portraitImg.style.opacity = "1";
      try { talkVideo.pause(); } catch (_) {}
    }
  }

  function openDrawer() {
    buildDOM();
    if (overlayEl) {
      overlayEl.classList.add("is-open");
    }
    applyViewVisuals();
  }

  function closeDrawer() {
    if (overlayEl) {
      overlayEl.classList.remove("is-open");
    }
    setSpeaking(false);
    if (fullVideo) {
      try { fullVideo.pause(); } catch (_) {}
    }
  }

  function toggleDrawer() {
    buildDOM();
    if (overlayEl && overlayEl.classList.contains("is-open")) {
      closeDrawer();
    } else {
      openDrawer();
    }
  }

  function setViewMode(mode) {
    buildDOM();
    if (!["meet", "closeup", "full"].includes(mode)) mode = "meet";
    state.viewMode = mode;
    applyViewVisuals();
  }

  function setTvMode(enabled) {
    buildDOM();
    state.tvMode = !!enabled;
    if (cardEl) cardEl.classList.toggle("is-tv", state.tvMode);
    const tvBtn = document.getElementById("coach-tv-btn");
    if (tvBtn) tvBtn.classList.toggle("is-active", state.tvMode);
    if (state.tvMode) {
      setViewMode("full");
    }
  }

  function setSpeaking(isSpeaking) {
    buildDOM();
    state.speaking = !!isSpeaking;
    if (liveLabelEl) {
      liveLabelEl.textContent = state.speaking
        ? "LIVE • Coach Speaking..."
        : state.routineActive
        ? "LIVE • Demonstrating Form"
        : "LIVE • Coach Ready";
    }
    if (!state.speaking) {
      eqBars.forEach((b) => (b.style.height = "4px"));
    }
    applyViewVisuals();
  }

  function setAudioLevel(level) {
    const val = Number(level) || 0;
    if (val > 0.035) {
      clearTimeout(silenceTimer);
      if (!state.speaking) setSpeaking(true);
      eqBars.forEach((b, i) => {
        const h = Math.min(12, Math.max(4, Math.round(4 + val * (14 + i * 3))));
        b.style.height = `${h}px`;
      });
      silenceTimer = setTimeout(() => setSpeaking(false), 360);
    }
  }

  function setListening(isListening) {
    buildDOM();
    state.listening = !!isListening;
    state.expression = state.listening ? "listen" : "default";
    if (liveLabelEl && state.listening) {
      liveLabelEl.textContent = "LIVE • Listening...";
    }
    applyViewVisuals();
  }

  function setExpression(expr) {
    buildDOM();
    state.expression = expr || "default";
    applyViewVisuals();
  }

  function onRoutineStep(stepInfo) {
    buildDOM();
    state.routineActive = true;
    state.routinePaused = false;
    state.activePose = resolvePoseKey(stepInfo);
    state.expression = state.activePose === "breathe" ? "calm" : "default";
    if (greetBtn) greetBtn.classList.add("is-hidden");
    if (timerPillEl) timerPillEl.classList.add("is-visible");
    setViewMode("full");
  }

  function onRoutinePause(paused) {
    state.routinePaused = !!paused;
    syncFullMedia();
  }

  function onRoutineComplete() {
    state.routineActive = false;
    state.routinePaused = false;
    state.activePose = null;
    state.expression = "default";
    if (timerPillEl) timerPillEl.classList.remove("is-visible");
    if (progressBarEl) progressBarEl.style.width = "0%";
    if (liveLabelEl) liveLabelEl.textContent = "LIVE • Great Job, Leanne!";
    syncFullMedia();
  }

  function greetOnOpen() {
    buildDOM();
    state.greeted = true;
    if (greetBtn) greetBtn.classList.add("is-hidden");
    setSpeaking(true);
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      Promise.resolve(window.FamilyVoice.speak(GREETING_TEXT)).finally(() => {
        setSpeaking(false);
      });
    } else if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(GREETING_TEXT);
        u.onend = () => setSpeaking(false);
        u.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(u);
      } catch (_) {
        setSpeaking(false);
      }
    } else {
      setTimeout(() => setSpeaking(false), 2600);
    }
  }

  function bindHostButtons() {
    const bindAll = () => {
      document.querySelectorAll("button, a, [role='button']").forEach((el) => {
        if (overlayEl && overlayEl.contains(el)) return;
        const txt = (el.textContent || "").trim().toLowerCase();
        if (
          txt === "open →" ||
          txt === "open" ||
          txt.includes("coach ready") ||
          txt.includes("wellness coach")
        ) {
          if (!el.dataset.coachUiBound) {
            el.dataset.coachUiBound = "1";
            el.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              openDrawer();
            });
          }
        }
      });
    };
    bindAll();
    const obs = new MutationObserver(bindAll);
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    buildDOM();
    probeVideos();
    bindHostButtons();
  }

  window.CoachUI = {
    init,
    open: openDrawer,
    openDrawer,
    show: openDrawer,
    close: closeDrawer,
    closeDrawer,
    hide: closeDrawer,
    toggle: toggleDrawer,
    setViewMode,
    setTvMode,
    setSpeaking,
    setAudioLevel,
    setListening,
    setExpression,
    onRoutineStep,
    onRoutinePause,
    onRoutineComplete,
    greetOnOpen
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
