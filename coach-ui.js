/* coach-ui.js — Photorealistic 3-View Stage + Syllable-Paced Audio Lip-Sync */
(function () {
  "use strict";

  const ASSETS = {
    jacket: "coach-avatar-hd.png",
    closeup: "coach-avatar-hd.png",
    full: "coach-full.png",
    listen: "coach-listen.png",
    calm: "coach-calm.png",
    talkVideo: "coach-talk.mp4",
    poses: {
      arms: "coach-pose-arms.png",
      sidebend: "coach-pose-sidebend.png",
      squat: "coach-pose-squat.png",
      breathe: "coach-pose-breathe.png"
    }
  };

  const GREETING_TEXT = "Hi Leanne! Ready for a gentle stretch or check-in whenever you are.";

  const state = {
    isOpen: false,
    viewMode: "jacket", // "jacket" | "closeup" | "full"
    expression: "smile", // "smile" | "listen" | "calm"
    isSpeaking: false,
    isListening: false,
    tvMode: false,
    audioLevel: 0,
    audioStarted: false,
    lastVoicePulseAt: 0,
    silenceTimer: null,
    greeted: false,
    activePoseKey: null,
    poseHoldTimer: null,
    sideSwitchTimer: null,
    mirrored: false,
    voicePanelOpen: false
  };

  let overlayEl = null;
  let cardEl = null;
  let stageWrapEl = null;
  let baseImgEl = null;
  let poseImgEl = null;
  let talkVideoEl = null;
  let statusPillEl = null;
  let statusTextEl = null;
  let greetBtnEl = null;
  let poseBadgeEl = null;
  let viewBtns = {};

  function preloadAssets() {
    const urls = [
      ASSETS.jacket,
      ASSETS.full,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  function injectStyles() {
    if (document.getElementById("coach-ui-styles")) return;
    const style = document.createElement("style");
    style.id = "coach-ui-styles";
    style.textContent = `
      @keyframes coachGentleBreath {
        0%, 100% { transform: scale(1) translateY(0px); }
        50% { transform: scale(1.012) translateY(-2px); }
      }
      @keyframes coachPulseDot {
        0%, 100% { transform: scale(1); opacity: 0.9; }
        50% { transform: scale(1.3); opacity: 1; }
      }
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(4px);
        z-index: 9990;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 14px;
        box-sizing: border-box;
      }
      #coach-drawer-overlay.open {
        display: flex;
      }
      #coach-drawer-card {
        width: 100%;
        max-width: 580px;
        max-height: 92vh;
        background: #ffffff;
        border-radius: 20px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1e293b;
        transition: max-width 0.25s ease, max-height 0.25s ease;
      }
      #coach-drawer-overlay.tv-mode #coach-drawer-card {
        max-width: 960px;
        max-height: 96vh;
      }
      #coach-header {
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      }
      .coach-header-btn {
        background: rgba(255, 255, 255, 0.22);
        border: 1px solid rgba(255, 255, 255, 0.35);
        color: #ffffff;
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .coach-header-btn:hover, .coach-header-btn.active {
        background: rgba(255, 255, 255, 0.38);
      }
      #coach-close-btn {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.25);
        color: #ffffff;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 255px;
        background: radial-gradient(circle at 50% 35%, #f8fafc 0%, #e2e8f0 75%, #cbd5e1 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 1px solid #e2e8f0;
        transition: height 0.35s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s ease;
      }
      #coach-stage-wrap.full-mode {
        height: 365px;
      }
      #coach-drawer-overlay.tv-mode #coach-stage-wrap {
        height: 460px;
      }
      #coach-stage-wrap.speaking {
        box-shadow: inset 0 0 0 3px #22c55e;
      }
      .coach-stage-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center bottom;
        pointer-events: none;
        user-select: none;
        transition: opacity 0.55s ease, transform 0.85s cubic-bezier(0.25, 0.8, 0.25, 1);
      }
      #coach-photo-base {
        animation: coachGentleBreath 6.5s ease-in-out infinite;
        z-index: 1;
      }
      #coach-photo-pose {
        opacity: 0;
        z-index: 2;
        transition: opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1), transform 1.1s cubic-bezier(0.4, 0, 0.2, 1);
      }
      #coach-photo-pose.visible {
        opacity: 1;
      }
      #coach-talk-video {
        opacity: 0;
        z-index: 3;
        transition: opacity 0.14s ease;
      }
      #coach-talk-video.active {
        opacity: 1;
      }
      #coach-stage-wrap.view-closeup #coach-photo-base,
      #coach-stage-wrap.view-closeup #coach-talk-video {
        transform: scale(1.42) translateY(13%);
        transform-origin: center 22%;
      }
      #coach-stage-wrap.view-jacket #coach-photo-base,
      #coach-stage-wrap.view-jacket #coach-talk-video {
        transform: scale(1.03) translateY(1%);
        transform-origin: center bottom;
      }
      #coach-stage-wrap.view-full #coach-photo-base,
      #coach-stage-wrap.view-full #coach-photo-pose {
        transform: scale(1) translateY(0);
        transform-origin: center bottom;
      }
      #coach-status-pill {
        position: absolute;
        top: 12px;
        left: 12px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.68);
        color: #ffffff;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        backdrop-filter: blur(4px);
      }
      #coach-status-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #94a3b8;
      }
      #coach-stage-wrap.speaking #coach-status-dot {
        background: #4ade80;
        animation: coachPulseDot 0.9s infinite;
      }
      #coach-pose-badge {
        position: absolute;
        top: 42px;
        left: 12px;
        z-index: 6;
        background: rgba(234, 88, 12, 0.88);
        color: #ffffff;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 600;
        display: none;
      }
      #coach-greet-btn {
        position: absolute;
        bottom: 12px;
        left: 12px;
        z-index: 7;
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        border: none;
        border-radius: 999px;
        padding: 7px 14px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 6px 16px rgba(234, 88, 12, 0.35);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: transform 0.15s ease, opacity 0.2s ease;
      }
      #coach-greet-btn:hover {
        transform: translateY(-1px);
      }
      #coach-greet-btn.hidden {
        display: none;
      }
      #coach-view-switcher {
        position: absolute;
        bottom: 12px;
        right: 12px;
        z-index: 7;
        background: rgba(15, 23, 42, 0.72);
        padding: 3px;
        border-radius: 999px;
        display: inline-flex;
        gap: 2px;
        backdrop-filter: blur(4px);
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #e2e8f0;
        font-size: 11px;
        font-weight: 600;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .coach-view-btn.active {
        background: #f97316;
        color: #ffffff;
      }
      #coach-body {
        padding: 16px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
        flex: 1;
      }
      .coach-section-title {
        font-size: 13px;
        font-weight: 700;
        color: #1e293b;
        margin: 0 0 8px 0;
      }
      .coach-chat-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-chat-input {
        flex: 1;
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 13px;
        outline: none;
      }
      #coach-chat-input:focus {
        border-color: #f97316;
      }
      #coach-mic-btn {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        cursor: pointer;
        font-size: 15px;
      }
      #coach-mic-btn.listening {
        background: #fee2e2;
        border-color: #ef4444;
      }
      #coach-send-btn {
        background: #f97316;
        color: #ffffff;
        border: none;
        border-radius: 12px;
        padding: 10px 16px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      #coach-chat-log {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 150px;
        overflow-y: auto;
      }
      .coach-msg {
        padding: 8px 12px;
        border-radius: 12px;
        font-size: 13px;
        line-height: 1.4;
      }
      .coach-msg.user {
        background: #ffedd5;
        color: #7c2d12;
        align-self: flex-end;
      }
      .coach-msg.coach {
        background: #f1f5f9;
        color: #1e293b;
        align-self: flex-start;
      }
      #coach-voice-panel {
        display: none;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 12px;
      }
      #coach-voice-panel.open {
        display: block;
      }
      #coach-routines-list {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
      }
      .coach-routine-card {
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 11px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #ffffff;
      }
      .coach-start-btn {
        background: #22c55e;
        color: #ffffff;
        border: none;
        border-radius: 999px;
        padding: 6px 14px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      #coach-active-step-card {
        display: none;
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 14px;
        padding: 14px;
      }
      #coach-active-step-card.active {
        display: block;
      }
      .coach-step-controls {
        display: flex;
        gap: 8px;
        margin-top: 10px;
      }
      .coach-ctrl-btn {
        flex: 1;
        padding: 8px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-ctrl-btn.primary {
        background: #f97316;
        color: #ffffff;
        border-color: #f97316;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById("coach-drawer-overlay")) return;
    injectStyles();

    overlayEl = document.createElement("div");
    overlayEl.id = "coach-drawer-overlay";
    overlayEl.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">
        <div id="coach-header">
          <div>
            <div style="font-size:15px;font-weight:800;line-height:1.2;">Wellness Coach</div>
            <div style="font-size:11px;opacity:0.92;">Guided Movement &amp; Gentle Check-Ins</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" id="coach-tv-btn" class="coach-header-btn">TV View</button>
            <button type="button" id="coach-voice-toggle-btn" class="coach-header-btn">Voice &amp; Key</button>
            <button type="button" id="coach-close-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap" class="view-jacket">
          <img id="coach-photo-base" class="coach-stage-layer" src="${ASSETS.jacket}" alt="Wellness Coach" />
          <img id="coach-photo-pose" class="coach-stage-layer" src="${ASSETS.full}" alt="Coach Exercise Pose" />
          <video id="coach-talk-video" class="coach-stage-layer" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>

          <div id="coach-status-pill">
            <span id="coach-status-dot"></span>
            <span id="coach-status-text">Coach Ready</span>
          </div>
          <div id="coach-pose-badge"></div>

          <button type="button" id="coach-greet-btn">👋 Tap to Hear Greeting</button>

          <div id="coach-view-switcher" role="group" aria-label="Camera View">
            <button type="button" class="coach-view-btn active" data-view="jacket">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>
        </div>

        <div id="coach-body">
          <div id="coach-voice-panel">
            <div id="family-voice-picker-mount"></div>
          </div>

          <div>
            <div class="coach-section-title">Ask Coach or Log by Voice</div>
            <div class="coach-chat-row">
              <input id="coach-chat-input" type="text" placeholder="Ask about a stretch, energy, or check-in..." />
              <button type="button" id="coach-mic-btn" title="Voice Input">🎤</button>
              <button type="button" id="coach-send-btn">Send</button>
            </div>
            <div id="coach-chat-log" style="margin-top:8px;"></div>
          </div>

          <div id="coach-active-step-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong id="coach-step-title" style="font-size:14px;">Stretch Step</strong>
              <span id="coach-step-timer" style="font-size:15px;font-weight:800;color:#ea580c;">0:30</span>
            </div>
            <p id="coach-step-desc" style="margin:6px 0 0 0;font-size:13px;color:#475569;"></p>
            <div class="coach-step-controls">
              <button type="button" id="coach-step-pause-btn" class="coach-ctrl-btn">Pause</button>
              <button type="button" id="coach-step-next-btn" class="coach-ctrl-btn">Next</button>
              <button type="button" id="coach-step-done-btn" class="coach-ctrl-btn primary">Done</button>
            </div>
          </div>

          <div>
            <div class="coach-section-title">Guided Movement Routines</div>
            <div id="coach-routines-list"></div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlayEl);

    cardEl = document.getElementById("coach-drawer-card");
    stageWrapEl = document.getElementById("coach-stage-wrap");
    baseImgEl = document.getElementById("coach-photo-base");
    poseImgEl = document.getElementById("coach-photo-pose");
    talkVideoEl = document.getElementById("coach-talk-video");
    statusPillEl = document.getElementById("coach-status-pill");
    statusTextEl = document.getElementById("coach-status-text");
    greetBtnEl = document.getElementById("coach-greet-btn");
    poseBadgeEl = document.getElementById("coach-pose-badge");

    talkVideoEl.muted = true;
    talkVideoEl.playsInline = true;
    try { talkVideoEl.load(); } catch (_) {}

    overlayEl.querySelectorAll(".coach-view-btn").forEach((btn) => {
      const v = btn.getAttribute("data-view");
      viewBtns[v] = btn;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setViewMode(v);
      });
    });

    document.getElementById("coach-close-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      close();
    });

    overlayEl.addEventListener("click", (e) => {
      if (e.target === overlayEl) close();
    });

    document.getElementById("coach-tv-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    document.getElementById("coach-voice-toggle-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      const panel = document.getElementById("coach-voice-panel");
      state.voicePanelOpen = !state.voicePanelOpen;
      panel.classList.toggle("open", state.voicePanelOpen);
      e.currentTarget.classList.toggle("active", state.voicePanelOpen);
      if (state.voicePanelOpen && window.FamilyVoice && typeof window.FamilyVoice.renderVoicePicker === "function") {
        const mount = document.getElementById("family-voice-picker-mount");
        if (mount && !mount.innerHTML.trim()) {
          window.FamilyVoice.renderVoicePicker(mount);
        }
      }
    });

    greetBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerGreeting();
    });

    const inputEl = document.getElementById("coach-chat-input");
    inputEl.addEventListener("focus", () => {
      if (!state.isSpeaking && state.viewMode !== "full") {
        setExpression("listen");
      }
    });
    inputEl.addEventListener("blur", () => {
      if (!state.isSpeaking && !state.isListening && state.viewMode !== "full") {
        setExpression("smile");
      }
    });

    updateStageVisuals();
  }

  function updateStatusLabel() {
    if (!statusTextEl) return;
    if (state.isSpeaking) {
      statusTextEl.textContent = "Coach Speaking...";
    } else if (state.isListening) {
      statusTextEl.textContent = "Listening...";
    } else if (state.activePoseKey) {
      statusTextEl.textContent = "Guiding Movement";
    } else {
      statusTextEl.textContent = "Coach Ready";
    }
  }

  function updateStageVisuals() {
    if (!stageWrapEl || !baseImgEl) return;

    stageWrapEl.classList.remove("view-jacket", "view-closeup", "view-full", "full-mode");
    stageWrapEl.classList.add(`view-${state.viewMode}`);
    if (state.viewMode === "full") {
      stageWrapEl.classList.add("full-mode");
    }

    Object.keys(viewBtns).forEach((key) => {
      if (viewBtns[key]) {
        viewBtns[key].classList.toggle("active", key === state.viewMode);
      }
    });

    if (state.viewMode === "full") {
      if (baseImgEl.getAttribute("src") !== ASSETS.full) {
        baseImgEl.src = ASSETS.full;
      }
    } else {
      let targetSrc = ASSETS.jacket;
      if (state.expression === "listen") targetSrc = ASSETS.listen;
      else if (state.expression === "calm") targetSrc = ASSETS.calm;
      if (baseImgEl.getAttribute("src") !== targetSrc) {
        baseImgEl.src = targetSrc;
      }
    }

    syncTalkVideo();
    updateStatusLabel();
  }

  function syncTalkVideo() {
    if (!talkVideoEl || !stageWrapEl) return;
    const canShowVideo = state.isSpeaking && state.audioStarted && state.viewMode !== "full";

    if (canShowVideo) {
      stageWrapEl.classList.add("speaking");
      talkVideoEl.classList.add("active");
      const rate = state.audioLevel > 0.05 ? Math.min(1.05, Math.max(0.75, 0.72 + state.audioLevel * 0.9)) : 0.0;
      if (rate > 0.05) {
        try {
          talkVideoEl.playbackRate = rate;
          if (talkVideoEl.paused) {
            talkVideoEl.muted = true;
            const p = talkVideoEl.play();
            if (p && typeof p.catch === "function") p.catch(() => {});
          }
        } catch (_) {}
      } else {
        try {
          if (!talkVideoEl.paused) talkVideoEl.pause();
        } catch (_) {}
      }
    } else {
      stageWrapEl.classList.toggle("speaking", state.isSpeaking && state.audioStarted);
      talkVideoEl.classList.remove("active");
      try {
        if (!talkVideoEl.paused) {
          talkVideoEl.pause();
          talkVideoEl.currentTime = 0;
        }
      } catch (_) {}
    }
  }

  function setViewMode(mode) {
    if (!["jacket", "closeup", "full"].includes(mode)) return;
    state.viewMode = mode;
    if (mode !== "full") {
      clearPoseHold();
    }
    updateStageVisuals();
  }

  function setExpression(expr) {
    if (!["smile", "listen", "calm"].includes(expr)) return;
    state.expression = expr;
    updateStageVisuals();
  }

  function setSpeaking(flag) {
    const next = Boolean(flag);
    state.isSpeaking = next;
    if (!next) {
      state.audioStarted = false;
      state.audioLevel = 0;
      if (state.silenceTimer) {
        clearTimeout(state.silenceTimer);
        state.silenceTimer = null;
      }
    }
    syncTalkVideo();
    updateStatusLabel();
  }

  function setAudioLevel(level) {
    const num = Number(level) || 0;
    state.audioLevel = num;

    if (num > 0.035) {
      state.lastVoicePulseAt = Date.now();
      if (!state.audioStarted) {
        state.audioStarted = true;
      }
      if (!state.isSpeaking) {
        state.isSpeaking = true;
      }
      if (state.silenceTimer) {
        clearTimeout(state.silenceTimer);
      }
      state.silenceTimer = setTimeout(() => {
        if (Date.now() - state.lastVoicePulseAt >= 260) {
          setSpeaking(false);
        }
      }, 280);
    }

    syncTalkVideo();
    updateStatusLabel();
  }

  function setListening(flag) {
    state.isListening = Boolean(flag);
    const micBtn = document.getElementById("coach-mic-btn");
    if (micBtn) micBtn.classList.toggle("listening", state.isListening);
    if (state.isListening && state.viewMode !== "full") {
      setExpression("listen");
    } else if (!state.isSpeaking && state.viewMode !== "full") {
      setExpression("smile");
    }
    updateStatusLabel();
  }

  function setTvMode(flag) {
    state.tvMode = Boolean(flag);
    if (overlayEl) overlayEl.classList.toggle("tv-mode", state.tvMode);
    const tvBtn = document.getElementById("coach-tv-btn");
    if (tvBtn) tvBtn.classList.toggle("active", state.tvMode);
    if (state.tvMode) {
      setViewMode("full");
    }
  }

  function clearPoseHold() {
    state.activePoseKey = null;
    state.mirrored = false;
    if (state.poseHoldTimer) {
      clearTimeout(state.poseHoldTimer);
      state.poseHoldTimer = null;
    }
    if (state.sideSwitchTimer) {
      clearTimeout(state.sideSwitchTimer);
      state.sideSwitchTimer = null;
    }
    if (poseImgEl) {
      poseImgEl.classList.remove("visible");
      poseImgEl.style.transform = "scale(1) scaleX(1)";
    }
    if (poseBadgeEl) {
      poseBadgeEl.style.display = "none";
    }
  }

  function resolvePoseFromText(text) {
    const t = String(text || "").toLowerCase();
    if (/breathe|breathing|inhale|exhale|calm|relax|chest/.test(t)) {
      return { key: "breathe", label: "Calming Breath Hold", bilateral: false };
    }
    if (/squat|chair|balance|knee|calf|leg|march|heel/.test(t)) {
      return { key: "squat", label: "Gentle Squat & Balance Hold", bilateral: false };
    }
    if (/side|bend|twist|neck|tilt|waist|spine|hip/.test(t)) {
      return { key: "sidebend", label: "Gentle Side Stretch Hold", bilateral: true };
    }
    return { key: "arms", label: "Overhead Arm Reach Hold", bilateral: false };
  }

  function onRoutineStep(stepInfo) {
    const title = (stepInfo && (stepInfo.title || stepInfo.name)) || "Gentle Stretch";
    const desc = (stepInfo && (stepInfo.instruction || stepInfo.desc || stepInfo.text)) || "";
    const durationSec = Number(stepInfo && stepInfo.duration) || 30;
    const pose = resolvePoseFromText(`${title} ${desc}`);

    clearPoseHold();
    state.activePoseKey = pose.key;

    if (pose.key === "breathe") {
      setExpression("calm");
    }

    if (state.viewMode !== "full") {
      setViewMode("full");
    }

    if (poseImgEl && ASSETS.poses[pose.key]) {
      poseImgEl.src = ASSETS.poses[pose.key];
      poseImgEl.style.transform = "scale(1) scaleX(1)";
      requestAnimationFrame(() => {
        poseImgEl.classList.add("visible");
      });
    }

    if (poseBadgeEl) {
      poseBadgeEl.textContent = pose.label;
      poseBadgeEl.style.display = "inline-block";
    }

    if (pose.bilateral && durationSec >= 12) {
      state.sideSwitchTimer = setTimeout(() => {
        if (!state.activePoseKey || !poseImgEl) return;
        state.mirrored = true;
        poseImgEl.style.transform = "scale(1) scaleX(-1)";
        if (poseBadgeEl) {
          poseBadgeEl.textContent = `${pose.label} — Switch Sides`;
        }
      }, Math.round((durationSec * 1000) / 2));
    }

    updateStatusLabel();
  }

  function onRoutinePause(paused) {
    if (!poseImgEl) return;
    if (paused) {
      poseImgEl.style.opacity = "0.65";
    } else if (state.activePoseKey) {
      poseImgEl.style.opacity = "1";
    }
  }

  function onRoutineComplete() {
    clearPoseHold();
    setExpression("smile");
    setViewMode("jacket");
    updateStatusLabel();
  }

  function triggerGreeting() {
    state.greeted = true;
    if (greetBtnEl) greetBtnEl.classList.add("hidden");

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      window.FamilyVoice.speak(GREETING_TEXT);
    }
  }

  function greetOnOpen() {
    if (!state.greeted && greetBtnEl) {
      greetBtnEl.classList.remove("hidden");
    }
  }

  function open() {
    buildDOM();
    state.isOpen = true;
    if (overlayEl) overlayEl.classList.add("open");
    greetOnOpen();
  }

  function close() {
    state.isOpen = false;
    setSpeaking(false);
    if (overlayEl) overlayEl.classList.remove("open");
  }

  function toggle() {
    if (state.isOpen) close();
    else open();
  }

  function bindAudioLevelListener() {
    const attach = () => {
      if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === "function") {
        window.FamilyVoice.addLevelListener((lvl) => {
          setAudioLevel(lvl);
        });
        return true;
      }
      return false;
    };

    if (!attach()) {
      let attempts = 0;
      const timer = setInterval(() => {
        attempts += 1;
        if (attach() || attempts > 30) {
          clearInterval(timer);
        }
      }, 250);
    }
  }

  function init() {
    preloadAssets();
    buildDOM();
    bindAudioLevelListener();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.CoachUI = {
    init,
    open,
    openDrawer: open,
    show: open,
    close,
    closeDrawer: close,
    hide: close,
    toggle,
    setViewMode,
    setExpression,
    setSpeaking,
    setAudioLevel,
    setListening,
    setTvMode,
    onRoutineStep,
    onRoutinePause,
    onRoutineComplete,
    greetOnOpen,
    triggerGreeting
  };
})();
