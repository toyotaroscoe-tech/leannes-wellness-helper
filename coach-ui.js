/* coach-ui.js — Photorealistic Live Video Call Stage, Smart Routine Video Detector & Smooth Voice Sync */
(function () {
  "use strict";

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const ASSETS = {
    portrait: "coach-avatar-hd.png",
    listen: "coach-listen.png",
    calm: "coach-calm.png",
    full: "coach-full.png",
    poseArms: "coach-pose-arms.png",
    poseSidebend: "coach-pose-sidebend.png",
    poseSquat: "coach-pose-squat.png",
    poseBreathe: "coach-pose-breathe.png",
    talkVideo: "coach-talk.mp4",
    videoIdle: "coach-idle.mp4",
    videoArms: "coach-arms.mp4",
    videoSquat: "coach-squat.mp4",
    videoBreathe: "coach-breathe.mp4"
  };

  const state = {
    isOpen: false,
    viewMode: "meet", // "meet" | "closeup" | "full"
    speaking: false,
    listening: false,
    expression: "smile",
    activeExercise: null, // { title, cue, kind, isHold }
    lastStepKey: "",
    remSec: 0,
    totalSec: 0,
    tvMode: false,
    greetedOnce: false,
    availableVideos: {
      idle: false,
      arms: false,
      squat: false,
      breathe: false
    },
    currentFullVideoKey: "",
    holdTimer: null,
    silenceTimer: null,
    domWatcherTimer: null
  };

  let overlayEl = null;
  let stageEl = null;
  let portraitImg = null;
  let fullImg = null;
  let talkVideo = null;
  let fullVideo = null;
  let liveBadgeText = null;
  let hudTimerPill = null;
  let hudProgressFill = null;
  let greetBtn = null;
  let eqBars = [];

  function injectStyles() {
    if (document.getElementById("coach-ui-styles")) return;
    const style = document.createElement("style");
    style.id = "coach-ui-styles";
    style.textContent = `
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(18, 22, 20, 0.56);
        backdrop-filter: blur(4px);
        z-index: 9998;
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
        max-width: 560px;
        max-height: 92vh;
        background: #ffffff;
        border-radius: 24px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #coach-drawer-overlay.tv-mode #coach-drawer-card {
        max-width: 960px;
        max-height: 96vh;
      }
      .coach-header {
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #fff;
        padding: 14px 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-shrink: 0;
      }
      .coach-header-title {
        font-size: 17px;
        font-weight: 700;
        line-height: 1.2;
      }
      .coach-header-sub {
        font-size: 12px;
        opacity: 0.92;
        margin-top: 2px;
      }
      .coach-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .coach-tv-btn {
        background: rgba(255, 255, 255, 0.22);
        color: #fff;
        border: 1px solid rgba(255, 255, 255, 0.45);
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .coach-tv-btn.active {
        background: #ffffff;
        color: #ea580c;
        border-color: #ffffff;
        box-shadow: 0 2px 8px rgba(0,0,0,0.16);
      }
      .coach-close-btn {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.22);
        color: #fff;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 256px;
        background: radial-gradient(circle at 50% 42%, #f4f1ec 0%, #e4dfd7 68%, #d6cfc5 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 1px solid #ece7df;
        transition: height 0.25s ease;
      }
      #coach-drawer-overlay.tv-mode .coach-stage-wrap {
        height: 430px;
      }
      .coach-stage-wrap.speaking {
        box-shadow: inset 0 0 0 3px rgba(34, 197, 94, 0.75);
      }
      .coach-media-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        transition: opacity 0.35s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        user-select: none;
      }
      #coach-portrait-img.view-meet,
      #coach-talk-video.view-meet {
        transform: scale(1) translateY(0%);
      }
      #coach-portrait-img.view-closeup,
      #coach-talk-video.view-closeup {
        transform: scale(1.66) translateY(15%);
      }
      #coach-full-video {
        transform: scale(1.07);
        transform-origin: center center;
      }
      .coach-hud-top-left {
        position: absolute;
        top: 10px;
        left: 12px;
        background: rgba(24, 30, 27, 0.76);
        backdrop-filter: blur(6px);
        color: #fff;
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 11.5px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 7px;
        z-index: 6;
        max-width: 60%;
      }
      .coach-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #22c55e;
        box-shadow: 0 0 8px #22c55e;
        flex-shrink: 0;
      }
      #coach-live-badge-text {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .coach-eq {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 11px;
        margin-left: 2px;
      }
      .coach-eq span {
        width: 2.5px;
        height: 3px;
        background: #86efac;
        border-radius: 2px;
        transition: height 0.1s ease;
      }
      .coach-hud-top-right {
        position: absolute;
        top: 10px;
        right: 12px;
        background: rgba(234, 88, 12, 0.92);
        color: #fff;
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 11.5px;
        font-weight: 800;
        letter-spacing: 0.3px;
        z-index: 6;
        display: none;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22);
      }
      .coach-hud-top-right.visible {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      #coach-greet-pill {
        position: absolute;
        top: 46px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(255, 255, 255, 0.96);
        color: #1f2937;
        border: 1.5px solid #f97316;
        border-radius: 999px;
        padding: 7px 15px;
        font-size: 12.5px;
        font-weight: 700;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
        cursor: pointer;
        z-index: 8;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
      }
      #coach-greet-pill:hover {
        background: #fff7ed;
      }
      .coach-view-switcher {
        position: absolute;
        bottom: 12px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(6px);
        padding: 4px;
        border-radius: 999px;
        display: flex;
        gap: 4px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
        z-index: 7;
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #374151;
        font-size: 12px;
        font-weight: 700;
        padding: 5px 13px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.16s ease;
      }
      .coach-view-btn.active {
        background: #ea580c;
        color: #ffffff;
        box-shadow: 0 2px 6px rgba(234, 88, 12, 0.35);
      }
      .coach-progress-track {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 4px;
        background: rgba(0, 0, 0, 0.12);
        z-index: 8;
        display: none;
      }
      .coach-progress-track.visible {
        display: block;
      }
      .coach-progress-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #f97316, #22c55e);
        transition: width 0.35s linear;
      }
      #coach-body {
        padding: 14px 16px 18px;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .coach-section-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.6px;
        color: #ea580c;
        text-transform: uppercase;
      }
      .coach-status-chip {
        color: #16a34a;
        font-size: 10.5px;
      }
      .coach-ask-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-ask-input {
        flex: 1;
        border: 1.5px solid #e5e7eb;
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 14px;
        outline: none;
      }
      #coach-ask-input:focus {
        border-color: #f97316;
      }
      #coach-ask-mic {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        border: 1.5px solid #e5e7eb;
        background: #f9fafb;
        cursor: pointer;
        font-size: 16px;
      }
      #coach-ask-send {
        background: #ea580c;
        color: #fff;
        border: none;
        border-radius: 12px;
        padding: 10px 16px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
      }
      #coach-reply-box {
        background: #fffbeb;
        border: 1px solid #fde68a;
        border-radius: 14px;
        padding: 11px 13px;
        font-size: 13.5px;
        line-height: 1.45;
        color: #1f2937;
        display: none;
      }
      #coach-reply-box.visible {
        display: block;
      }
      #coach-routines-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .coach-voice-toggle-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 12px;
        padding: 9px 12px;
        font-size: 13px;
        font-weight: 700;
        color: #374151;
        cursor: pointer;
      }
      #coach-voice-panel {
        display: none;
        flex-direction: column;
        gap: 10px;
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
        padding: 12px;
      }
      #coach-voice-panel.open {
        display: flex;
      }
    `;
    document.head.appendChild(style);
  }

  function probeVideo(url, key) {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = function () {
      state.availableVideos[key] = true;
      if (state.viewMode === "full") {
        updateFullBodyDisplay();
      }
    };
    v.onerror = function () {
      state.availableVideos[key] = false;
    };
    v.src = url;
  }

  function probeAllVideos() {
    probeVideo(ASSETS.videoIdle, "idle");
    probeVideo(ASSETS.videoArms, "arms");
    probeVideo(ASSETS.videoSquat, "squat");
    probeVideo(ASSETS.videoBreathe, "breathe");
  }

  function classifyExercise(title, cue) {
    const text = ((title || "") + " " + (cue || "")).toLowerCase();
    if (/squat|knee|heel|balance|calf|chair|march|leg/.test(text)) {
      return { kind: "squat", isHold: false, fallbackPose: ASSETS.poseSquat };
    }
    if (/side\s*bend|twist|ribcage|torso/.test(text)) {
      return { kind: "arms", isHold: true, fallbackPose: ASSETS.poseSidebend };
    }
    if (/arm|reach|overhead|shoulder\s*stretch/.test(text)) {
      return { kind: "arms", isHold: true, fallbackPose: ASSETS.poseArms };
    }
    if (/roll/.test(text)) {
      return { kind: "arms", isHold: false, fallbackPose: ASSETS.poseArms };
    }
    if (/neck|tilt|breath|breathe|chest|relax|unwind|tension|heart|belly/.test(text)) {
      return { kind: "breathe", isHold: !/deep\s*breath|slow\s*breath/.test(text), fallbackPose: ASSETS.poseBreathe };
    }
    return { kind: "arms", isHold: true, fallbackPose: ASSETS.poseArms };
  }

  function buildDom() {
    if (document.getElementById("coach-drawer-overlay")) {
      overlayEl = document.getElementById("coach-drawer-overlay");
      return;
    }
    injectStyles();

    overlayEl = document.createElement("div");
    overlayEl.id = "coach-drawer-overlay";
    overlayEl.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Leanne's Wellness Coach">
        <div class="coach-header">
          <div>
            <div class="coach-header-title">Leanne's Wellness Coach</div>
            <div class="coach-header-sub">Gentle Movement &amp; Everyday Support</div>
          </div>
          <div class="coach-header-actions">
            <button type="button" id="coach-tv-btn" class="coach-tv-btn">TV View</button>
            <button type="button" id="coach-close-btn" class="coach-close-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div class="coach-stage-wrap" id="coach-stage-wrap">
          <img id="coach-portrait-img" class="coach-media-layer view-meet" src="${ASSETS.portrait}" alt="Wellness Coach" />
          <video id="coach-talk-video" class="coach-media-layer view-meet" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto" style="opacity:0;"></video>

          <img id="coach-full-img" class="coach-media-layer" src="${ASSETS.full}" alt="Full Body Coach" style="opacity:0;" />
          <video id="coach-full-video" class="coach-media-layer" muted playsinline preload="auto" style="opacity:0;"></video>

          <div class="coach-hud-top-left">
            <span class="coach-live-dot"></span>
            <span id="coach-live-badge-text">LIVE • Coach Ready</span>
            <span class="coach-eq" id="coach-eq">
              <span></span><span></span><span></span><span></span>
            </span>
          </div>

          <div class="coach-hud-top-right" id="coach-hud-timer-pill">35s • HOLD STRETCH</div>

          <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>

          <div class="coach-view-switcher" role="tablist">
            <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>

          <div class="coach-progress-track" id="coach-progress-track">
            <div class="coach-progress-fill" id="coach-progress-fill"></div>
          </div>
        </div>

        <div id="coach-body">
          <div class="coach-section-row">
            <span>ASK COACH OR LOG BY VOICE</span>
            <span class="coach-status-chip">OFFLINE + AI READY</span>
          </div>
          <div class="coach-ask-row">
            <input type="text" id="coach-ask-input" placeholder="Ask about energy, gentle stretches, sleep..." />
            <button type="button" id="coach-ask-mic" title="Voice input">🎤</button>
            <button type="button" id="coach-ask-send">Send</button>
          </div>
          <div id="coach-reply-box"></div>

          <div class="coach-section-row" style="margin-top:4px;">
            <span>GUIDED MOVEMENT ROUTINES</span>
          </div>
          <div id="coach-routines-list"></div>

          <div class="coach-voice-toggle-bar" id="coach-voice-toggle">
            <span>🎙️ Voice &amp; AI Key Setup</span>
            <span id="coach-voice-arrow">Show ▼</span>
          </div>
          <div id="coach-voice-panel">
            <div id="family-voice-picker-mount"></div>
            <div id="family-voice-picker"></div>
            <div id="coach-fallback-keys"></div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlayEl);

    stageEl = document.getElementById("coach-stage-wrap");
    portraitImg = document.getElementById("coach-portrait-img");
    fullImg = document.getElementById("coach-full-img");
    talkVideo = document.getElementById("coach-talk-video");
    fullVideo = document.getElementById("coach-full-video");
    liveBadgeText = document.getElementById("coach-live-badge-text");
    hudTimerPill = document.getElementById("coach-hud-timer-pill");
    hudProgressFill = document.getElementById("coach-progress-fill");
    greetBtn = document.getElementById("coach-greet-pill");
    eqBars = Array.from(document.querySelectorAll("#coach-eq span"));

    const card = document.getElementById("coach-drawer-card");
    card.addEventListener("click", function (e) {
      e.stopPropagation();
    });

    overlayEl.addEventListener("click", function (e) {
      if (e.target === overlayEl) closeDrawer();
    });

    document.getElementById("coach-close-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      closeDrawer();
    });

    const tvBtn = document.getElementById("coach-tv-btn");
    tvBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    greetBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      greetBtn.style.display = "none";
      state.greetedOnce = true;
      speakGreeting();
    });

    document.querySelectorAll(".coach-view-btn").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        setViewMode(btn.getAttribute("data-view"));
      });
    });

    const voiceToggle = document.getElementById("coach-voice-toggle");
    const voicePanel = document.getElementById("coach-voice-panel");
    const voiceArrow = document.getElementById("coach-voice-arrow");
    voiceToggle.addEventListener("click", function (e) {
      e.stopPropagation();
      const opening = !voicePanel.classList.contains("open");
      voicePanel.classList.toggle("open", opening);
      voiceArrow.textContent = opening ? "Hide ▲" : "Show ▼";
      if (opening && window.FamilyVoice && typeof window.FamilyVoice.mountPicker === "function") {
        const mount = document.getElementById("family-voice-picker-mount");
        if (mount && !mount.hasChildNodes()) {
          window.FamilyVoice.mountPicker(mount);
        }
      }
    });

    fullVideo.addEventListener("timeupdate", function () {
      if (!state.activeExercise || !state.activeExercise.isHold) return;
      if (fullVideo.currentTime >= 2.25 && !fullVideo.paused) {
        fullVideo.pause();
      }
    });

    fullVideo.addEventListener("ended", function () {
      if (state.activeExercise && state.activeExercise.isHold) {
        fullVideo.pause();
      } else {
        fullVideo.currentTime = 0;
        fullVideo.play().catch(function () {});
      }
    });
  }

  function speakGreeting() {
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      setSpeaking(true);
      Promise.resolve(window.FamilyVoice.speak(GREETING_TEXT))
        .catch(function () {})
        .finally(function () {
          setTimeout(function () {
            setSpeaking(false);
          }, 260);
        });
    }
  }

  function setViewMode(mode) {
    if (!mode) return;
    state.viewMode = mode;
    document.querySelectorAll(".coach-view-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-view") === mode);
    });

    if (mode === "meet" || mode === "closeup") {
      const cls = mode === "closeup" ? "coach-media-layer view-closeup" : "coach-media-layer view-meet";
      portraitImg.className = cls;
      talkVideo.className = cls;

      fullImg.style.opacity = "0";
      fullVideo.style.opacity = "0";
      try { fullVideo.pause(); } catch (_) {}

      portraitImg.style.opacity = "1";
      syncTalkVideo();
    } else if (mode === "full") {
      portraitImg.style.opacity = "0";
      talkVideo.style.opacity = "0";
      try { talkVideo.pause(); } catch (_) {}
      updateFullBodyDisplay();
    }
  }

  function updateFullBodyDisplay() {
    if (state.viewMode !== "full") return;

    let desiredKey = "idle";
    let fallbackImg = ASSETS.full;
    let isHold = false;

    if (state.activeExercise) {
      desiredKey = state.activeExercise.kind;
      fallbackImg = state.activeExercise.fallbackPose || ASSETS.poseArms;
      isHold = !!state.activeExercise.isHold;
    }

    if (state.availableVideos[desiredKey]) {
      const srcMap = {
        idle: ASSETS.videoIdle,
        arms: ASSETS.videoArms,
        squat: ASSETS.videoSquat,
        breathe: ASSETS.videoBreathe
      };
      const targetSrc = srcMap[desiredKey];
      fullImg.style.opacity = "0";
      fullVideo.style.opacity = "1";
      fullVideo.loop = !isHold;
      fullVideo.playbackRate = isHold ? 0.92 : 0.82;

      const stepSignature = desiredKey + ":" + (state.activeExercise ? state.activeExercise.title : "idle");
      if (state.currentFullVideoKey !== stepSignature) {
        state.currentFullVideoKey = stepSignature;
        if (!fullVideo.src || !fullVideo.src.endsWith(targetSrc)) {
          fullVideo.src = targetSrc;
        }
        fullVideo.currentTime = 0;
        fullVideo.play().catch(function () {});
      } else if (fullVideo.paused && !isHold) {
        fullVideo.play().catch(function () {});
      }
    } else {
      fullVideo.style.opacity = "0";
      try { fullVideo.pause(); } catch (_) {}
      fullImg.src = fallbackImg;
      fullImg.style.opacity = "1";
    }
  }

  function syncTalkVideo() {
    if (!talkVideo || !portraitImg) return;
    if (state.viewMode === "full") {
      talkVideo.style.opacity = "0";
      try { talkVideo.pause(); } catch (_) {}
      return;
    }
    if (state.speaking) {
      talkVideo.playbackRate = 1.0;
      talkVideo.style.opacity = "1";
      talkVideo.play().catch(function () {});
    } else {
      talkVideo.style.opacity = "0";
      setTimeout(function () {
        if (!state.speaking) {
          try { talkVideo.pause(); } catch (_) {}
        }
      }, 240);
    }
  }

  function updatePortraitExpression() {
    if (!portraitImg) return;
    if (state.expression === "calm") {
      portraitImg.src = ASSETS.calm;
    } else if (state.listening || state.expression === "listen") {
      portraitImg.src = ASSETS.listen;
    } else {
      portraitImg.src = ASSETS.portrait;
    }
  }

  function setSpeaking(flag) {
    state.speaking = !!flag;
    if (stageEl) stageEl.classList.toggle("speaking", state.speaking);
    if (liveBadgeText) {
      if (state.speaking) {
        liveBadgeText.textContent = "LIVE • Coach Speaking...";
      } else if (state.activeExercise) {
        liveBadgeText.textContent = "LIVE • " + state.activeExercise.title;
      } else {
        liveBadgeText.textContent = "LIVE • Coach Ready";
      }
    }
    if (!state.speaking && eqBars.length) {
      eqBars.forEach(function (b) { b.style.height = "3px"; });
    }
    syncTalkVideo();
  }

  function setAudioLevel(level) {
    const lv = Number(level) || 0;
    if (eqBars.length) {
      const heights = [
        Math.max(3, Math.min(12, 3 + lv * 26)),
        Math.max(3, Math.min(12, 3 + lv * 34)),
        Math.max(3, Math.min(12, 3 + lv * 22)),
        Math.max(3, Math.min(12, 3 + lv * 30))
      ];
      eqBars.forEach(function (b, idx) {
        b.style.height = heights[idx] + "px";
      });
    }
    if (lv > 0.04) {
      clearTimeout(state.silenceTimer);
      if (!state.speaking) setSpeaking(true);
      state.silenceTimer = setTimeout(function () {
        setSpeaking(false);
      }, 360);
    }
  }

  function setListening(flag) {
    state.listening = !!flag;
    updatePortraitExpression();
  }

  function setExpression(expr) {
    state.expression = expr || "smile";
    updatePortraitExpression();
  }

  function onRoutineStep(stepArg) {
    let title = "";
    let cue = "";
    let duration = 35;

    if (typeof stepArg === "string") {
      title = stepArg;
    } else if (stepArg && typeof stepArg === "object") {
      title = stepArg.title || stepArg.name || stepArg.stepTitle || "";
      cue = stepArg.cue || stepArg.description || stepArg.instruction || "";
      duration = Number(stepArg.duration || stepArg.seconds || stepArg.rem || 35) || 35;
    }

    if (!title) return;
    const classified = classifyExercise(title, cue);
    state.activeExercise = {
      title: title,
      cue: cue,
      kind: classified.kind,
      isHold: classified.isHold,
      fallbackPose: classified.fallbackPose
    };
    state.totalSec = duration;
    state.remSec = duration;

    if (liveBadgeText && !state.speaking) {
      liveBadgeText.textContent = "LIVE • " + title;
    }
    if (hudTimerPill) {
      hudTimerPill.textContent = duration + "s • " + (classified.isHold ? "HOLD STRETCH" : "FOLLOW PACE");
      hudTimerPill.classList.add("visible");
    }
    const track = document.getElementById("coach-progress-track");
    if (track) track.classList.add("visible");
    if (hudProgressFill) hudProgressFill.style.width = "0%";

    setViewMode("full");
    updateFullBodyDisplay();
  }

  function onRoutineTick(rem, total) {
    const r = Number(rem);
    const t = Number(total) || state.totalSec || 35;
    if (!isNaN(r) && state.activeExercise) {
      state.remSec = r;
      state.totalSec = t;
      if (hudTimerPill) {
        hudTimerPill.textContent = Math.max(0, Math.ceil(r)) + "s • " + (state.activeExercise.isHold ? "HOLD STRETCH" : "FOLLOW PACE");
        hudTimerPill.classList.add("visible");
      }
      if (hudProgressFill && t > 0) {
        const pct = Math.max(0, Math.min(100, ((t - r) / t) * 100));
        hudProgressFill.style.width = pct.toFixed(1) + "%";
      }
    }
  }

  function onRoutinePause(isPaused) {
    if (!fullVideo) return;
    if (isPaused) {
      try { fullVideo.pause(); } catch (_) {}
    } else if (state.activeExercise && !state.activeExercise.isHold) {
      fullVideo.play().catch(function () {});
    }
  }

  function onRoutineComplete() {
    state.activeExercise = null;
    state.lastStepKey = "";
    state.currentFullVideoKey = "";
    if (hudTimerPill) hudTimerPill.classList.remove("visible");
    const track = document.getElementById("coach-progress-track");
    if (track) track.classList.remove("visible");
    if (liveBadgeText) liveBadgeText.textContent = "LIVE • Wonderful Job!";
    setExpression("smile");
    if (state.viewMode === "full") {
      updateFullBodyDisplay();
    }
  }

  function startSmartDomWatcher() {
    if (state.domWatcherTimer) return;
    state.domWatcherTimer = setInterval(function () {
      const body = document.getElementById("coach-body");
      if (!body) return;

      const text = body.innerText || "";
      const stepMatch = text.match(/STEP\s+(\d+)\s+OF\s+(\d+)/i);
      const timerMatch = text.match(/\b(\d{1,3})s\b/);

      if (stepMatch) {
        const lines = text
          .split("\n")
          .map(function (l) { return l.trim(); })
          .filter(Boolean);
        const stepIdx = lines.findIndex(function (l) {
          return /STEP\s+\d+\s+OF\s+\d+/i.test(l);
        });

        let detectedTitle = "";
        let detectedCue = "";
        for (let i = stepIdx + 1; i < lines.length; i++) {
          const line = lines[i];
          if (/^\d{1,3}s$/i.test(line)) continue;
          if (/^(pause|resume|next step|done|voice\s*&)/i.test(line)) break;
          if (!detectedTitle) {
            detectedTitle = line;
          } else if (!detectedCue) {
            detectedCue = line;
            break;
          }
        }

        const rem = timerMatch ? parseInt(timerMatch[1], 10) : 35;
        const stepKey = stepMatch[0] + "|" + detectedTitle;

        if (detectedTitle && state.lastStepKey !== stepKey) {
          state.lastStepKey = stepKey;
          onRoutineStep({ title: detectedTitle, cue: detectedCue, duration: rem || 35 });
        } else if (state.activeExercise && timerMatch) {
          onRoutineTick(rem, state.totalSec || Math.max(rem, 35));
        }
      } else if (state.activeExercise) {
        onRoutineComplete();
      }
    }, 350);
  }

  function setTvMode(flag) {
    state.tvMode = !!flag;
    if (overlayEl) overlayEl.classList.toggle("tv-mode", state.tvMode);
    const tvBtn = document.getElementById("coach-tv-btn");
    if (tvBtn) tvBtn.classList.toggle("active", state.tvMode);
    if (state.tvMode) setViewMode("full");
  }

  function openDrawer() {
    buildDom();
    state.isOpen = true;
    overlayEl.classList.add("open");
    if (greetBtn && !state.greetedOnce) {
      greetBtn.style.display = "inline-flex";
    }
  }

  function closeDrawer() {
    state.isOpen = false;
    if (overlayEl) overlayEl.classList.remove("open");
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  function bindHostButtons() {
    document.addEventListener(
      "click",
      function (e) {
        const target = e.target && e.target.closest("button, a, [role='button'], .card");
        if (!target) return;
        if (overlayEl && overlayEl.contains(target)) return;
        const txt = (target.innerText || target.getAttribute("aria-label") || "").trim().toLowerCase();
        if (
          txt.includes("coach ready") ||
          txt.includes("wellness coach") ||
          (txt === "open" || txt === "open →" || txt === "open >")
        ) {
          e.preventDefault();
          openDrawer();
        }
      },
      true
    );
  }

  function init() {
    buildDom();
    probeAllVideos();
    bindHostButtons();
    startSmartDomWatcher();

    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === "function") {
      window.FamilyVoice.addLevelListener(setAudioLevel);
    }
  }

  window.CoachUI = {
    init: init,
    open: openDrawer,
    openDrawer: openDrawer,
    show: openDrawer,
    close: closeDrawer,
    closeDrawer: closeDrawer,
    hide: closeDrawer,
    toggle: toggleDrawer,
    setViewMode: setViewMode,
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    setListening: setListening,
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutineTick: onRoutineTick,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: function () {
      openDrawer();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
