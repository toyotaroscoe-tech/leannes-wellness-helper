// coach-ui.js — Photorealistic 3-View Stage, Warm Greeting & First-Click Safe Controls

(function () {
  if (window.__CoachUIInitialized) return;
  window.__CoachUIInitialized = true;

  var GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  var ASSETS = {
    portrait: "coach-avatar-hd.png",
    portraitFallback: "coach-avatar.png",
    listen: "coach-listen.png",
    calm: "coach-calm.png",
    fullBase: "coach-full.png",
    talkVideo: "coach-talk.mp4",
    poses: {
      arms: "coach-pose-arms.png",
      sidebend: "coach-pose-sidebend.png",
      squat: "coach-pose-squat.png",
      breathe: "coach-pose-breathe.png"
    }
  };

  var state = {
    viewMode: "meet", // "meet" (Jacket), "closeup" (Close-Up), "full" (Full Body)
    expression: "smile", // "smile", "listen", "calm"
    speaking: false,
    audioStarted: false,
    activePoseKey: null,
    activePoseLabel: "",
    poseMirrored: false,
    tvMode: false,
    greetedOnce: false,
    lastAudioTs: 0,
    silenceTimer: null,
    mirrorTimer: null,
    videoHooksAttached: false
  };

  var els = {};

  function injectStyles() {
    if (document.getElementById("coach-ui-styles")) return;
    var style = document.createElement("style");
    style.id = "coach-ui-styles";
    style.textContent = [
      "#coach-drawer-overlay {",
      "  position: fixed; inset: 0; z-index: 9990;",
      "  background: rgba(15, 23, 42, 0.52); backdrop-filter: blur(4px);",
      "  display: none; align-items: center; justify-content: center;",
      "  padding: 12px; box-sizing: border-box;",
      "}",
      "#coach-drawer-overlay.open { display: flex; }",
      "#coach-drawer-card {",
      "  width: 100%; max-width: 580px; max-height: 92vh;",
      "  background: #ffffff; border-radius: 22px;",
      "  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.32);",
      "  display: flex; flex-direction: column; overflow: hidden;",
      "  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;",
      "}",
      "#coach-drawer-overlay.tv-mode #coach-drawer-card {",
      "  max-width: 960px; max-height: 96vh;",
      "}",
      ".coach-header {",
      "  background: linear-gradient(135deg, #F37021 0%, #ea580c 100%);",
      "  color: #ffffff; padding: 13px 16px;",
      "  display: flex; align-items: center; justify-content: space-between;",
      "  flex-shrink: 0;",
      "}",
      ".coach-header-title { font-size: 16px; font-weight: 700; line-height: 1.2; }",
      ".coach-header-sub { font-size: 11.5px; opacity: 0.92; margin-top: 2px; }",
      ".coach-header-actions { display: flex; align-items: center; gap: 7px; }",
      ".coach-hdr-btn {",
      "  background: rgba(255,255,255,0.2); border: 1px solid rgba(255,255,255,0.35);",
      "  color: #fff; font-size: 12px; font-weight: 600; padding: 5px 11px;",
      "  border-radius: 999px; cursor: pointer; transition: background 0.15s;",
      "}",
      ".coach-hdr-btn:hover { background: rgba(255,255,255,0.32); }",
      ".coach-hdr-close {",
      "  width: 28px; height: 28px; border-radius: 50%;",
      "  background: rgba(255,255,255,0.22); border: none; color: #fff;",
      "  font-size: 15px; font-weight: 700; cursor: pointer;",
      "  display: flex; align-items: center; justify-content: center;",
      "}",
      "#coach-stage-wrap {",
      "  position: relative; width: 100%; height: 255px;",
      "  background: radial-gradient(circle at 50% 35%, #f8fafc 0%, #e2e8f0 100%);",
      "  border-bottom: 1px solid #e2e8f0; overflow: hidden; flex-shrink: 0;",
      "  transition: height 0.35s cubic-bezier(0.4, 0, 0.2, 1);",
      "}",
      "#coach-stage-wrap.view-full { height: 365px; }",
      "#coach-drawer-overlay.tv-mode #coach-stage-wrap.view-full { height: 460px; }",
      "#coach-stage-wrap.is-speaking {",
      "  box-shadow: inset 0 0 0 3px #78BE20;",
      "}",
      ".coach-media-layer {",
      "  position: absolute; inset: 0; width: 100%; height: 100%;",
      "  object-fit: contain; object-position: center bottom;",
      "  pointer-events: none; user-select: none;",
      "  transition: opacity 0.45s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);",
      "}",
      "@keyframes coachBreath {",
      "  0%, 100% { transform: translateY(0px) scale(1); }",
      "  50% { transform: translateY(-2.5px) scale(1.008); }",
      "}",
      ".coach-breathing { animation: coachBreath 5.8s ease-in-out infinite; }",
      "#coach-portrait-img.view-closeup {",
      "  transform: scale(1.48) translateY(15%);",
      "  transform-origin: center 22%;",
      "}",
      "#coach-talk-video {",
      "  opacity: 0; z-index: 3;",
      "  transition: opacity 0.22s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);",
      "}",
      "#coach-talk-video.visible { opacity: 1; }",
      "#coach-talk-video.view-closeup {",
      "  transform: scale(1.48) translateY(15%);",
      "  transform-origin: center 22%;",
      "}",
      "#coach-full-base, #coach-full-pose {",
      "  opacity: 0; z-index: 2;",
      "  transition: opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1), transform 1.2s ease;",
      "}",
      "#coach-full-base.visible, #coach-full-pose.visible { opacity: 1; }",
      "#coach-full-pose.mirrored { transform: scaleX(-1); }",
      ".coach-status-pill {",
      "  position: absolute; top: 10px; left: 12px; z-index: 6;",
      "  background: rgba(15, 23, 42, 0.68); color: #fff;",
      "  font-size: 11.5px; font-weight: 600; padding: 5px 11px;",
      "  border-radius: 999px; display: flex; align-items: center; gap: 6px;",
      "  backdrop-filter: blur(4px);",
      "}",
      ".coach-eq-bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 11px; }",
      ".coach-eq-bars span {",
      "  width: 2.5px; height: 4px; background: #94a3b8; border-radius: 2px;",
      "  transition: height 0.12s ease, background 0.15s ease;",
      "}",
      "#coach-stage-wrap.is-speaking .coach-eq-bars span { background: #78BE20; }",
      "#coach-greet-btn {",
      "  position: absolute; bottom: 12px; left: 12px; z-index: 8;",
      "  background: linear-gradient(135deg, #F37021 0%, #ea580c 100%);",
      "  color: #fff; border: 2px solid #ffffff; border-radius: 999px;",
      "  padding: 7px 14px; font-size: 12.5px; font-weight: 700;",
      "  cursor: pointer; box-shadow: 0 6px 18px rgba(243, 112, 33, 0.42);",
      "  display: inline-flex; align-items: center; gap: 6px;",
      "  transition: transform 0.15s ease, opacity 0.2s ease;",
      "}",
      "#coach-greet-btn:hover { transform: scale(1.03); }",
      "#coach-greet-btn.hidden { opacity: 0; pointer-events: none; }",
      ".coach-view-switcher {",
      "  position: absolute; bottom: 12px; right: 12px; z-index: 7;",
      "  background: rgba(15, 23, 42, 0.72); padding: 3px; border-radius: 999px;",
      "  display: inline-flex; gap: 2px; backdrop-filter: blur(4px);",
      "}",
      ".coach-view-btn {",
      "  border: none; background: transparent; color: #e2e8f0;",
      "  font-size: 11px; font-weight: 600; padding: 4px 10px;",
      "  border-radius: 999px; cursor: pointer; transition: all 0.15s;",
      "}",
      ".coach-view-btn.active { background: #F37021; color: #ffffff; }",
      "#coach-body {",
      "  padding: 14px 16px 18px; overflow-y: auto; flex: 1;",
      "  display: flex; flex-direction: column; gap: 14px;",
      "}",
      ".coach-card {",
      "  background: #f8fafc; border: 1px solid #e2e8f0;",
      "  border-radius: 14px; padding: 12px 14px;",
      "}",
      ".coach-section-title {",
      "  font-size: 13px; font-weight: 700; color: #1e293b; margin: 0 0 8px 0;",
      "}",
      ".coach-chat-row { display: flex; gap: 8px; align-items: center; }",
      "#coach-chat-input {",
      "  flex: 1; border: 1px solid #cbd5e1; border-radius: 10px;",
      "  padding: 9px 12px; font-size: 13.5px; background: #fff; color: #0f172a;",
      "}",
      "#coach-mic-btn {",
      "  width: 38px; height: 38px; border-radius: 10px;",
      "  border: 1px solid #cbd5e1; background: #fff; cursor: pointer;",
      "  font-size: 15px; display: flex; align-items: center; justify-content: center;",
      "}",
      "#coach-mic-btn.listening { background: #fef2f2; border-color: #ef4444; }",
      "#coach-send-btn {",
      "  background: #F37021; color: #fff; border: none; border-radius: 10px;",
      "  padding: 9px 16px; font-size: 13.5px; font-weight: 700; cursor: pointer;",
      "}",
      "#coach-chat-log {",
      "  margin-top: 8px; display: flex; flex-direction: column; gap: 6px;",
      "  max-height: 150px; overflow-y: auto;",
      "}",
      ".coach-msg-bubble {",
      "  font-size: 13px; line-height: 1.42; padding: 8px 11px; border-radius: 11px;",
      "}",
      ".coach-msg-user { background: #ffedd5; color: #7c2d12; align-self: flex-end; max-width: 85%; }",
      ".coach-msg-ai { background: #ffffff; border: 1px solid #e2e8f0; color: #1e293b; align-self: flex-start; max-width: 92%; }",
      "#coach-routine-list { display: grid; grid-template-columns: 1fr; gap: 8px; }",
      ".coach-routine-item {",
      "  background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;",
      "  padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px;",
      "}",
      ".coach-routine-start {",
      "  background: #78BE20; color: #fff; border: none; border-radius: 999px;",
      "  padding: 6px 14px; font-size: 12px; font-weight: 700; cursor: pointer; flex-shrink: 0;",
      "}",
      "#coach-active-step {",
      "  display: none; background: #f0fdf4; border: 1px solid #bbf7d0;",
      "  border-radius: 14px; padding: 12px 14px;",
      "}",
      "#coach-active-step.active { display: block; }",
      ".coach-step-controls { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }",
      ".coach-step-btn {",
      "  border: 1px solid #cbd5e1; background: #fff; color: #0f172a;",
      "  border-radius: 999px; padding: 6px 13px; font-size: 12px; font-weight: 600; cursor: pointer;",
      "}",
      ".coach-step-btn.primary { background: #78BE20; color: #fff; border-color: #78BE20; }",
      "#coach-voice-panel { display: none; }",
      "#coach-voice-panel.open { display: block; }"
    ].join("\n");
    document.head.appendChild(style);
  }

  function preloadAssets() {
    var urls = [
      ASSETS.portrait,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.fullBase,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    urls.forEach(function (src) {
      var img = new Image();
      img.src = src;
    });
  }

  function buildDOM() {
    if (document.getElementById("coach-drawer-overlay")) return;

    var overlay = document.createElement("div");
    overlay.id = "coach-drawer-overlay";
    overlay.innerHTML = [
      '<div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">',
      '  <div class="coach-header">',
      '    <div>',
      '      <div class="coach-header-title">Wellness Coach</div>',
      '      <div class="coach-header-sub">Guided Movement &amp; Gentle Check-Ins</div>',
      '    </div>',
      '    <div class="coach-header-actions">',
      '      <button type="button" class="coach-hdr-btn" id="coach-tv-btn">TV View</button>',
      '      <button type="button" class="coach-hdr-btn" id="coach-voice-btn">Voice &amp; Key</button>',
      '      <button type="button" class="coach-hdr-close" id="coach-close-btn" aria-label="Close">✕</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-stage-wrap">',
      '    <div class="coach-status-pill" id="coach-status-pill">',
      '      <span class="coach-eq-bars" id="coach-eq-bars"><span></span><span></span><span></span></span>',
      '      <span id="coach-status-text">Coach Ready</span>',
      '    </div>',
      '    <img id="coach-portrait-img" class="coach-media-layer coach-breathing" src="' + ASSETS.portrait + '" alt="Wellness Coach" />',
      '    <video id="coach-talk-video" class="coach-media-layer" src="' + ASSETS.talkVideo + '" muted loop playsinline preload="auto"></video>',
      '    <img id="coach-full-base" class="coach-media-layer coach-breathing" src="' + ASSETS.fullBase + '" alt="Full Body Coach" />',
      '    <img id="coach-full-pose" class="coach-media-layer" src="' + ASSETS.poses.arms + '" alt="Exercise Pose" />',
      '    <button type="button" id="coach-greet-btn">👋 Tap to Hear Greeting</button>',
      '    <div class="coach-view-switcher" role="group" aria-label="Camera View">',
      '      <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-body">',
      '    <div class="coach-card" id="coach-voice-panel">',
      '      <div class="coach-section-title">Coach Voice &amp; AI Settings</div>',
      '      <div id="family-voice-picker-mount"></div>',
      '    </div>',
      '    <div class="coach-card" id="coach-active-step">',
      '      <div style="display:flex;justify-content:space-between;align-items:center;">',
      '        <strong id="coach-step-title" style="font-size:14px;color:#14532d;">Step</strong>',
      '        <span id="coach-step-timer" style="font-size:15px;font-weight:800;color:#15803d;">0:30</span>',
      '      </div>',
      '      <p id="coach-step-cue" style="margin:6px 0 0;font-size:13px;color:#1e293b;line-height:1.4;"></p>',
      '      <div class="coach-step-controls">',
      '        <button type="button" class="coach-step-btn" id="coach-step-pause">Pause</button>',
      '        <button type="button" class="coach-step-btn" id="coach-step-next">Next Step</button>',
      '        <button type="button" class="coach-step-btn primary" id="coach-step-done">Done</button>',
      '      </div>',
      '    </div>',
      '    <div class="coach-card">',
      '      <div class="coach-section-title">Ask Coach or Log by Voice</div>',
      '      <div class="coach-chat-row">',
      '        <input type="text" id="coach-chat-input" placeholder="Ask about a stretch, energy, or check-in..." />',
      '        <button type="button" id="coach-mic-btn" title="Speak">🎤</button>',
      '        <button type="button" id="coach-send-btn">Send</button>',
      '      </div>',
      '      <div id="coach-chat-log"></div>',
      '    </div>',
      '    <div class="coach-card">',
      '      <div class="coach-section-title">Guided Movement Routines</div>',
      '      <div id="coach-routine-list"></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("\n");

    document.body.appendChild(overlay);

    els.overlay = overlay;
    els.card = document.getElementById("coach-drawer-card");
    els.stage = document.getElementById("coach-stage-wrap");
    els.statusText = document.getElementById("coach-status-text");
    els.eqBars = document.getElementById("coach-eq-bars").querySelectorAll("span");
    els.portrait = document.getElementById("coach-portrait-img");
    els.talkVideo = document.getElementById("coach-talk-video");
    els.fullBase = document.getElementById("coach-full-base");
    els.fullPose = document.getElementById("coach-full-pose");
    els.greetBtn = document.getElementById("coach-greet-btn");
    els.voicePanel = document.getElementById("coach-voice-panel");
    els.chatInput = document.getElementById("coach-chat-input");

    els.portrait.onerror = function () {
      if (els.portrait.src.indexOf(ASSETS.portraitFallback) === -1) {
        els.portrait.src = ASSETS.portraitFallback;
      }
    };

    // Stop clicks inside the card from bubbling to backdrop or document listeners
    els.card.addEventListener("click", function (e) {
      e.stopPropagation();
    });

    // Backdrop click closes drawer cleanly
    els.overlay.addEventListener("click", function (e) {
      if (e.target === els.overlay) {
        closeDrawer();
      }
    });

    document.getElementById("coach-close-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      closeDrawer();
    });

    document.getElementById("coach-tv-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    document.getElementById("coach-voice-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      els.voicePanel.classList.toggle("open");
    });

    var viewBtns = overlay.querySelectorAll(".coach-view-btn");
    viewBtns.forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        setViewMode(btn.getAttribute("data-view"));
      });
    });

    els.greetBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      triggerGreeting(true);
    });

    els.chatInput.addEventListener("focus", function () {
      setExpression("listen");
    });
    els.chatInput.addEventListener("blur", function () {
      if (!state.speaking) setExpression("smile");
    });

    try {
      els.talkVideo.muted = true;
      els.talkVideo.playsInline = true;
      els.talkVideo.load();
    } catch (_) {}
  }

  function renderStage() {
    if (!els.stage) return;

    var isFull = state.viewMode === "full";
    var isCloseup = state.viewMode === "closeup";

    els.stage.classList.toggle("view-full", isFull);

    // Update active view pill
    var viewBtns = els.overlay.querySelectorAll(".coach-view-btn");
    viewBtns.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-view") === state.viewMode);
    });

    // Portrait source by expression
    var desiredSrc = ASSETS.portrait;
    if (state.expression === "listen") desiredSrc = ASSETS.listen;
    else if (state.expression === "calm") desiredSrc = ASSETS.calm;

    if (els.portrait.getAttribute("data-current") !== desiredSrc) {
      els.portrait.setAttribute("data-current", desiredSrc);
      els.portrait.src = desiredSrc;
    }

    els.portrait.classList.toggle("view-closeup", isCloseup);
    els.talkVideo.classList.toggle("view-closeup", isCloseup);

    if (isFull) {
      els.portrait.style.opacity = "0";
      els.talkVideo.classList.remove("visible");
      if (state.activePoseKey && ASSETS.poses[state.activePoseKey]) {
        var poseSrc = ASSETS.poses[state.activePoseKey];
        if (els.fullPose.getAttribute("data-current") !== poseSrc) {
          els.fullPose.setAttribute("data-current", poseSrc);
          els.fullPose.src = poseSrc;
        }
        els.fullBase.classList.add("visible");
        els.fullPose.classList.add("visible");
        els.fullPose.classList.toggle("mirrored", !!state.poseMirrored);
      } else {
        els.fullBase.classList.add("visible");
        els.fullPose.classList.remove("visible");
      }
    } else {
      els.fullBase.classList.remove("visible");
      els.fullPose.classList.remove("visible");
      els.portrait.style.opacity = "1";

      if (state.speaking && state.audioStarted) {
        els.talkVideo.classList.add("visible");
        try {
          els.talkVideo.muted = true;
          if (els.talkVideo.paused) {
            var p = els.talkVideo.play();
            if (p && p.catch) p.catch(function () {});
          }
        } catch (_) {}
      } else {
        els.talkVideo.classList.remove("visible");
        try {
          if (!els.talkVideo.paused) els.talkVideo.pause();
        } catch (_) {}
      }
    }

    els.stage.classList.toggle("is-speaking", state.speaking);
    if (els.statusText) {
      if (state.speaking) {
        els.statusText.textContent = "Coach Speaking";
      } else if (isFull && state.activePoseLabel) {
        els.statusText.textContent = state.activePoseLabel;
      } else if (state.expression === "listen") {
        els.statusText.textContent = "Listening...";
      } else {
        els.statusText.textContent = "Coach Ready";
      }
    }
  }

  function setViewMode(mode) {
    if (mode !== "meet" && mode !== "closeup" && mode !== "full") mode = "meet";
    state.viewMode = mode;
    renderStage();
  }

  function setExpression(expr) {
    state.expression = expr || "smile";
    renderStage();
  }

  function setSpeaking(flag) {
    var next = !!flag;
    state.speaking = next;
    if (!next) {
      state.audioStarted = false;
      if (els.eqBars) {
        els.eqBars.forEach(function (bar) { bar.style.height = "4px"; });
      }
    }
    renderStage();
  }

  function setAudioLevel(level) {
    var lvl = Number(level) || 0;
    if (lvl > 0.035) {
      state.lastAudioTs = Date.now();
      if (!state.speaking || !state.audioStarted) {
        state.speaking = true;
        state.audioStarted = true;
        renderStage();
      }
      // Fluid syllable-paced playback rate glide without choppy micro-pauses
      if (els.talkVideo && !els.talkVideo.paused) {
        var rate = 0.72 + Math.min(0.32, lvl * 0.65);
        try { els.talkVideo.playbackRate = rate; } catch (_) {}
      }
      if (els.eqBars && els.eqBars.length >= 3) {
        var h1 = Math.min(11, Math.max(4, Math.round(4 + lvl * 14)));
        var h2 = Math.min(11, Math.max(5, Math.round(5 + lvl * 18)));
        var h3 = Math.min(11, Math.max(4, Math.round(4 + lvl * 12)));
        els.eqBars[0].style.height = h1 + "px";
        els.eqBars[1].style.height = h2 + "px";
        els.eqBars[2].style.height = h3 + "px";
      }
      clearTimeout(state.silenceTimer);
      state.silenceTimer = setTimeout(function () {
        if (Date.now() - state.lastAudioTs >= 360) {
          setSpeaking(false);
        }
      }, 390);
    }
  }

  function resolvePoseFromText(stepTitle, stepCue) {
    var text = ((stepTitle || "") + " " + (stepCue || "")).toLowerCase();
    if (/breathe|breathing|inhale|exhale|calm|chest|heart/.test(text)) {
      return { key: "breathe", label: "Deep Calming Breath", twoSided: false };
    }
    if (/squat|chair|knee|leg|calf|balance|stand|march/.test(text)) {
      return { key: "squat", label: "Gentle Lower-Body Form", twoSided: false };
    }
    if (/side|bend|twist|neck|tilt|lean/.test(text)) {
      return { key: "sidebend", label: "Gentle Side Stretch", twoSided: true };
    }
    return { key: "arms", label: "Upper-Body Stretch Form", twoSided: false };
  }

  function onRoutineStep(step, durationSec) {
    clearTimeout(state.mirrorTimer);
    var title = (step && (step.title || step.name)) || "";
    var cue = (step && (step.cue || step.instruction || step.text)) || "";
    var resolved = resolvePoseFromText(title, cue);

    state.activePoseKey = resolved.key;
    state.activePoseLabel = title || resolved.label;
    state.poseMirrored = false;
    state.viewMode = "full";
    if (resolved.key === "breathe") state.expression = "calm";

    renderStage();

    var dur = Number(durationSec || (step && step.duration) || 30);
    if (resolved.twoSided && dur >= 12) {
      state.mirrorTimer = setTimeout(function () {
        state.poseMirrored = true;
        renderStage();
      }, Math.round((dur * 1000) / 2));
    }
  }

  function onRoutinePause() {
    clearTimeout(state.mirrorTimer);
  }

  function onRoutineComplete() {
    clearTimeout(state.mirrorTimer);
    state.activePoseKey = null;
    state.activePoseLabel = "";
    state.poseMirrored = false;
    state.expression = "smile";
    state.viewMode = "meet";
    renderStage();
  }

  function setTvMode(flag) {
    state.tvMode = !!flag;
    if (els.overlay) {
      els.overlay.classList.toggle("tv-mode", state.tvMode);
    }
    var tvBtn = document.getElementById("coach-tv-btn");
    if (tvBtn) {
      tvBtn.textContent = state.tvMode ? "Exit TV View" : "TV View";
    }
    if (state.tvMode) {
      setViewMode("full");
    }
  }

  function triggerGreeting(fromUserTap) {
    if (els.greetBtn) {
      els.greetBtn.classList.add("hidden");
    }
    if (!fromUserTap && state.greetedOnce) return;
    state.greetedOnce = true;

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      try {
        setSpeaking(true);
        state.audioStarted = true;
        renderStage();
        var res = window.FamilyVoice.speak(GREETING_TEXT);
        if (res && typeof res.finally === "function") {
          res.finally(function () { setSpeaking(false); });
        }
      } catch (_) {
        setSpeaking(false);
      }
    }
  }

  function bindVoiceListener() {
    if (state.videoHooksAttached) return;
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === "function") {
      window.FamilyVoice.addLevelListener(function (lvl) {
        setAudioLevel(lvl);
      });
      state.videoHooksAttached = true;
    } else {
      setTimeout(bindVoiceListener, 350);
    }
  }

  function openDrawer() {
    init();
    if (els.overlay) {
      els.overlay.classList.add("open");
    }
    renderStage();
  }

  function closeDrawer() {
    if (els.overlay) {
      els.overlay.classList.remove("open");
    }
    setSpeaking(false);
  }

  function toggleDrawer() {
    init();
    if (els.overlay && els.overlay.classList.contains("open")) {
      closeDrawer();
    } else {
      openDrawer();
    }
  }

  function init() {
    injectStyles();
    buildDOM();
    preloadAssets();
    bindVoiceListener();
    renderStage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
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
    setExpression: setExpression,
    setListening: function (flag) { setExpression(flag ? "listen" : "smile"); },
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: function () {
      if (els.greetBtn) els.greetBtn.classList.remove("hidden");
    }
  };
})();
