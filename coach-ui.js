/* coach-ui.js — Continuous Live Video-Call Stage, Fluid 60fps Motion, Auto-Synced Countdown HUD & Audio-Synced Lip Movement */
(function () {
  'use strict';

  var currentView = 'meet'; // 'meet' (Jacket) | 'closeup' | 'full'
  var isSpeaking = false;
  var isListening = false;
  var currentExpression = 'smile'; // 'smile' | 'listen' | 'calm'
  var currentPoseSrc = null;
  var isTvMode = false;
  var hasGreeted = false;
  var audioStarted = false;
  var talkFadeTimer = null;
  var lastAudioLevel = 0;

  // Routine & Live HUD state
  var stepTotalSec = 35;
  var stepRemSec = 35;
  var stepDisplaySec = 35;
  var stepActive = false;
  var stepPaused = false;
  var halfFlipTimer = null;
  var isMirrored = false;

  var ASSET_SMILE = 'coach-avatar-hd.png';
  var ASSET_LISTEN = 'coach-listen.png';
  var ASSET_CALM = 'coach-calm.png';
  var ASSET_FULL = 'coach-full.png';
  var ASSET_TALK_VIDEO = 'coach-talk.mp4';

  var POSE_MAP = {
    arms: { src: 'coach-pose-arms.png', label: 'Overhead Arm & Shoulder Reach', twoSided: false },
    sidebend: { src: 'coach-pose-sidebend.png', label: 'Gentle Side Bend & Twist', twoSided: true },
    squat: { src: 'coach-pose-squat.png', label: 'Low-Impact Chair & Balance', twoSided: false },
    breathe: { src: 'coach-pose-breathe.png', label: 'Deep Calming Breath', twoSided: false }
  };

  var GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  function injectStyles() {
    if (document.getElementById('coach-ui-live-styles')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-live-styles';
    style.textContent = [
      '#coach-drawer-overlay {',
      '  position: fixed; inset: 0; background: rgba(15, 23, 42, 0.56);',
      '  backdrop-filter: blur(4px); z-index: 9999; display: none;',
      '  align-items: flex-start; justify-content: center; overflow-y: auto; padding: 14px;',
      '}',
      '#coach-drawer-overlay.open { display: flex; }',
      '#coach-drawer-card {',
      '  width: 100%; max-width: 640px; background: #ffffff; border-radius: 22px;',
      '  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.34); overflow: hidden;',
      '  border: 1px solid rgba(255,255,255,0.65); margin: auto 0;',
      '  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;',
      '}',
      '#coach-drawer-overlay.tv-mode #coach-drawer-card { max-width: 960px; }',
      '#coach-header-bar {',
      '  background: linear-gradient(135deg, #f97316 0%, #ea580c 100%);',
      '  color: #ffffff; padding: 13px 18px; display: flex; align-items: center;',
      '  justify-content: space-between; gap: 10px;',
      '}',
      '#coach-header-title { font-size: 16px; font-weight: 800; letter-spacing: -0.01em; line-height: 1.2; }',
      '#coach-header-sub { font-size: 12px; opacity: 0.92; font-weight: 500; }',
      '.coach-hdr-actions { display: flex; align-items: center; gap: 8px; }',
      '#coach-tv-btn {',
      '  background: rgba(255, 255, 255, 0.2); border: 1.5px solid rgba(255, 255, 255, 0.5);',
      '  color: #ffffff; font-size: 12px; font-weight: 700; padding: 6px 12px;',
      '  border-radius: 999px; cursor: pointer; transition: all 0.2s ease;',
      '}',
      '#coach-tv-btn.active {',
      '  background: #ffffff !important; color: #ea580c !important; border-color: #ffffff !important;',
      '  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.16);',
      '}',
      '#coach-close-btn {',
      '  background: rgba(255, 255, 255, 0.2); border: none; color: #ffffff;',
      '  width: 32px; height: 32px; border-radius: 50%; font-size: 16px; font-weight: 700;',
      '  cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '}',
      '#coach-stage-wrap {',
      '  position: sticky; top: 0; z-index: 20; width: 100%; height: 278px;',
      '  background: radial-gradient(circle at 50% 42%, #f4f1ec 0%, #e4dfd6 65%, #d6cfc3 100%);',
      '  overflow: hidden; border-bottom: 3px solid #e2e8f0;',
      '  transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.3s ease;',
      '}',
      '#coach-stage-wrap.view-full { height: 368px; }',
      '#coach-drawer-overlay.tv-mode #coach-stage-wrap { height: 470px; }',
      '#coach-stage-wrap.is-speaking { border-bottom-color: #22c55e; }',

      /* Continuous live-camera stage motion container driven at 60fps */
      '#coach-live-camera-rig {',
      '  position: absolute; inset: -10px; width: calc(100% + 20px); height: calc(100% + 20px);',
      '  will-change: transform; transform-origin: 50% 35%;',
      '}',
      '.coach-stage-layer {',
      '  position: absolute; inset: 0; width: 100%; height: 100%;',
      '  object-fit: contain; object-position: center center;',
      '  transition: opacity 1.35s cubic-bezier(0.4, 0, 0.2, 1), transform 1.1s cubic-bezier(0.22, 1, 0.36, 1);',
      '  pointer-events: none; user-select: none;',
      '}',
      '#coach-portrait-layer { opacity: 1; z-index: 2; }',
      '#coach-full-base-layer { opacity: 0; z-index: 3; }',
      '#coach-full-pose-layer { opacity: 0; z-index: 4; }',
      '#coach-talk-video {',
      '  position: absolute; inset: 0; width: 100%; height: 100%;',
      '  object-fit: contain; object-position: center center;',
      '  opacity: 0; z-index: 6; pointer-events: none;',
      '  transition: opacity 0.28s ease, transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#coach-talk-video.visible { opacity: 1; }',

      /* Subtle live camera scanline / studio vignette so it feels like a real video feed */
      '#coach-live-vignette {',
      '  position: absolute; inset: 0; z-index: 7; pointer-events: none;',
      '  box-shadow: inset 0 0 38px rgba(15, 23, 42, 0.14);',
      '}',

      /* Live Video Call HUD Overlays */
      '#coach-hud-top-left {',
      '  position: absolute; top: 12px; left: 12px; z-index: 12;',
      '  display: flex; flex-direction: column; gap: 6px; pointer-events: none;',
      '}',
      '#coach-live-pill {',
      '  display: inline-flex; align-items: center; gap: 7px;',
      '  background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(8px);',
      '  color: #ffffff; font-size: 12px; font-weight: 700;',
      '  padding: 6px 12px; border-radius: 999px; box-shadow: 0 4px 14px rgba(0,0,0,0.18);',
      '}',
      '#coach-live-dot {',
      '  width: 8px; height: 8px; border-radius: 50%; background: #22c55e;',
      '  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.28);',
      '  animation: coachLivePulse 1.8s infinite ease-in-out;',
      '}',
      '@keyframes coachLivePulse {',
      '  0%, 100% { opacity: 1; transform: scale(1); }',
      '  50% { opacity: 0.45; transform: scale(0.84); }',
      '}',
      '.coach-eq-bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; }',
      '.coach-eq-bar { width: 3px; height: 4px; background: #4ade80; border-radius: 2px; transition: height 0.12s ease; }',
      '#coach-form-badge {',
      '  display: none; align-items: center; gap: 6px;',
      '  background: rgba(249, 115, 22, 0.94); color: #ffffff;',
      '  font-size: 11.5px; font-weight: 800; padding: 5px 11px; border-radius: 999px;',
      '  box-shadow: 0 4px 12px rgba(234, 88, 12, 0.28);',
      '}',
      '#coach-form-badge.visible { display: inline-flex; }',

      /* Top-Right Live Countdown Ring + Pill */
      '#coach-hud-timer {',
      '  position: absolute; top: 12px; right: 12px; z-index: 12;',
      '  display: none; align-items: center; gap: 8px;',
      '  background: rgba(15, 23, 42, 0.84); backdrop-filter: blur(8px);',
      '  color: #ffffff; padding: 6px 13px; border-radius: 999px;',
      '  border: 1.5px solid rgba(255,255,255,0.22); pointer-events: none;',
      '  box-shadow: 0 4px 16px rgba(0,0,0,0.22);',
      '}',
      '#coach-hud-timer.visible { display: inline-flex; }',
      '#coach-hud-timer-num { font-size: 17px; font-weight: 900; color: #fb923c; font-variant-numeric: tabular-nums; }',
      '#coach-hud-timer-lbl { font-size: 11px; font-weight: 700; opacity: 0.9; text-transform: uppercase; letter-spacing: 0.04em; }',

      /* Tap to Hear Greeting Pill */
      '#coach-greet-pill {',
      '  position: absolute; bottom: 16px; left: 14px; z-index: 15;',
      '  display: inline-flex; align-items: center; gap: 7px;',
      '  background: #ffffff; color: #0f172a; border: 2px solid #f97316;',
      '  font-size: 13px; font-weight: 800; padding: 8px 15px; border-radius: 999px;',
      '  cursor: pointer; box-shadow: 0 8px 22px rgba(15, 23, 42, 0.24);',
      '  transition: transform 0.16s ease, background 0.16s ease;',
      '}',
      '#coach-greet-pill:hover { transform: translateY(-1px); background: #fff7ed; }',
      '#coach-greet-pill.hidden { display: none !important; }',

      /* 3-View Switcher */
      '#coach-view-switcher {',
      '  position: absolute; bottom: 16px; right: 14px; z-index: 14;',
      '  display: inline-flex; background: rgba(15, 23, 42, 0.78); backdrop-filter: blur(8px);',
      '  padding: 4px; border-radius: 999px; gap: 3px;',
      '}',
      '.coach-view-btn {',
      '  background: transparent; border: none; color: rgba(255,255,255,0.88);',
      '  font-size: 11.5px; font-weight: 700; padding: 5px 11px; border-radius: 999px;',
      '  cursor: pointer; transition: all 0.2s ease;',
      '}',
      '.coach-view-btn.active { background: #f97316; color: #ffffff; box-shadow: 0 2px 8px rgba(249,115,22,0.4); }',

      /* Bottom YouTube-Style Live Progress Bar */
      '#coach-stage-progress-track {',
      '  position: absolute; bottom: 0; left: 0; right: 0; height: 5px;',
      '  background: rgba(15, 23, 42, 0.18); z-index: 13; display: none;',
      '}',
      '#coach-stage-progress-track.visible { display: block; }',
      '#coach-stage-progress-fill {',
      '  height: 100%; width: 100%; background: linear-gradient(90deg, #f97316 0%, #22c55e 100%);',
      '  transform-origin: left center; will-change: transform;',
      '}',

      /* Body Controls Below Stage */
      '#coach-body { padding: 16px 18px 20px; display: flex; flex-direction: column; gap: 14px; }',
      '.coach-sec-hdr { display: flex; align-items: center; justify-content: space-between; font-size: 13px; font-weight: 800; color: #1e293b; }',
      '#coach-voice-toggle-btn {',
      '  background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155;',
      '  font-size: 12px; font-weight: 700; padding: 5px 11px; border-radius: 999px; cursor: pointer;',
      '}',
      '#coach-ask-row { display: flex; align-items: center; gap: 8px; }',
      '#coach-ask-input {',
      '  flex: 1; border: 1.5px solid #cbd5e1; border-radius: 14px; padding: 11px 14px;',
      '  font-size: 14px; color: #0f172a; outline: none;',
      '}',
      '#coach-ask-input:focus { border-color: #f97316; }',
      '#coach-ask-mic {',
      '  width: 42px; height: 42px; border-radius: 12px; border: 1.5px solid #cbd5e1;',
      '  background: #f8fafc; font-size: 17px; cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '}',
      '#coach-ask-send {',
      '  background: #f97316; color: #ffffff; border: none; border-radius: 14px;',
      '  padding: 11px 18px; font-size: 14px; font-weight: 800; cursor: pointer;',
      '}',
      '#coach-reply-box {',
      '  display: none; background: #fff7ed; border: 1.5px solid #fed7aa;',
      '  border-radius: 14px; padding: 12px 14px; font-size: 13.5px; color: #1e293b; line-height: 1.48;',
      '}',
      '#coach-reply-box.visible { display: block; }',
      '#coach-voice-panel {',
      '  display: none; background: #f8fafc; border: 1.5px solid #e2e8f0;',
      '  border-radius: 14px; padding: 12px; flex-direction: column; gap: 10px;',
      '}',
      '#coach-voice-panel.open { display: flex; }',
      '#coach-routines-list { display: flex; flex-direction: column; gap: 9px; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function ensureDrawerDOM() {
    injectStyles();
    var overlay = document.getElementById('coach-drawer-overlay');
    if (overlay && document.getElementById('coach-live-camera-rig')) return overlay;

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'coach-drawer-overlay';
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = [
      '<div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">',
      '  <div id="coach-header-bar">',
      '    <div>',
      '      <div id="coach-header-title">Wellness Coach</div>',
      '      <div id="coach-header-sub">Guided Movement &amp; Gentle Check-Ins</div>',
      '    </div>',
      '    <div class="coach-hdr-actions">',
      '      <button type="button" id="coach-tv-btn">TV View</button>',
      '      <button type="button" id="coach-close-btn" aria-label="Close">✕</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-stage-wrap">',
      '    <div id="coach-live-camera-rig">',
      '      <img id="coach-portrait-layer" class="coach-stage-layer" src="' + ASSET_SMILE + '" alt="Wellness Coach" />',
      '      <img id="coach-full-base-layer" class="coach-stage-layer" src="' + ASSET_FULL + '" alt="Coach Full Body" />',
      '      <img id="coach-full-pose-layer" class="coach-stage-layer" src="' + ASSET_FULL + '" alt="Exercise Demonstration" />',
      '      <video id="coach-talk-video" src="' + ASSET_TALK_VIDEO + '" muted loop playsinline preload="auto"></video>',
      '    </div>',
      '    <div id="coach-live-vignette"></div>',
      '    <div id="coach-hud-top-left">',
      '      <div id="coach-live-pill">',
      '        <span id="coach-live-dot"></span>',
      '        <span id="coach-status-text">LIVE • Coach Ready</span>',
      '        <span class="coach-eq-bars" id="coach-eq-bars">',
      '          <span class="coach-eq-bar"></span><span class="coach-eq-bar"></span><span class="coach-eq-bar"></span><span class="coach-eq-bar"></span>',
      '        </span>',
      '      </div>',
      '      <div id="coach-form-badge"></div>',
      '    </div>',
      '    <div id="coach-hud-timer">',
      '      <span id="coach-hud-timer-num">35s</span>',
      '      <span id="coach-hud-timer-lbl">Hold Steady</span>',
      '    </div>',
      '    <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>',
      '    <div id="coach-view-switcher">',
      '      <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '    </div>',
      '    <div id="coach-stage-progress-track"><div id="coach-stage-progress-fill"></div></div>',
      '  </div>',
      '  <div id="coach-body">',
      '    <div class="coach-sec-hdr">',
      '      <span>Ask Coach or Log by Voice</span>',
      '      <button type="button" id="coach-voice-toggle-btn">Voice &amp; Key ▾</button>',
      '    </div>',
      '    <div id="coach-voice-panel">',
      '      <div id="family-voice-picker-mount"></div>',
      '      <div id="family-voice-picker"></div>',
      '      <div id="coach-fallback-keys"></div>',
      '    </div>',
      '    <div id="coach-ask-row">',
      '      <input id="coach-ask-input" type="text" placeholder="Ask a wellness question or say how you feel..." />',
      '      <button type="button" id="coach-ask-mic" title="Voice Input">🎤</button>',
      '      <button type="button" id="coach-ask-send">Send</button>',
      '    </div>',
      '    <div id="coach-reply-box"></div>',
      '    <div class="coach-sec-hdr"><span>Guided Movement Routines</span></div>',
      '    <div id="coach-routines-list"></div>',
      '  </div>',
      '</div>'
    ].join('\n');

    var card = document.getElementById('coach-drawer-card');
    if (card) {
      card.addEventListener('click', function (e) { e.stopPropagation(); });
    }
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeDrawer();
    });

    var closeBtn = document.getElementById('coach-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);

    var tvBtn = document.getElementById('coach-tv-btn');
    if (tvBtn) {
      tvBtn.addEventListener('click', function () {
        setTvMode(!isTvMode);
      });
    }

    var voiceToggleBtn = document.getElementById('coach-voice-toggle-btn');
    if (voiceToggleBtn) {
      voiceToggleBtn.addEventListener('click', function () {
        var panel = document.getElementById('coach-voice-panel');
        if (!panel) return;
        var open = panel.classList.toggle('open');
        voiceToggleBtn.textContent = open ? 'Hide ▲' : 'Voice & Key ▾';
      });
    }

    var viewBtns = overlay.querySelectorAll('.coach-view-btn');
    viewBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setViewMode(btn.getAttribute('data-view'));
      });
    });

    var greetPill = document.getElementById('coach-greet-pill');
    if (greetPill) {
      greetPill.addEventListener('click', function (e) {
        e.stopPropagation();
        greetPill.classList.add('hidden');
        hasGreeted = true;
        triggerGreeting();
      });
    }

    preloadAssets();
    startLiveCameraLoop();
    startTimerSyncObserver();
    return overlay;
  }

  function preloadAssets() {
    var list = [ASSET_SMILE, ASSET_LISTEN, ASSET_CALM, ASSET_FULL];
    Object.keys(POSE_MAP).forEach(function (k) { list.push(POSE_MAP[k].src); });
    list.forEach(function (src) {
      var img = new Image();
      img.src = src;
    });
    var vid = document.getElementById('coach-talk-video');
    if (vid) {
      vid.muted = true;
      vid.playsInline = true;
      try { vid.load(); } catch (_) {}
    }
  }

  /* Continuous 60fps Live Video Feed Motion:
     Combines realistic chest breathing, subtle natural posture sway,
     and smooth sub-second countdown bar interpolation so the stage never looks like a frozen snapshot */
  function startLiveCameraLoop() {
    if (window.__coachLiveCameraLoopRunning) return;
    window.__coachLiveCameraLoopRunning = true;
    var lastFrameTs = performance.now();

    function frame(now) {
      var dt = Math.min(0.1, (now - lastFrameTs) / 1000);
      lastFrameTs = now;
      var t = now / 1000;

      var rig = document.getElementById('coach-live-camera-rig');
      if (rig) {
        // Gentle chest breathing (5.2s cycle) + organic posture drift + subtle speaking nod
        var breath = Math.sin(t * 1.2) * 0.011 + Math.sin(t * 2.4) * 0.002;
        var swayX = Math.sin(t * 0.65) * 3.2 + Math.cos(t * 1.15) * 1.1;
        var swayY = Math.cos(t * 1.2) * -2.2;
        var speakPulse = isSpeaking ? (Math.sin(t * 8.5) * 0.004 + Math.min(0.012, lastAudioLevel * 0.025)) : 0;
        var scale = 1.015 + breath + speakPulse;
        rig.style.transform = 'translate3d(' + swayX.toFixed(2) + 'px, ' + swayY.toFixed(2) + 'px, 0) scale(' + scale.toFixed(4) + ')';
      }

      // Smooth 60fps progress bar interpolation during active routine steps
      if (stepActive && !stepPaused && stepTotalSec > 0) {
        stepRemSec = Math.max(0, stepRemSec - dt);
        var fill = document.getElementById('coach-stage-progress-fill');
        if (fill) {
          var ratio = Math.max(0, Math.min(1, stepRemSec / stepTotalSec));
          fill.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
        }
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* Automatically syncs the Top-Right Countdown HUD & Bottom Progress Bar with the active step timer */
  function startTimerSyncObserver() {
    if (window.__coachTimerSyncStarted) return;
    window.__coachTimerSyncStarted = true;
    setInterval(function () {
      var lowerTimer = document.getElementById('coach-step-timer');
      var hudTimer = document.getElementById('coach-hud-timer');
      var hudNum = document.getElementById('coach-hud-timer-num');
      var track = document.getElementById('coach-stage-progress-track');
      if (!lowerTimer || !hudTimer || !hudNum) return;

      var text = (lowerTimer.textContent || '').trim();
      var match = text.match(/(\d+)/);
      var visible = lowerTimer.offsetParent !== null && !!match;

      if (visible) {
        var sec = parseInt(match[1], 10);
        if (!stepActive || sec > stepTotalSec) {
          stepTotalSec = Math.max(10, sec);
          stepRemSec = sec;
        } else if (Math.abs(stepRemSec - sec) > 1.2) {
          stepRemSec = sec;
        }
        stepDisplaySec = sec;
        stepActive = true;
        hudTimer.classList.add('visible');
        if (track) track.classList.add('visible');
        hudNum.textContent = sec + 's';
      } else if (stepActive) {
        stepActive = false;
        hudTimer.classList.remove('visible');
        if (track) track.classList.remove('visible');
      }
    }, 250);
  }

  function applyVisualLayers() {
    var stage = document.getElementById('coach-stage-wrap');
    var portrait = document.getElementById('coach-portrait-layer');
    var fullBase = document.getElementById('coach-full-base-layer');
    var fullPose = document.getElementById('coach-full-pose-layer');
    var talkVid = document.getElementById('coach-talk-video');
    if (!stage || !portrait || !fullBase || !fullPose) return;

    stage.classList.toggle('view-full', currentView === 'full');
    stage.classList.toggle('is-speaking', isSpeaking);

    var portraitSrc = ASSET_SMILE;
    if (currentExpression === 'calm') portraitSrc = ASSET_CALM;
    else if (currentExpression === 'listen' || isListening) portraitSrc = ASSET_LISTEN;
    if (portrait.getAttribute('src') !== portraitSrc) {
      portrait.setAttribute('src', portraitSrc);
    }

    var mirrorScale = isMirrored ? ' scaleX(-1)' : '';

    if (currentView === 'closeup') {
      portrait.style.opacity = '1';
      portrait.style.transform = 'scale(1.66) translateY(15%)';
      fullBase.style.opacity = '0';
      fullPose.style.opacity = '0';
      if (talkVid) talkVid.style.transform = 'scale(1.66) translateY(15%)';
    } else if (currentView === 'full') {
      portrait.style.opacity = '0';
      fullBase.style.opacity = '1';
      fullBase.style.transform = 'scale(1)';
      if (currentPoseSrc) {
        if (fullPose.getAttribute('src') !== currentPoseSrc) {
          fullPose.setAttribute('src', currentPoseSrc);
        }
        fullPose.style.opacity = '1';
        fullPose.style.transform = 'scale(1)' + mirrorScale;
      } else {
        fullPose.style.opacity = '0';
      }
      if (talkVid) talkVid.style.transform = 'scale(1)';
    } else {
      // 'meet' (Jacket)
      portrait.style.opacity = '1';
      portrait.style.transform = 'scale(1)';
      fullBase.style.opacity = '0';
      fullPose.style.opacity = '0';
      if (talkVid) talkVid.style.transform = 'scale(1)';
    }

    // Show muted talking video only in Jacket / Close-Up while audio is actively playing
    if (talkVid) {
      var showTalk = isSpeaking && audioStarted && currentView !== 'full';
      if (showTalk) {
        talkVid.classList.add('visible');
        talkVid.muted = true;
        talkVid.playbackRate = 1.0;
        if (talkVid.paused) {
          var p = talkVid.play();
          if (p && p.catch) p.catch(function () {});
        }
      } else {
        talkVid.classList.remove('visible');
        if (!talkVid.paused) {
          try { talkVid.pause(); } catch (_) {}
        }
      }
    }

    var statusEl = document.getElementById('coach-status-text');
    if (statusEl) {
      if (isSpeaking) statusEl.textContent = 'LIVE • Coach Speaking...';
      else if (stepActive) statusEl.textContent = stepPaused ? 'LIVE • Routine Paused' : 'LIVE • Demonstrating Form';
      else if (isListening) statusEl.textContent = 'LIVE • Listening...';
      else statusEl.textContent = 'LIVE • Coach Ready';
    }
  }

  function setViewMode(mode) {
    if (mode !== 'meet' && mode !== 'closeup' && mode !== 'full') mode = 'meet';
    currentView = mode;
    var overlay = document.getElementById('coach-drawer-overlay');
    if (overlay) {
      overlay.querySelectorAll('.coach-view-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-view') === mode);
      });
    }
    applyVisualLayers();
  }

  function setSpeaking(flag) {
    isSpeaking = !!flag;
    if (!isSpeaking) {
      audioStarted = false;
      updateEqBars(0);
    }
    applyVisualLayers();
  }

  function updateEqBars(level) {
    var bars = document.querySelectorAll('#coach-eq-bars .coach-eq-bar');
    if (!bars || !bars.length) return;
    var norm = Math.max(0, Math.min(1, Number(level) || 0));
    var heights = [0.45, 0.95, 0.7, 0.55];
    bars.forEach(function (b, idx) {
      var h = norm > 0.03 ? Math.round(4 + norm * 10 * heights[idx % heights.length]) : 4;
      b.style.height = h + 'px';
    });
  }

  function setAudioLevel(level) {
    var num = Number(level) || 0;
    lastAudioLevel = num;
    updateEqBars(num);
    if (num > 0.035) {
      audioStarted = true;
      if (!isSpeaking) isSpeaking = true;
      applyVisualLayers();
      if (talkFadeTimer) clearTimeout(talkFadeTimer);
      talkFadeTimer = setTimeout(function () {
        setSpeaking(false);
      }, 340);
    }
  }

  function setListening(flag) {
    isListening = !!flag;
    currentExpression = isListening ? 'listen' : 'smile';
    applyVisualLayers();
  }

  function setExpression(expr) {
    currentExpression = expr || 'smile';
    applyVisualLayers();
  }

  function resolvePoseInfo(stepOrCue) {
    var raw = '';
    if (typeof stepOrCue === 'string') raw = stepOrCue;
    else if (stepOrCue && typeof stepOrCue === 'object') {
      raw = [stepOrCue.pose, stepOrCue.anim, stepOrCue.animation, stepOrCue.title, stepOrCue.name, stepOrCue.cue, stepOrCue.instruction].join(' ');
    }
    var s = raw.toLowerCase();
    if (/overhead|arm|shoulder|reach|chest|sky/.test(s)) return POSE_MAP.arms;
    if (/side|bend|twist|torso|neck|tilt|spinal/.test(s)) return POSE_MAP.sidebend;
    if (/squat|chair|balance|knee|leg|calf|march|stand/.test(s)) return POSE_MAP.squat;
    if (/breath|breathe|inhale|exhale|calm|relax|heart/.test(s)) return POSE_MAP.breathe;
    return POSE_MAP.arms;
  }

  function onRoutineStep(step, idx, total) {
    if (halfFlipTimer) clearTimeout(halfFlipTimer);
    isMirrored = false;
    stepPaused = false;
    stepActive = true;

    var dur = (step && (step.duration || step.seconds || step.sec)) ? Number(step.duration || step.seconds || step.sec) : 35;
    stepTotalSec = Math.max(5, dur);
    stepRemSec = stepTotalSec;

    var info = resolvePoseInfo(step);
    currentPoseSrc = info.src;
    currentExpression = info === POSE_MAP.breathe ? 'calm' : 'smile';

    var badge = document.getElementById('coach-form-badge');
    if (badge) {
      var label = (step && step.title) ? step.title : info.label;
      badge.textContent = 'Form Guide: ' + label;
      badge.classList.add('visible');
    }

    var lbl = document.getElementById('coach-hud-timer-lbl');
    if (lbl) lbl.textContent = 'Hold Steady';

    setViewMode('full');

    if (info.twoSided && dur >= 14) {
      halfFlipTimer = setTimeout(function () {
        if (!stepPaused && stepActive) {
          isMirrored = true;
          applyVisualLayers();
        }
      }, Math.round((dur * 1000) / 2));
    }
  }

  function onRoutinePause(paused) {
    stepPaused = !!paused;
    var lbl = document.getElementById('coach-hud-timer-lbl');
    if (lbl) lbl.textContent = stepPaused ? 'Paused' : 'Hold Steady';
    applyVisualLayers();
  }

  function onRoutineTick(rem, total) {
    if (typeof total === 'number' && total > 0) stepTotalSec = total;
    if (typeof rem === 'number' && rem >= 0) {
      stepRemSec = rem;
      stepActive = true;
    }
  }

  function onRoutineComplete() {
    if (halfFlipTimer) clearTimeout(halfFlipTimer);
    stepActive = false;
    stepPaused = false;
    isMirrored = false;
    currentPoseSrc = null;
    currentExpression = 'smile';

    var badge = document.getElementById('coach-form-badge');
    if (badge) badge.classList.remove('visible');
    var hudTimer = document.getElementById('coach-hud-timer');
    if (hudTimer) hudTimer.classList.remove('visible');
    var track = document.getElementById('coach-stage-progress-track');
    if (track) track.classList.remove('visible');

    setViewMode(isTvMode ? 'full' : 'meet');
  }

  function setTvMode(flag) {
    isTvMode = !!flag;
    var overlay = document.getElementById('coach-drawer-overlay');
    var tvBtn = document.getElementById('coach-tv-btn');
    if (overlay) overlay.classList.toggle('tv-mode', isTvMode);
    if (tvBtn) tvBtn.classList.toggle('active', isTvMode);
    if (isTvMode) setViewMode('full');
    else if (!stepActive) setViewMode('meet');
  }

  function triggerGreeting() {
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      audioStarted = true;
      setSpeaking(true);
      try {
        var res = window.FamilyVoice.speak(GREETING_TEXT);
        if (res && typeof res.finally === 'function') {
          res.finally(function () {
            setTimeout(function () { setSpeaking(false); }, 250);
          });
        }
      } catch (_) {
        setSpeaking(false);
      }
    }
  }

  function greetOnOpen() {
    var pill = document.getElementById('coach-greet-pill');
    if (pill && !hasGreeted) {
      pill.classList.remove('hidden');
    }
  }

  function openDrawer() {
    var overlay = ensureDrawerDOM();
    overlay.classList.add('open');
    greetOnOpen();
    applyVisualLayers();
  }

  function closeDrawer() {
    var overlay = document.getElementById('coach-drawer-overlay');
    if (overlay) overlay.classList.remove('open');
    setSpeaking(false);
  }

  function toggleDrawer() {
    var overlay = ensureDrawerDOM();
    if (overlay.classList.contains('open')) closeDrawer();
    else openDrawer();
  }

  function attachVoiceListeners() {
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
      if (!window.__coachUiLevelHooked) {
        window.__coachUiLevelHooked = true;
        window.FamilyVoice.addLevelListener(setAudioLevel);
      }
    }
  }

  function init() {
    ensureDrawerDOM();
    attachVoiceListeners();
    setTimeout(attachVoiceListeners, 600);
    setTimeout(attachVoiceListeners, 1800);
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
    onRoutinePause: onRoutinePause,
    onRoutineTick: onRoutineTick,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: greetOnOpen
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
