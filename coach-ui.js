/* coach-ui.js — Photorealistic Live Video Stage, Auto-Detected Full-Body MP4 Feeds & Synced HUD */
(function () {
  "use strict";

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const ASSETS = {
    jacket: "coach-avatar-hd.png",
    listen: "coach-listen.png",
    calm: "coach-calm.png",
    fullBase: "coach-full.png",
    talkVideo: "coach-talk.mp4",
    poses: {
      arms: "coach-pose-arms.png",
      sidebend: "coach-pose-sidebend.png",
      squat: "coach-pose-squat.png",
      breathe: "coach-pose-breathe.png"
    },
    videos: {
      idle: "coach-idle.mp4",
      arms: "coach-arms.mp4",
      squat: "coach-squat.mp4",
      breathe: "coach-breathe.mp4"
    }
  };

  const state = {
    viewMode: "meet",
    expression: "smile",
    speaking: false,
    listening: false,
    tvMode: false,
    activePoseKey: null,
    activeLabel: "",
    greeted: false,
    audioUnlocked: false,
    stepTotal: 0,
    stepRemaining: 0,
    availableVideos: { idle: false, arms: false, squat: false, breathe: false },
    currentFullVideoKey: null,
    silenceTimer: null,
    timerObserver: null
  };

  let styleInjected = false;

  function injectStyles() {
    if (styleInjected || document.getElementById("coach-ui-live-styles")) return;
    styleInjected = true;

    const style = document.createElement("style");
    style.id = "coach-ui-live-styles";
    style.textContent = `
      #coach-stage-wrap {
        position: sticky;
        top: 52px;
        z-index: 20;
        width: 100%;
        height: 270px;
        background: radial-gradient(circle at 50% 42%, #f4f1ec 0%, #e5dfd6 65%, #d6cfc4 100%);
        border-bottom: 1px solid rgba(0, 0, 0, 0.08);
        overflow: hidden;
        transition: height 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        user-select: none;
      }
      #coach-stage-wrap.view-full {
        height: 365px;
      }
      #coach-drawer-overlay.tv-mode #coach-stage-wrap {
        height: 54vh;
        min-height: 380px;
      }
      .coach-media-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        pointer-events: none;
        transition: opacity 0.45s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #coach-portrait-img {
        z-index: 2;
        opacity: 1;
        transform: scale(1) translateY(0%);
      }
      #coach-stage-wrap.view-closeup #coach-portrait-img,
      #coach-stage-wrap.view-closeup #coach-talk-video {
        transform: scale(1.66) translateY(13%);
      }
      #coach-stage-wrap.view-full #coach-portrait-img,
      #coach-stage-wrap.view-full #coach-talk-video {
        opacity: 0 !important;
      }
      #coach-talk-video {
        z-index: 3;
        opacity: 0;
        transform: scale(1) translateY(0%);
      }
      #coach-stage-wrap.is-speaking:not(.view-full) #coach-talk-video {
        opacity: 1;
      }
      #coach-full-base-img {
        z-index: 2;
        opacity: 0;
      }
      #coach-full-pose-img {
        z-index: 3;
        opacity: 0;
      }
      #coach-full-video {
        z-index: 4;
        opacity: 0;
      }
      #coach-stage-wrap.view-full #coach-full-base-img {
        opacity: 1;
      }
      #coach-stage-wrap.view-full.has-pose #coach-full-pose-img {
        opacity: 1;
      }
      #coach-stage-wrap.view-full.has-full-video #coach-full-video {
        opacity: 1;
      }
      .coach-hud-top-left {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 10;
        display: flex;
        flex-direction: column;
        gap: 6px;
        pointer-events: none;
      }
      .coach-live-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: rgba(24, 28, 34, 0.78);
        backdrop-filter: blur(6px);
        color: #fff;
        font-size: 12px;
        font-weight: 600;
        padding: 5px 11px;
        border-radius: 999px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
      }
      .coach-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #22c55e;
        box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
        animation: coachPulseDot 1.8s infinite;
      }
      @keyframes coachPulseDot {
        0% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7); }
        70% { box-shadow: 0 0 0 7px rgba(34, 197, 94, 0); }
        100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0); }
      }
      .coach-eq-bars {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 11px;
        opacity: 0.35;
      }
      #coach-stage-wrap.is-speaking .coach-eq-bars {
        opacity: 1;
      }
      .coach-eq-bars span {
        width: 2.5px;
        height: 4px;
        background: #4ade80;
        border-radius: 2px;
        transition: height 0.12s ease;
      }
      #coach-stage-wrap.is-speaking .coach-eq-bars span:nth-child(1) { animation: eqBounce 0.45s infinite alternate; }
      #coach-stage-wrap.is-speaking .coach-eq-bars span:nth-child(2) { animation: eqBounce 0.32s 0.1s infinite alternate; }
      #coach-stage-wrap.is-speaking .coach-eq-bars span:nth-child(3) { animation: eqBounce 0.4s 0.2s infinite alternate; }
      @keyframes eqBounce {
        from { height: 3px; }
        to { height: 11px; }
      }
      .coach-form-badge {
        display: none;
        background: rgba(243, 112, 33, 0.92);
        color: #fff;
        font-size: 11.5px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 8px;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
      }
      .coach-form-badge.visible {
        display: inline-block;
      }
      .coach-hud-top-right {
        position: absolute;
        top: 10px;
        right: 12px;
        z-index: 10;
        display: none;
        align-items: center;
        gap: 7px;
        background: rgba(24, 28, 34, 0.84);
        backdrop-filter: blur(6px);
        color: #fff;
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 700;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.2);
      }
      .coach-hud-top-right.visible {
        display: inline-flex;
      }
      .coach-hud-top-right .hud-sub {
        font-size: 10.5px;
        font-weight: 600;
        letter-spacing: 0.04em;
        color: #86efac;
        text-transform: uppercase;
      }
      #coach-greet-pill {
        position: absolute;
        left: 14px;
        bottom: 14px;
        z-index: 12;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        background: #ffffff;
        color: #1f2937;
        border: 2px solid #f37021;
        border-radius: 999px;
        padding: 8px 15px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
        transition: transform 0.15s ease, opacity 0.25s ease;
      }
      #coach-greet-pill:hover {
        transform: translateY(-1px);
      }
      #coach-greet-pill.hidden {
        opacity: 0;
        pointer-events: none;
      }
      .coach-view-switcher {
        position: absolute;
        right: 12px;
        bottom: 14px;
        z-index: 12;
        display: inline-flex;
        background: rgba(24, 28, 34, 0.78);
        backdrop-filter: blur(6px);
        padding: 3px;
        border-radius: 999px;
        gap: 2px;
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #e5e7eb;
        font-size: 11.5px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .coach-view-btn.active {
        background: #f37021;
        color: #ffffff;
      }
      #coach-stage-progress-track {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 4px;
        background: rgba(0, 0, 0, 0.12);
        z-index: 15;
        opacity: 0;
        transition: opacity 0.25s ease;
      }
      #coach-stage-progress-track.visible {
        opacity: 1;
      }
      #coach-stage-progress-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #f37021 0%, #22c55e 100%);
        transition: width 0.35s linear;
      }
      #coach-tv-btn.is-active {
        background: #ffffff !important;
        color: #f37021 !important;
        border-color: #ffffff !important;
        font-weight: 800 !important;
      }
    `;
    document.head.appendChild(style);
  }

  function probeVideoAvailability() {
    Object.keys(ASSETS.videos).forEach((key) => {
      const src = ASSETS.videos[key];
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.muted = true;
      probe.onloadedmetadata = () => {
        state.availableVideos[key] = true;
        if (state.viewMode === "full") {
          syncFullBodyMedia();
        }
      };
      probe.onerror = () => {
        state.availableVideos[key] = false;
      };
      probe.src = src;
    });
  }

  function preloadImages() {
    const urls = [
      ASSETS.jacket,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.fullBase,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    urls.forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  }

  function resolvePoseKey(input) {
    const raw = String(input || "").toLowerCase();
    if (!raw) return null;
    if (/(arm|reach|overhead|shoulder|stretch|raise)/.test(raw)) return "arms";
    if (/(side|bend|twist|lean|waist|torso)/.test(raw)) return "sidebend";
    if (/(squat|chair|knee|leg|balance|calf|heel|march)/.test(raw)) return "squat";
    if (/(breath|breathe|calm|relax|neck|chest|heart|evening)/.test(raw)) return "breathe";
    return "arms";
  }

  function getPortraitSrc() {
    if (state.expression === "calm") return ASSETS.calm;
    if (state.listening || state.expression === "listen") return ASSETS.listen;
    return ASSETS.jacket;
  }

  function syncPortrait() {
    const img = document.getElementById("coach-portrait-img");
    if (!img) return;
    const nextSrc = getPortraitSrc();
    if (!img.src.endsWith(nextSrc)) {
      img.src = nextSrc;
    }
  }

  function syncFullBodyMedia() {
    const stage = document.getElementById("coach-stage-wrap");
    const poseImg = document.getElementById("coach-full-pose-img");
    const fullVideo = document.getElementById("coach-full-video");
    if (!stage || !poseImg || !fullVideo) return;

    const poseKey = state.activePoseKey;
    const videoKey = poseKey === "sidebend" ? "arms" : (poseKey || "idle");
    const hasMp4 = Boolean(state.availableVideos[videoKey]);

    if (hasMp4) {
      const targetVideoSrc = ASSETS.videos[videoKey];
      if (state.currentFullVideoKey !== videoKey) {
        state.currentFullVideoKey = videoKey;
        fullVideo.src = targetVideoSrc;
        fullVideo.load();
      }
      fullVideo.muted = true;
      fullVideo.playsInline = true;
      fullVideo.loop = true;
      fullVideo.play().catch(() => {});
      stage.classList.add("has-full-video");
      stage.classList.remove("has-pose");
    } else {
      if (!fullVideo.paused) {
        try { fullVideo.pause(); } catch (_) {}
      }
      state.currentFullVideoKey = null;
      stage.classList.remove("has-full-video");

      if (poseKey && ASSETS.poses[poseKey]) {
        const targetPoseSrc = ASSETS.poses[poseKey];
        if (!poseImg.src.endsWith(targetPoseSrc)) {
          poseImg.src = targetPoseSrc;
        }
        stage.classList.add("has-pose");
      } else {
        stage.classList.remove("has-pose");
      }
    }
  }

  function updateStatusPill() {
    const textEl = document.getElementById("coach-live-status-text");
    if (!textEl) return;
    if (state.speaking) {
      textEl.textContent = "LIVE • Coach Speaking...";
    } else if (state.activePoseKey) {
      textEl.textContent = "LIVE • Demonstrating Form";
    } else if (state.listening) {
      textEl.textContent = "LIVE • Listening...";
    } else {
      textEl.textContent = "LIVE • Coach Ready";
    }
  }

  function setViewMode(mode) {
    const normalized = mode === "closeup" ? "closeup" : mode === "full" ? "full" : "meet";
    state.viewMode = normalized;

    const stage = document.getElementById("coach-stage-wrap");
    if (stage) {
      stage.classList.remove("view-meet", "view-closeup", "view-full");
      stage.classList.add("view-" + normalized);
    }

    document.querySelectorAll(".coach-view-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === normalized);
    });

    if (normalized === "full") {
      syncFullBodyMedia();
    } else {
      const fullVideo = document.getElementById("coach-full-video");
      if (fullVideo && !fullVideo.paused) {
        try { fullVideo.pause(); } catch (_) {}
      }
      syncPortrait();
    }
  }

  function setSpeaking(isSpeaking) {
    const next = Boolean(isSpeaking);
    state.speaking = next;
    const stage = document.getElementById("coach-stage-wrap");
    const talkVideo = document.getElementById("coach-talk-video");

    if (stage) {
      stage.classList.toggle("is-speaking", next);
    }

    if (talkVideo) {
      if (next && state.viewMode !== "full") {
        talkVideo.muted = true;
        talkVideo.playsInline = true;
        talkVideo.playbackRate = 1.0;
        talkVideo.play().catch(() => {});
      } else {
        try { talkVideo.pause(); } catch (_) {}
      }
    }

    updateStatusPill();
  }

  function setAudioLevel(level) {
    const num = Number(level) || 0;
    if (num > 0.035) {
      if (state.silenceTimer) {
        clearTimeout(state.silenceTimer);
        state.silenceTimer = null;
      }
      if (!state.speaking) {
        setSpeaking(true);
      }
    } else if (state.speaking && !state.silenceTimer) {
      state.silenceTimer = setTimeout(() => {
        state.silenceTimer = null;
        setSpeaking(false);
      }, 300);
    }
  }

  function setListening(isListening) {
    state.listening = Boolean(isListening);
    if (state.listening) {
      state.expression = "listen";
    } else if (!state.activePoseKey) {
      state.expression = "smile";
    }
    syncPortrait();
    updateStatusPill();
  }

  function setExpression(expr) {
    state.expression = expr || "smile";
    syncPortrait();
  }

  function onRoutineStep(stepInfo) {
    const title = typeof stepInfo === "string"
      ? stepInfo
      : (stepInfo && (stepInfo.title || stepInfo.name || stepInfo.pose || stepInfo.cue)) || "";
    const duration = (stepInfo && Number(stepInfo.duration || stepInfo.seconds)) || 35;

    state.activePoseKey = resolvePoseKey(title);
    state.activeLabel = title ? "Form Guide: " + title : "Form Guide: Gentle Stretch";
    state.stepTotal = duration;
    state.stepRemaining = duration;

    if (state.activePoseKey === "breathe") {
      state.expression = "calm";
    }

    const badge = document.getElementById("coach-form-badge");
    if (badge) {
      badge.textContent = state.activeLabel;
      badge.classList.add("visible");
    }

    onRoutineTick(duration, duration);
    setViewMode("full");
    updateStatusPill();
  }

  function onRoutineTick(remaining, total) {
    const rem = Math.max(0, Number(remaining) || 0);
    const tot = Math.max(rem || 1, Number(total) || state.stepTotal || 35);
    state.stepRemaining = rem;
    state.stepTotal = tot;

    const hudRight = document.getElementById("coach-hud-top-right");
    const timerText = document.getElementById("coach-hud-seconds");
    const track = document.getElementById("coach-stage-progress-track");
    const fill = document.getElementById("coach-stage-progress-fill");

    if (hudRight && timerText) {
      timerText.textContent = rem + "s";
      hudRight.classList.toggle("visible", rem > 0);
    }
    if (track && fill) {
      const pct = Math.min(100, Math.max(0, ((tot - rem) / tot) * 100));
      fill.style.width = pct.toFixed(1) + "%";
      track.classList.toggle("visible", rem > 0);
    }
  }

  function onRoutinePause() {
    const fullVideo = document.getElementById("coach-full-video");
    if (fullVideo && !fullVideo.paused) {
      try { fullVideo.pause(); } catch (_) {}
    }
  }

  function onRoutineComplete() {
    state.activePoseKey = null;
    state.activeLabel = "";
    state.expression = "smile";
    state.stepRemaining = 0;

    const badge = document.getElementById("coach-form-badge");
    if (badge) badge.classList.remove("visible");

    const hudRight = document.getElementById("coach-hud-top-right");
    if (hudRight) hudRight.classList.remove("visible");

    const track = document.getElementById("coach-stage-progress-track");
    if (track) track.classList.remove("visible");

    if (!state.tvMode) {
      setViewMode("meet");
    } else {
      syncFullBodyMedia();
    }
    syncPortrait();
    updateStatusPill();
  }

  function setTvMode(enabled) {
    state.tvMode = Boolean(enabled);
    const overlay = document.getElementById("coach-drawer-overlay");
    const tvBtn = document.getElementById("coach-tv-btn");
    if (overlay) overlay.classList.toggle("tv-mode", state.tvMode);
    if (tvBtn) tvBtn.classList.toggle("is-active", state.tvMode);
    if (state.tvMode) {
      setViewMode("full");
    }
  }

  function triggerGreeting() {
    state.audioUnlocked = true;
    state.greeted = true;
    const pill = document.getElementById("coach-greet-pill");
    if (pill) pill.classList.add("hidden");

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      setSpeaking(true);
      Promise.resolve(window.FamilyVoice.speak(GREETING_TEXT)).finally(() => {
        setSpeaking(false);
      });
    }
  }

  function startTimerSyncObserver() {
    if (state.timerObserver) return;
    state.timerObserver = setInterval(() => {
      const domTimer = document.getElementById("coach-step-timer");
      if (!domTimer) return;
      const match = String(domTimer.textContent || "").match(/(\d+)/);
      if (match) {
        const rem = parseInt(match[1], 10);
        if (rem !== state.stepRemaining) {
          if (rem > state.stepTotal) state.stepTotal = rem;
          onRoutineTick(rem, state.stepTotal || rem);
        }
      } else if (state.stepRemaining > 0) {
        onRoutineTick(0, state.stepTotal || 35);
      }
    }, 400);
  }

  function bindVoiceListeners() {
    const attach = () => {
      if (!window.FamilyVoice) return false;
      if (typeof window.FamilyVoice.addLevelListener === "function" && !window.FamilyVoice._coachUiLevelBound) {
        window.FamilyVoice._coachUiLevelBound = true;
        window.FamilyVoice.addLevelListener((lvl) => setAudioLevel(lvl));
      }
      if (typeof window.FamilyVoice.speak === "function" && !window.FamilyVoice._coachUiSpeakWrapped) {
        window.FamilyVoice._coachUiSpeakWrapped = true;
        const origSpeak = window.FamilyVoice.speak.bind(window.FamilyVoice);
        window.FamilyVoice.speak = function (text, opts) {
          setSpeaking(true);
          return Promise.resolve(origSpeak(text, opts)).finally(() => {
            setSpeaking(false);
          });
        };
      }
      return true;
    };

    if (!attach()) {
      let tries = 0;
      const poll = setInterval(() => {
        tries += 1;
        if (attach() || tries > 25) clearInterval(poll);
      }, 300);
    }
  }

  function ensureStageDom() {
    injectStyles();
    const stage = document.getElementById("coach-stage-wrap");
    if (!stage || stage.dataset.liveStageReady === "1") return;
    stage.dataset.liveStageReady = "1";
    stage.classList.add("view-" + state.viewMode);

    stage.innerHTML = `
      <img id="coach-portrait-img" class="coach-media-layer" src="${ASSETS.jacket}" alt="Wellness Coach" />
      <video id="coach-talk-video" class="coach-media-layer" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>
      <img id="coach-full-base-img" class="coach-media-layer" src="${ASSETS.fullBase}" alt="Wellness Coach Full Body" />
      <img id="coach-full-pose-img" class="coach-media-layer" src="${ASSETS.poses.arms}" alt="Guided Exercise Pose" />
      <video id="coach-full-video" class="coach-media-layer" muted playsinline loop preload="metadata"></video>

      <div class="coach-hud-top-left">
        <div class="coach-live-pill">
          <span class="coach-live-dot"></span>
          <span id="coach-live-status-text">LIVE • Coach Ready</span>
          <span class="coach-eq-bars" aria-hidden="true"><span></span><span></span><span></span></span>
        </div>
        <div id="coach-form-badge" class="coach-form-badge"></div>
      </div>

      <div id="coach-hud-top-right" class="coach-hud-top-right">
        <span id="coach-hud-seconds">35s</span>
        <span class="hud-sub">HOLD STEADY</span>
      </div>

      <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>

      <div class="coach-view-switcher" role="group" aria-label="Camera View">
        <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>
        <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
        <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
      </div>

      <div id="coach-stage-progress-track">
        <div id="coach-stage-progress-fill"></div>
      </div>
    `;

    const greetBtn = document.getElementById("coach-greet-pill");
    if (greetBtn) {
      greetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        triggerGreeting();
      });
    }

    stage.querySelectorAll(".coach-view-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setViewMode(btn.getAttribute("data-view"));
      });
    });

    const card = document.getElementById("coach-drawer-card");
    if (card && !card.dataset.stopPropBound) {
      card.dataset.stopPropBound = "1";
      card.addEventListener("click", (e) => e.stopPropagation());
    }
  }

  function open() {
    ensureStageDom();
    const overlay = document.getElementById("coach-drawer-overlay");
    if (overlay) {
      overlay.style.display = "flex";
      overlay.classList.add("open");
    }
  }

  function close() {
    const overlay = document.getElementById("coach-drawer-overlay");
    if (overlay) {
      overlay.classList.remove("open");
      overlay.style.display = "none";
    }
    setSpeaking(false);
  }

  function toggle() {
    const overlay = document.getElementById("coach-drawer-overlay");
    if (!overlay || overlay.style.display === "none" || !overlay.classList.contains("open")) {
      open();
    } else {
      close();
    }
  }

  function init() {
    ensureStageDom();
    preloadImages();
    probeVideoAvailability();
    bindVoiceListeners();
    startTimerSyncObserver();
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
    setSpeaking,
    setAudioLevel,
    setListening,
    setExpression,
    onRoutineStep,
    onRoutineTick,
    onRoutinePause,
    onRoutineComplete,
    setTvMode,
    greetOnOpen: triggerGreeting
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
