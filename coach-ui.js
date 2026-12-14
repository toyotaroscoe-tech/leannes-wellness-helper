/* coach-ui.js — Live Video-Call Stage, Visual Countdown HUD, 3 Camera Views & Synced Lip Motion */
(function () {
  "use strict";

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const ASSETS = {
    waist: "coach-avatar-hd.png",
    waistFallback: "coach-avatar.png",
    listen: "coach-listen.png",
    calm: "coach-calm.png",
    full: "coach-full.png",
    talkVideo: "coach-talk.mp4",
    poses: {
      arms: "coach-pose-arms.png",
      sidebend: "coach-pose-sidebend.png",
      squat: "coach-pose-squat.png",
      breathe: "coach-pose-breathe.png"
    }
  };

  let viewMode = "meet"; // "meet" (Jacket) | "closeup" | "full"
  let expression = "smile"; // "smile" | "listen" | "calm"
  let speaking = false;
  let audioLevel = 0;
  let audioStarted = false;
  let silenceTimer = null;
  let greetingPlayed = false;
  let activePoseKey = null;
  let stepLabel = "";
  let stepRemaining = 0;
  let stepTotal = 0;
  let stepPaused = false;
  let mirrorTimer = null;
  let mirroredSide = false;
  let tvMode = false;

  const loadedImages = new Set();

  function preloadAssets() {
    const urls = [
      ASSETS.waist,
      ASSETS.waistFallback,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.full,
      ...Object.values(ASSETS.poses)
    ];
    urls.forEach((src) => {
      const img = new Image();
      img.onload = () => loadedImages.add(src);
      img.src = src;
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
        background: rgba(15, 23, 42, 0.56);
        backdrop-filter: blur(4px);
        z-index: 9998;
        display: none;
        align-items: flex-start;
        justify-content: center;
        padding: 12px;
        overflow-y: auto;
      }
      #coach-drawer-overlay.open {
        display: flex;
      }
      #coach-drawer-card {
        width: 100%;
        max-width: 680px;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
        overflow: hidden;
        margin: auto;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1f2937;
      }
      .coach-topbar {
        background: linear-gradient(135deg, #f37021 0%, #e05a10 100%);
        color: #fff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .coach-topbar-left {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .coach-topbar-title {
        font-weight: 800;
        font-size: 1.05rem;
        line-height: 1.2;
      }
      .coach-topbar-sub {
        font-size: 0.78rem;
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
        color: #fff;
        font-weight: 700;
        font-size: 0.78rem;
        padding: 6px 11px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .coach-pill-btn:hover {
        background: rgba(255, 255, 255, 0.28);
      }
      .coach-pill-btn.active {
        background: #ffffff;
        color: #e05a10;
        border-color: #ffffff;
        box-shadow: 0 2px 8px rgba(0,0,0,0.16);
      }
      .coach-close-btn {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        background: rgba(0, 0, 0, 0.22);
        color: #fff;
        font-size: 1rem;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      /* Live Video-Call / YouTube-Style Studio Stage */
      #coach-stage-wrap {
        position: sticky;
        top: 0;
        z-index: 20;
        width: 100%;
        height: 295px;
        background: radial-gradient(circle at 50% 35%, #f5f2ed 0%, #e4dfd7 65%, #d6cfc4 100%);
        overflow: hidden;
        border-bottom: 3px solid #e5e7eb;
        transition: height 0.35s ease, border-color 0.25s ease;
      }
      #coach-stage-wrap.tv-mode {
        height: 440px;
      }
      #coach-stage-wrap.speaking {
        border-bottom-color: #78be20;
      }

      .coach-stage-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        pointer-events: none;
        user-select: none;
        transition: opacity 0.55s ease, transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
        will-change: transform, opacity;
      }

      @keyframes coachAliveBreathe {
        0%, 100% { transform: scale(var(--cam-scale, 1)) translate(var(--cam-x, 0px), var(--cam-y, 0px)) scaleX(var(--cam-flip, 1)); }
        50% { transform: scale(calc(var(--cam-scale, 1) * 1.016)) translate(var(--cam-x, 0px), calc(var(--cam-y, 0px) - 2px)) scaleX(var(--cam-flip, 1)); }
      }

      .coach-alive {
        animation: coachAliveBreathe 5.4s ease-in-out infinite;
      }

      #coach-talk-video {
        opacity: 0;
        z-index: 4;
        transition: opacity 0.22s ease;
      }
      #coach-talk-video.visible {
        opacity: 1;
      }

      /* Top-Left Live Call Status & Form Guide HUD */
      .coach-hud-top-left {
        position: absolute;
        top: 12px;
        left: 12px;
        z-index: 12;
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-width: 72%;
      }
      .coach-live-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: rgba(17, 24, 39, 0.78);
        backdrop-filter: blur(6px);
        color: #fff;
        font-size: 0.76rem;
        font-weight: 700;
        padding: 5px 11px;
        border-radius: 999px;
        width: fit-content;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
      }
      .coach-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #78be20;
        box-shadow: 0 0 0 0 rgba(120, 190, 32, 0.7);
        animation: coachPulseDot 1.8s infinite;
      }
      @keyframes coachPulseDot {
        0% { box-shadow: 0 0 0 0 rgba(120, 190, 32, 0.75); }
        70% { box-shadow: 0 0 0 7px rgba(120, 190, 32, 0); }
        100% { box-shadow: 0 0 0 0 rgba(120, 190, 32, 0); }
      }
      .coach-eq-bars {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 11px;
      }
      .coach-eq-bars span {
        width: 2.5px;
        height: 4px;
        background: #a3e635;
        border-radius: 2px;
        transition: height 0.12s ease;
      }
      .coach-form-pill {
        display: none;
        background: rgba(243, 112, 33, 0.92);
        color: #fff;
        font-size: 0.76rem;
        font-weight: 700;
        padding: 5px 11px;
        border-radius: 10px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
      }
      .coach-form-pill.visible {
        display: inline-block;
      }

      /* Top-Right Live Visual Countdown Timer HUD */
      #coach-timer-hud {
        position: absolute;
        top: 12px;
        right: 12px;
        z-index: 12;
        display: none;
        flex-direction: column;
        align-items: center;
        background: rgba(17, 24, 39, 0.84);
        backdrop-filter: blur(8px);
        color: #fff;
        padding: 8px 14px;
        border-radius: 14px;
        border: 1.5px solid rgba(120, 190, 32, 0.65);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.24);
        min-width: 82px;
      }
      #coach-timer-hud.visible {
        display: flex;
      }
      #coach-timer-seconds {
        font-size: 1.55rem;
        font-weight: 900;
        line-height: 1;
        font-variant-numeric: tabular-nums;
        color: #a3e635;
      }
      #coach-timer-caption {
        font-size: 0.66rem;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        opacity: 0.85;
        margin-top: 3px;
      }

      /* Bottom YouTube-Style Progress Bar */
      #coach-progress-track {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 6px;
        background: rgba(17, 24, 39, 0.22);
        z-index: 14;
        display: none;
      }
      #coach-progress-track.visible {
        display: block;
      }
      #coach-progress-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #78be20 0%, #f37021 100%);
        transition: width 0.35s linear;
      }

      /* Tap to Hear Greeting Button */
      #coach-greet-pill {
        position: absolute;
        bottom: 14px;
        left: 14px;
        z-index: 13;
        background: linear-gradient(135deg, #f37021 0%, #e05a10 100%);
        color: #fff;
        border: 2px solid #fff;
        border-radius: 999px;
        padding: 8px 15px;
        font-size: 0.84rem;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(243, 112, 33, 0.42);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: transform 0.15s ease, opacity 0.25s ease;
      }
      #coach-greet-pill:hover {
        transform: scale(1.03);
      }
      #coach-greet-pill.hidden {
        opacity: 0;
        pointer-events: none;
      }

      /* Camera View Switcher (Bottom Right) */
      .coach-cam-switcher {
        position: absolute;
        bottom: 14px;
        right: 12px;
        z-index: 13;
        display: inline-flex;
        background: rgba(17, 24, 39, 0.82);
        backdrop-filter: blur(6px);
        padding: 3px;
        border-radius: 999px;
        gap: 2px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.22);
      }
      .coach-cam-btn {
        border: none;
        background: transparent;
        color: #e5e7eb;
        font-size: 0.74rem;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .coach-cam-btn.active {
        background: #f37021;
        color: #fff;
      }

      /* Body Controls Below Stage */
      #coach-body {
        padding: 14px 16px 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .coach-section-label {
        font-size: 0.82rem;
        font-weight: 800;
        color: #374151;
        margin-bottom: 6px;
      }
      .coach-ask-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-ask-input {
        flex: 1;
        border: 1.5px solid #d1d5db;
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 0.92rem;
        outline: none;
      }
      #coach-ask-input:focus {
        border-color: #f37021;
      }
      #coach-ask-mic {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        border: 1.5px solid #d1d5db;
        background: #f9fafb;
        cursor: pointer;
        font-size: 1rem;
      }
      #coach-ask-send {
        background: #f37021;
        color: #fff;
        border: none;
        border-radius: 12px;
        padding: 10px 18px;
        font-weight: 800;
        font-size: 0.9rem;
        cursor: pointer;
      }
      #coach-reply-box {
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 14px;
        padding: 11px 14px;
        font-size: 0.9rem;
        line-height: 1.45;
        color: #1f2937;
      }
      #coach-routines-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      #coach-voice-panel {
        display: none;
        border: 1.5px solid #e5e7eb;
        border-radius: 14px;
        padding: 12px;
        background: #f9fafb;
      }
      #coach-voice-panel.open {
        display: block;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDrawerDOM() {
    if (document.getElementById("coach-drawer-overlay")) return;
    injectStyles();

    const overlay = document.createElement("div");
    overlay.id = "coach-drawer-overlay";
    overlay.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">
        <div class="coach-topbar">
          <div class="coach-topbar-left">
            <div>
              <div class="coach-topbar-title">Wellness Coach</div>
              <div class="coach-topbar-sub">Guided Movement &amp; Gentle Check-Ins</div>
            </div>
          </div>
          <div class="coach-topbar-actions">
            <button type="button" id="coach-tv-btn" class="coach-pill-btn">TV View</button>
            <button type="button" id="coach-voice-toggle" class="coach-pill-btn">Voice &amp; Key</button>
            <button type="button" id="coach-close-btn" class="coach-close-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap">
          <img id="coach-photo-base" class="coach-stage-layer coach-alive" src="${ASSETS.waist}" alt="Wellness Coach" />
          <img id="coach-photo-pose" class="coach-stage-layer coach-alive" src="${ASSETS.full}" alt="Exercise Demonstration" style="opacity:0; z-index:3;" />
          <video id="coach-talk-video" class="coach-stage-layer" src="${ASSETS.talkVideo}" muted loop playsinline preload="auto"></video>

          <div class="coach-hud-top-left">
            <div class="coach-live-badge" id="coach-live-badge">
              <span class="coach-live-dot"></span>
              <span id="coach-status-text">LIVE • Coach Ready</span>
              <span class="coach-eq-bars" id="coach-eq-bars">
                <span></span><span></span><span></span><span></span>
              </span>
            </div>
            <div class="coach-form-pill" id="coach-form-pill"></div>
          </div>

          <div id="coach-timer-hud">
            <div id="coach-timer-seconds">35s</div>
            <div id="coach-timer-caption">HOLD STEADY</div>
          </div>

          <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>

          <div class="coach-cam-switcher" role="group" aria-label="Camera View">
            <button type="button" class="coach-cam-btn active" data-cam="meet">Jacket</button>
            <button type="button" class="coach-cam-btn" data-cam="closeup">Close-Up</button>
            <button type="button" class="coach-cam-btn" data-cam="full">Full Body</button>
          </div>

          <div id="coach-progress-track">
            <div id="coach-progress-fill"></div>
          </div>
        </div>

        <div id="coach-body">
          <div id="coach-voice-panel">
            <div id="family-voice-picker-mount"></div>
            <div id="family-voice-picker"></div>
            <div id="coach-fallback-keys"></div>
          </div>

          <div>
            <div class="coach-section-label">Ask Coach or Log by Voice</div>
            <div class="coach-ask-row">
              <input type="text" id="coach-ask-input" placeholder="Ask a wellness question or say how you feel..." />
              <button type="button" id="coach-ask-mic" title="Voice Input">🎤</button>
              <button type="button" id="coach-ask-send">Send</button>
            </div>
          </div>

          <div id="coach-reply-box">
            Hi Leanne! Tap <strong>👋 Tap to Hear Greeting</strong> above, ask me anything, or pick a gentle movement routine below.
          </div>

          <div>
            <div class="coach-section-label">Guided Movement Routines</div>
            <div id="coach-routines-list"></div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const card = document.getElementById("coach-drawer-card");
    if (card) {
      card.addEventListener("click", (e) => e.stopPropagation());
    }

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeDrawer();
    });

    const closeBtn = document.getElementById("coach-close-btn");
    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);

    const tvBtn = document.getElementById("coach-tv-btn");
    if (tvBtn) {
      tvBtn.addEventListener("click", () => {
        setTvMode(!tvMode);
      });
    }

    const voiceToggle = document.getElementById("coach-voice-toggle");
    const voicePanel = document.getElementById("coach-voice-panel");
    if (voiceToggle && voicePanel) {
      voiceToggle.addEventListener("click", () => {
        const isOpen = voicePanel.classList.toggle("open");
        voiceToggle.classList.toggle("active", isOpen);
        if (isOpen && window.FamilyVoice && typeof window.FamilyVoice.mountPicker === "function") {
          const mount = document.getElementById("family-voice-picker-mount");
          if (mount && !mount.hasChildNodes()) {
            window.FamilyVoice.mountPicker(mount);
          }
        }
      });
    }

    document.querySelectorAll(".coach-cam-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setViewMode(btn.getAttribute("data-cam"));
      });
    });

    const greetPill = document.getElementById("coach-greet-pill");
    if (greetPill) {
      greetPill.addEventListener("click", (e) => {
        e.stopPropagation();
        greetOnOpen(true);
      });
    }

    const talkVid = document.getElementById("coach-talk-video");
    if (talkVid) {
      talkVid.muted = true;
      talkVid.playsInline = true;
      try { talkVid.load(); } catch (_) {}
    }

    applyVisualState();
  }

  function resolvePoseSrc(poseKey) {
    if (!poseKey) return ASSETS.full;
    const key = String(poseKey).toLowerCase();
    if (key.includes("arm") || key.includes("reach") || key.includes("shoulder") || key.includes("overhead")) {
      return ASSETS.poses.arms;
    }
    if (key.includes("side") || key.includes("bend") || key.includes("twist") || key.includes("neck")) {
      return ASSETS.poses.sidebend;
    }
    if (key.includes("squat") || key.includes("chair") || key.includes("balance") || key.includes("leg") || key.includes("knee") || key.includes("calf")) {
      return ASSETS.poses.squat;
    }
    if (key.includes("breath") || key.includes("calm") || key.includes("relax") || key.includes("rest") || key.includes("chest")) {
      return ASSETS.poses.breathe;
    }
    return ASSETS.poses[key] || ASSETS.full;
  }

  function applyVisualState() {
    const baseImg = document.getElementById("coach-photo-base");
    const poseImg = document.getElementById("coach-photo-pose");
    const talkVid = document.getElementById("coach-talk-video");
    const stage = document.getElementById("coach-stage-wrap");
    const statusText = document.getElementById("coach-status-text");
    const formPill = document.getElementById("coach-form-pill");

    if (!baseImg || !poseImg || !stage) return;

    // Camera framing variables
    let scale = 1;
    let x = "0px";
    let y = "0px";
    if (viewMode === "closeup") {
      scale = 1.66;
      y = "13%";
    } else if (viewMode === "full") {
      scale = 1.02;
      y = "0px";
    } else {
      scale = 1.04;
      y = "0px";
    }

    const flip = (viewMode === "full" && mirroredSide) ? -1 : 1;

    [baseImg, poseImg].forEach((el) => {
      el.style.setProperty("--cam-scale", String(scale));
      el.style.setProperty("--cam-x", x);
      el.style.setProperty("--cam-y", y);
      el.style.setProperty("--cam-flip", String(flip));
    });

    if (talkVid) {
      talkVid.style.transform = `scale(${scale}) translate(${x}, ${y})`;
    }

    // Choose base portrait vs full-body stance
    if (viewMode === "full") {
      if (baseImg.getAttribute("src") !== ASSETS.full) {
        baseImg.src = ASSETS.full;
      }
      if (activePoseKey) {
        const targetPose = resolvePoseSrc(activePoseKey);
        if (poseImg.getAttribute("src") !== targetPose) {
          poseImg.src = targetPose;
        }
        poseImg.style.opacity = "1";
      } else {
        poseImg.style.opacity = "0";
      }
    } else {
      poseImg.style.opacity = "0";
      let portraitSrc = ASSETS.waist;
      if (expression === "listen") portraitSrc = ASSETS.listen;
      else if (expression === "calm") portraitSrc = ASSETS.calm;

      if (baseImg.getAttribute("src") !== portraitSrc) {
        baseImg.src = portraitSrc;
      }
    }

    // Show lip-sync video only when speaking in Jacket or Close-Up view
    const showVideo = speaking && audioStarted && viewMode !== "full";
    if (talkVid) {
      if (showVideo) {
        talkVid.classList.add("visible");
        talkVid.muted = true;
        talkVid.playbackRate = 1.0;
        if (talkVid.paused) {
          talkVid.play().catch(() => {});
        }
      } else {
        talkVid.classList.remove("visible");
        if (!talkVid.paused) {
          try {
            talkVid.pause();
            talkVid.currentTime = 0;
          } catch (_) {}
        }
      }
    }

    stage.classList.toggle("speaking", speaking);

    if (statusText) {
      if (speaking) {
        statusText.textContent = "LIVE • Coach Speaking...";
      } else if (stepLabel) {
        statusText.textContent = stepPaused ? "PAUSED • Routine" : "LIVE • Demonstrating Form";
      } else if (expression === "listen") {
        statusText.textContent = "LIVE • Listening...";
      } else {
        statusText.textContent = "LIVE • Coach Ready";
      }
    }

    if (formPill) {
      if (stepLabel) {
        const sideTag = mirroredSide ? " (Switch Sides)" : "";
        formPill.textContent = `Form Guide: ${stepLabel}${sideTag}`;
        formPill.classList.add("visible");
      } else {
        formPill.classList.remove("visible");
      }
    }

    document.querySelectorAll(".coach-cam-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-cam") === viewMode);
    });
  }

  function updateTimerHUD() {
    const hud = document.getElementById("coach-timer-hud");
    const secEl = document.getElementById("coach-timer-seconds");
    const capEl = document.getElementById("coach-timer-caption");
    const track = document.getElementById("coach-progress-track");
    const fill = document.getElementById("coach-progress-fill");

    if (!hud || !secEl || !track || !fill) return;

    if (stepTotal > 0 && stepRemaining >= 0) {
      hud.classList.add("visible");
      track.classList.add("visible");
      secEl.textContent = `${Math.max(0, Math.ceil(stepRemaining))}s`;
      if (capEl) capEl.textContent = stepPaused ? "PAUSED" : "HOLD STEADY";
      const pct = Math.max(0, Math.min(100, (stepRemaining / stepTotal) * 100));
      fill.style.width = `${pct}%`;
    } else {
      hud.classList.remove("visible");
      track.classList.remove("visible");
    }
  }

  function updateEqualizer(level) {
    const bars = document.querySelectorAll("#coach-eq-bars span");
    if (!bars.length) return;
    const norm = Math.max(0, Math.min(1, level * 2.2));
    bars.forEach((bar, idx) => {
      const wave = speaking ? (0.35 + norm * (0.65 + (idx % 2) * 0.35)) : 0.25;
      bar.style.height = `${Math.round(4 + wave * 8)}px`;
    });
  }

  function setAudioLevel(lvl) {
    audioLevel = Number(lvl) || 0;
    if (audioLevel > 0.03) {
      audioStarted = true;
      speaking = true;
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => {
        speaking = false;
        audioStarted = false;
        updateEqualizer(0);
        applyVisualState();
      }, 360);
      applyVisualState();
    }
    updateEqualizer(audioLevel);
  }

  function setSpeaking(isSpeaking) {
    speaking = Boolean(isSpeaking);
    if (speaking) {
      audioStarted = true;
      clearTimeout(silenceTimer);
    } else {
      audioStarted = false;
      clearTimeout(silenceTimer);
    }
    updateEqualizer(speaking ? 0.5 : 0);
    applyVisualState();
  }

  function setViewMode(mode) {
    if (!mode) return;
    viewMode = mode === "jacket" ? "meet" : mode;
    applyVisualState();
  }

  function setExpression(expr) {
    expression = expr || "smile";
    applyVisualState();
  }

  function setListening(isListening) {
    expression = isListening ? "listen" : "smile";
    applyVisualState();
  }

  function setTvMode(enabled) {
    tvMode = Boolean(enabled);
    const stage = document.getElementById("coach-stage-wrap");
    const tvBtn = document.getElementById("coach-tv-btn");
    if (stage) stage.classList.toggle("tv-mode", tvMode);
    if (tvBtn) tvBtn.classList.toggle("active", tvMode);
    if (tvMode) setViewMode("full");
  }

  function clearMirrorTimer() {
    if (mirrorTimer) {
      clearTimeout(mirrorTimer);
      mirrorTimer = null;
    }
    mirroredSide = false;
  }

  function onRoutineStep(stepInfo) {
    clearMirrorTimer();
    stepPaused = false;

    if (!stepInfo) {
      stepLabel = "";
      activePoseKey = null;
      stepRemaining = 0;
      stepTotal = 0;
      updateTimerHUD();
      applyVisualState();
      return;
    }

    const title = stepInfo.title || stepInfo.name || "Guided Movement";
    const pose = stepInfo.pose || title;
    const duration = Number(stepInfo.duration || stepInfo.seconds || 35);

    stepLabel = title;
    activePoseKey = pose;
    stepTotal = duration;
    stepRemaining = Number(stepInfo.remaining !== undefined ? stepInfo.remaining : duration);

    setViewMode("full");
    updateTimerHUD();
    applyVisualState();

    // Single gentle halfway side-switch for two-sided stretches
    const lower = `${title} ${pose}`.toLowerCase();
    if ((lower.includes("side") || lower.includes("twist") || lower.includes("neck")) && duration >= 16) {
      mirrorTimer = setTimeout(() => {
        if (!stepPaused && activePoseKey) {
          mirroredSide = true;
          applyVisualState();
        }
      }, Math.round((duration * 1000) / 2));
    }
  }

  function onRoutineTick(remaining, total) {
    if (remaining !== undefined) stepRemaining = Number(remaining);
    if (total !== undefined) stepTotal = Number(total);
    updateTimerHUD();
  }

  function onRoutinePause(paused) {
    stepPaused = Boolean(paused);
    applyVisualState();
    updateTimerHUD();
  }

  function onRoutineComplete() {
    clearMirrorTimer();
    stepLabel = "";
    activePoseKey = null;
    stepRemaining = 0;
    stepTotal = 0;
    stepPaused = false;
    expression = "smile";
    updateTimerHUD();
    setViewMode("meet");
  }

  function openDrawer() {
    buildDrawerDOM();
    const overlay = document.getElementById("coach-drawer-overlay");
    if (overlay) overlay.classList.add("open");
    applyVisualState();
  }

  function closeDrawer() {
    const overlay = document.getElementById("coach-drawer-overlay");
    if (overlay) overlay.classList.remove("open");
  }

  function toggleDrawer() {
    const overlay = document.getElementById("coach-drawer-overlay");
    if (overlay && overlay.classList.contains("open")) closeDrawer();
    else openDrawer();
  }

  function greetOnOpen(forcePlay) {
    const pill = document.getElementById("coach-greet-pill");
    if (pill) pill.classList.add("hidden");
    if (greetingPlayed && !forcePlay) return;
    greetingPlayed = true;

    const replyBox = document.getElementById("coach-reply-box");
    if (replyBox) {
      replyBox.innerHTML = `<strong>Coach:</strong> ${GREETING_TEXT}`;
    }

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      setSpeaking(true);
      Promise.resolve(window.FamilyVoice.speak(GREETING_TEXT))
        .catch(() => {})
        .finally(() => setSpeaking(false));
    }
  }

  function bindVoiceListeners() {
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === "function") {
      window.FamilyVoice.addLevelListener(setAudioLevel);
    }
  }

  function init() {
    preloadAssets();
    buildDrawerDOM();
    bindVoiceListeners();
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
    setSpeaking,
    setAudioLevel,
    setListening,
    setExpression,
    onRoutineStep,
    onRoutineTick,
    onRoutinePause,
    onRoutineComplete,
    setTvMode,
    greetOnOpen
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
