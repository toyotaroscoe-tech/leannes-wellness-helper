/* ============================================================================
   coach-ui.js — Photorealistic Wellness Coach UI (First-Gesture Audio Unlock)
   ============================================================================ */
(function () {
  'use strict';

  var ASSETS = {
    jacket: 'coach-avatar-hd.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png',
    full: 'coach-full.png',
    poseArms: 'coach-pose-arms.png',
    poseSidebend: 'coach-pose-sidebend.png',
    poseSquat: 'coach-pose-squat.png',
    poseBreathe: 'coach-pose-breathe.png',
    talkVideo: 'coach-talk.mp4'
  };

  var GREETING_TEXT = 'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.';

  var state = {
    isOpen: false,
    viewMode: 'meet', // 'meet' (Jacket) | 'closeup' | 'full'
    expression: 'smile', // 'smile' | 'listen' | 'calm'
    isSpeaking: false,
    isListening: false,
    tvMode: false,
    activePoseKey: null,
    activePoseLabel: '',
    isPaused: false,
    greeted: false,
    audioUnlocked: false,
    levelListenerBound: false,
    silenceTimer: null,
    sideSwitchTimer: null,
    mirrorSide: false
  };

  var refs = {
    overlay: null,
    card: null,
    stageWrap: null,
    portraitImg: null,
    fullBaseImg: null,
    fullPoseImg: null,
    talkVideo: null,
    statusPill: null,
    statusText: null,
    poseBadge: null,
    greetBtn: null,
    viewButtons: {},
    tvBtn: null,
    voiceToggleBtn: null,
    voicePanel: null,
    bodyScroll: null,
    chatLog: null,
    chatInput: null,
    micBtn: null,
    sendBtn: null,
    routineList: null,
    activeStepCard: null
  };

  function injectStyles() {
    if (document.getElementById('coach-ui-photoreal-styles')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-photoreal-styles';
    style.textContent = [
      '@keyframes coachBreatheSlow {',
      '  0%, 100% { transform: scale(1) translateY(0px); }',
      '  50% { transform: scale(1.014) translateY(-2px); }',
      '}',
      '@keyframes coachTalkSway {',
      '  0%, 100% { transform: scale(1.01) translateY(0px) rotate(0deg); }',
      '  35% { transform: scale(1.018) translateY(-1.5px) rotate(-0.4deg); }',
      '  70% { transform: scale(1.015) translateY(-1px) rotate(0.4deg); }',
      '}',
      '@keyframes coachEqPulse {',
      '  0%, 100% { transform: scaleY(0.35); }',
      '  50% { transform: scaleY(1); }',
      '}',
      '@keyframes coachGreetPulse {',
      '  0%, 100% { box-shadow: 0 8px 24px rgba(243,112,33,0.42); transform: translateX(-50%) scale(1); }',
      '  50% { box-shadow: 0 10px 30px rgba(120,190,32,0.55); transform: translateX(-50%) scale(1.03); }',
      '}',
      '#coach-drawer-overlay {',
      '  position: fixed; inset: 0; z-index: 9990;',
      '  background: rgba(15, 23, 42, 0.52);',
      '  backdrop-filter: blur(4px);',
      '  display: none; align-items: center; justify-content: center;',
      '  padding: 12px;',
      '}',
      '#coach-drawer-overlay.is-open { display: flex; }',
      '#coach-drawer-card {',
      '  width: 100%; max-width: 600px; max-height: 92vh;',
      '  background: #ffffff; border-radius: 22px;',
      '  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  border: 2px solid #f37021;',
      '}',
      '#coach-drawer-card.is-tv {',
      '  max-width: 960px; max-height: 96vh;',
      '}',
      '#coach-header-bar {',
      '  background: linear-gradient(135deg, #f37021 0%, #fb923c 100%);',
      '  color: #ffffff; padding: 12px 16px;',
      '  display: flex; align-items: center; justify-content: space-between; gap: 10px;',
      '  flex-shrink: 0;',
      '}',
      '#coach-stage-wrap {',
      '  position: relative; width: 100%; height: 265px;',
      '  background: linear-gradient(180deg, #f4f1ea 0%, #e7e1d5 100%);',
      '  overflow: hidden; flex-shrink: 0;',
      '  border-bottom: 3px solid #e2e8f0;',
      '  transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease;',
      '}',
      '#coach-stage-wrap.is-speaking {',
      '  border-bottom-color: #78be20;',
      '}',
      '#coach-stage-wrap.mode-full {',
      '  height: 365px;',
      '}',
      '#coach-drawer-card.is-tv #coach-stage-wrap.mode-full {',
      '  height: 460px;',
      '}',
      '.coach-stage-layer {',
      '  position: absolute; inset: 0; width: 100%; height: 100%;',
      '  object-fit: contain; object-position: center bottom;',
      '  transition: opacity 0.45s ease, transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);',
      '  user-select: none; pointer-events: none;',
      '}',
      '#coach-portrait-img {',
      '  opacity: 1; z-index: 2;',
      '  animation: coachBreatheSlow 6s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.mode-closeup #coach-portrait-img {',
      '  transform: scale(1.42) translateY(15%);',
      '  animation: none;',
      '}',
      '#coach-talk-video {',
      '  opacity: 0; z-index: 3;',
      '}',
      '#coach-talk-video.is-active {',
      '  opacity: 1;',
      '  animation: coachTalkSway 4.8s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.mode-closeup #coach-talk-video.is-active {',
      '  transform: scale(1.42) translateY(15%);',
      '  animation: none;',
      '}',
      '#coach-full-base {',
      '  opacity: 0; z-index: 2;',
      '}',
      '#coach-full-pose {',
      '  opacity: 0; z-index: 4;',
      '  transition: opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1), transform 1.2s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#coach-stage-wrap.mode-full #coach-portrait-img,',
      '#coach-stage-wrap.mode-full #coach-talk-video {',
      '  opacity: 0 !important;',
      '}',
      '#coach-stage-wrap.mode-full #coach-full-base {',
      '  opacity: 1;',
      '  animation: coachBreatheSlow 6.5s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.mode-full #coach-full-pose.is-shown {',
      '  opacity: 1;',
      '}',
      '#coach-stage-wrap.mode-full #coach-full-pose.is-mirrored {',
      '  transform: scaleX(-1);',
      '}',
      '#coach-status-pill {',
      '  position: absolute; top: 12px; left: 12px; z-index: 10;',
      '  background: rgba(15, 23, 42, 0.78); color: #ffffff;',
      '  padding: 6px 12px; border-radius: 999px;',
      '  font-size: 12px; font-weight: 700;',
      '  display: inline-flex; align-items: center; gap: 7px;',
      '  backdrop-filter: blur(4px);',
      '}',
      '.coach-eq-bars { display: inline-flex; align-items: center; gap: 2px; height: 12px; }',
      '.coach-eq-bars span {',
      '  width: 3px; height: 100%; border-radius: 2px; background: #78be20;',
      '  transform: scaleY(0.35); transition: transform 0.12s ease;',
      '}',
      '#coach-status-pill.is-speaking .coach-eq-bars span:nth-child(1) { animation: coachEqPulse 0.55s infinite 0.0s; }',
      '#coach-status-pill.is-speaking .coach-eq-bars span:nth-child(2) { animation: coachEqPulse 0.55s infinite 0.15s; }',
      '#coach-status-pill.is-speaking .coach-eq-bars span:nth-child(3) { animation: coachEqPulse 0.55s infinite 0.3s; }',
      '#coach-pose-badge {',
      '  position: absolute; top: 48px; left: 12px; z-index: 10;',
      '  background: rgba(120, 190, 32, 0.92); color: #0f172a;',
      '  padding: 5px 11px; border-radius: 999px;',
      '  font-size: 11px; font-weight: 800; display: none;',
      '}',
      '#coach-greet-btn {',
      '  position: absolute; bottom: 52px; left: 50%; z-index: 12;',
      '  transform: translateX(-50%);',
      '  background: linear-gradient(135deg, #f37021 0%, #ea580c 100%);',
      '  color: #ffffff; border: 2px solid #ffffff;',
      '  padding: 10px 18px; border-radius: 999px;',
      '  font-size: 13px; font-weight: 800; cursor: pointer;',
      '  white-space: nowrap; display: inline-flex; align-items: center; gap: 8px;',
      '  animation: coachGreetPulse 2.4s ease-in-out infinite;',
      '}',
      '#coach-greet-btn.is-hidden { display: none; }',
      '#coach-view-switcher {',
      '  position: absolute; bottom: 10px; right: 12px; z-index: 11;',
      '  display: inline-flex; gap: 4px;',
      '  background: rgba(15, 23, 42, 0.76); padding: 4px; border-radius: 999px;',
      '  backdrop-filter: blur(4px);',
      '}',
      '.coach-view-btn {',
      '  border: none; background: transparent; color: #e2e8f0;',
      '  font-size: 11px; font-weight: 700; padding: 5px 10px;',
      '  border-radius: 999px; cursor: pointer; transition: all 0.2s ease;',
      '}',
      '.coach-view-btn.is-active {',
      '  background: #f37021; color: #ffffff;',
      '}',
      '#coach-body-scroll {',
      '  padding: 14px 16px 20px; overflow-y: auto; flex: 1;',
      '  display: flex; flex-direction: column; gap: 14px;',
      '}',
      '.coach-hdr-pill {',
      '  background: rgba(255,255,255,0.22); color: #ffffff;',
      '  border: 1px solid rgba(255,255,255,0.45);',
      '  border-radius: 999px; padding: 6px 12px;',
      '  font-size: 12px; font-weight: 700; cursor: pointer;',
      '}',
      '.coach-hdr-pill.is-active { background: #ffffff; color: #ea580c; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function preloadAssets() {
    Object.keys(ASSETS).forEach(function (k) {
      var src = ASSETS[k];
      if (src.endsWith('.png')) {
        var img = new Image();
        img.src = src;
      }
    });
  }

  function unlockAudioContext() {
    state.audioUnlocked = true;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx && !window.__coachSharedAudioCtx) {
        window.__coachSharedAudioCtx = new Ctx();
      }
      if (window.__coachSharedAudioCtx && window.__coachSharedAudioCtx.state === 'suspended') {
        window.__coachSharedAudioCtx.resume();
      }
    } catch (e) {}
    if (window.FamilyVoice && typeof window.FamilyVoice.unlock === 'function') {
      try { window.FamilyVoice.unlock(); } catch (e2) {}
    }
  }

  function buildDrawer() {
    if (refs.overlay) return;
    injectStyles();
    preloadAssets();

    var overlay = document.createElement('div');
    overlay.id = 'coach-drawer-overlay';
    overlay.innerHTML = [
      '<div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">',
      '  <div id="coach-header-bar">',
      '    <div>',
      '      <div style="font-weight:800;font-size:16px;line-height:1.2;">Wellness Coach</div>',
      '      <div style="font-size:11px;opacity:0.92;">Guided Movement & Gentle Check-Ins</div>',
      '    </div>',
      '    <div style="display:flex;align-items:center;gap:6px;">',
      '      <button type="button" id="coach-tv-btn" class="coach-hdr-pill">TV View</button>',
      '      <button type="button" id="coach-voice-toggle-btn" class="coach-hdr-pill">Voice &amp; Key</button>',
      '      <button type="button" id="coach-close-btn" class="coach-hdr-pill" aria-label="Close" style="padding:6px 10px;">&#10005;</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-stage-wrap" class="mode-meet">',
      '    <div id="coach-status-pill">',
      '      <span class="coach-eq-bars"><span></span><span></span><span></span></span>',
      '      <span id="coach-status-text">Coach Ready</span>',
      '    </div>',
      '    <div id="coach-pose-badge"></div>',
      '    <img id="coach-portrait-img" class="coach-stage-layer" src="' + ASSETS.jacket + '" alt="Wellness Coach" />',
      '    <video id="coach-talk-video" class="coach-stage-layer" src="' + ASSETS.talkVideo + '" muted playsinline loop preload="auto"></video>',
      '    <img id="coach-full-base" class="coach-stage-layer" src="' + ASSETS.full + '" alt="Coach Full Body" />',
      '    <img id="coach-full-pose" class="coach-stage-layer" src="' + ASSETS.poseArms + '" alt="Coach Exercise Pose" />',
      '    <button type="button" id="coach-greet-btn">&#128075; Tap to Hear Greeting</button>',
      '    <div id="coach-view-switcher">',
      '      <button type="button" class="coach-view-btn is-active" data-view="meet">Jacket</button>',
      '      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-body-scroll">',
      '    <div id="coach-voice-panel" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px;">',
      '      <div id="family-voice-picker-mount"></div>',
      '    </div>',
      '    <div id="coach-active-step-card" style="display:none;background:#fff7ed;border:2px solid #fdba74;border-radius:16px;padding:12px;"></div>',
      '    <div id="coach-chat-section" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:12px;">',
      '      <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:8px;">Ask Coach or Log by Voice</div>',
      '      <div id="coach-chat-log" style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:8px;font-size:13px;"></div>',
      '      <div style="display:flex;gap:6px;">',
      '        <input id="coach-chat-input" type="text" placeholder="Ask about a stretch, energy, or check-in..." style="flex:1;padding:9px 12px;border:1px solid #cbd5e1;border-radius:12px;font-size:13px;" />',
      '        <button type="button" id="coach-mic-btn" title="Speak" style="padding:8px 12px;border-radius:12px;border:1px solid #cbd5e1;background:#ffffff;cursor:pointer;">&#127908;</button>',
      '        <button type="button" id="coach-send-btn" style="padding:8px 14px;border-radius:12px;border:none;background:#f37021;color:#ffffff;font-weight:700;cursor:pointer;">Send</button>',
      '      </div>',
      '    </div>',
      '    <div id="coach-routines-section">',
      '      <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:8px;">Guided Movement Routines</div>',
      '      <div id="coach-routines-list" style="display:flex;flex-direction:column;gap:8px;"></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    document.body.appendChild(overlay);

    refs.overlay = overlay;
    refs.card = document.getElementById('coach-drawer-card');
    refs.stageWrap = document.getElementById('coach-stage-wrap');
    refs.portraitImg = document.getElementById('coach-portrait-img');
    refs.fullBaseImg = document.getElementById('coach-full-base');
    refs.fullPoseImg = document.getElementById('coach-full-pose');
    refs.talkVideo = document.getElementById('coach-talk-video');
    refs.statusPill = document.getElementById('coach-status-pill');
    refs.statusText = document.getElementById('coach-status-text');
    refs.poseBadge = document.getElementById('coach-pose-badge');
    refs.greetBtn = document.getElementById('coach-greet-btn');
    refs.tvBtn = document.getElementById('coach-tv-btn');
    refs.voiceToggleBtn = document.getElementById('coach-voice-toggle-btn');
    refs.voicePanel = document.getElementById('coach-voice-panel');
    refs.bodyScroll = document.getElementById('coach-body-scroll');
    refs.chatLog = document.getElementById('coach-chat-log');
    refs.chatInput = document.getElementById('coach-chat-input');
    refs.micBtn = document.getElementById('coach-mic-btn');
    refs.sendBtn = document.getElementById('coach-send-btn');
    refs.routineList = document.getElementById('coach-routines-list');
    refs.activeStepCard = document.getElementById('coach-active-step-card');

    if (refs.talkVideo) {
      refs.talkVideo.muted = true;
      refs.talkVideo.playsInline = true;
      try { refs.talkVideo.load(); } catch (e) {}
    }

    var vBtns = overlay.querySelectorAll('.coach-view-btn');
    vBtns.forEach(function (btn) {
      var mode = btn.getAttribute('data-view');
      refs.viewButtons[mode] = btn;
      btn.addEventListener('click', function () {
        unlockAudioContext();
        api.setViewMode(mode);
      });
    });

    document.getElementById('coach-close-btn').addEventListener('click', function () {
      api.close();
    });

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) api.close();
    });

    refs.tvBtn.addEventListener('click', function () {
      unlockAudioContext();
      api.setTvMode(!state.tvMode);
    });

    refs.voiceToggleBtn.addEventListener('click', function () {
      unlockAudioContext();
      var open = refs.voicePanel.style.display !== 'none';
      refs.voicePanel.style.display = open ? 'none' : 'block';
      refs.voiceToggleBtn.classList.toggle('is-active', !open);
      if (!open && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        try { window.FamilyVoice.renderPicker('family-voice-picker-mount'); } catch (e) {}
      }
    });

    refs.greetBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      unlockAudioContext();
      playWelcomeGreeting(true);
    });

    if (refs.chatInput) {
      refs.chatInput.addEventListener('focus', function () {
        unlockAudioContext();
        if (!state.isSpeaking) api.setExpression('listen');
      });
      refs.chatInput.addEventListener('blur', function () {
        if (!state.isSpeaking && !state.isListening) api.setExpression('smile');
      });
    }

    bindReadOnlyAudioLevelListener();
  }

  function playWelcomeGreeting(forceSpeak) {
    if (refs.greetBtn) refs.greetBtn.classList.add('is-hidden');
    if (state.greeted && !forceSpeak) return;
    state.greeted = true;
    unlockAudioContext();
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      try {
        window.FamilyVoice.speak(GREETING_TEXT);
      } catch (e) {}
    }
  }

  function installFirstGestureUnlock() {
    if (window.__coachFirstGestureInstalled) return;
    window.__coachFirstGestureInstalled = true;

    var onFirstGesture = function () {
      unlockAudioContext();
      if (state.isOpen && !state.greeted) {
        playWelcomeGreeting(true);
      }
      document.removeEventListener('pointerdown', onFirstGesture, true);
      document.removeEventListener('keydown', onFirstGesture, true);
    };

    document.addEventListener('pointerdown', onFirstGesture, true);
    document.addEventListener('keydown', onFirstGesture, true);
  }

  function bindReadOnlyAudioLevelListener() {
    if (state.levelListenerBound) return;
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
      state.levelListenerBound = true;
      window.FamilyVoice.addLevelListener(function (lvl) {
        api.setAudioLevel(lvl);
      });
    }
  }

  function updateTalkVideoState(active) {
    if (!refs.talkVideo) return;
    var showVideo = active && state.viewMode !== 'full';
    if (showVideo) {
      refs.talkVideo.muted = true;
      refs.talkVideo.playsInline = true;
      refs.talkVideo.classList.add('is-active');
      if (refs.talkVideo.paused) {
        var p = refs.talkVideo.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } else {
      refs.talkVideo.classList.remove('is-active');
      if (!refs.talkVideo.paused) {
        try {
          refs.talkVideo.pause();
          refs.talkVideo.currentTime = 0;
        } catch (e) {}
      }
    }
  }

  function classifyPose(titleOrCue) {
    var t = String(titleOrCue || '').toLowerCase();
    if (/breathe|breathing|calm|inhale|exhale|relax|heart|chest/.test(t)) {
      return { src: ASSETS.poseBreathe, label: 'Deep Calming Breath', twoSided: false };
    }
    if (/squat|chair|balance|knee|leg|calf|march|stand/.test(t)) {
      return { src: ASSETS.poseSquat, label: 'Low-Impact Squat & Balance', twoSided: false };
    }
    if (/side|bend|twist|neck|spine|waist|torso|tilt/.test(t)) {
      return { src: ASSETS.poseSidebend, label: 'Gentle Side Stretch', twoSided: true };
    }
    return { src: ASSETS.poseArms, label: 'Overhead Arm & Shoulder Reach', twoSided: false };
  }

  var api = {
    init: function () {
      buildDrawer();
      installFirstGestureUnlock();
      bindReadOnlyAudioLevelListener();
      return api;
    },

    open: function () {
      buildDrawer();
      installFirstGestureUnlock();
      bindReadOnlyAudioLevelListener();
      state.isOpen = true;
      refs.overlay.classList.add('is-open');
      if (window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        try { window.FamilyVoice.renderPicker('family-voice-picker-mount'); } catch (e) {}
      }
      if (state.audioUnlocked && !state.greeted) {
        setTimeout(function () { playWelcomeGreeting(true); }, 180);
      } else if (!state.greeted && refs.greetBtn) {
        refs.greetBtn.classList.remove('is-hidden');
      }
    },

    openDrawer: function () { api.open(); },
    show: function () { api.open(); },

    close: function () {
      if (!refs.overlay) return;
      state.isOpen = false;
      refs.overlay.classList.remove('is-open');
      api.setSpeaking(false);
    },

    closeDrawer: function () { api.close(); },
    hide: function () { api.close(); },

    toggle: function () {
      if (state.isOpen) api.close();
      else api.open();
    },

    setViewMode: function (mode) {
      buildDrawer();
      var valid = (mode === 'closeup' || mode === 'full') ? mode : 'meet';
      state.viewMode = valid;
      refs.stageWrap.classList.remove('mode-meet', 'mode-closeup', 'mode-full');
      refs.stageWrap.classList.add('mode-' + valid);
      Object.keys(refs.viewButtons).forEach(function (k) {
        refs.viewButtons[k].classList.toggle('is-active', k === valid);
      });
      updateTalkVideoState(state.isSpeaking);
    },

    setExpression: function (expr) {
      buildDrawer();
      state.expression = expr || 'smile';
      if (!refs.portraitImg) return;
      if (state.expression === 'listen') {
        refs.portraitImg.src = ASSETS.listen;
      } else if (state.expression === 'calm') {
        refs.portraitImg.src = ASSETS.calm;
      } else {
        refs.portraitImg.src = ASSETS.jacket;
      }
    },

    setListening: function (listening) {
      buildDrawer();
      state.isListening = !!listening;
      if (state.isListening) {
        api.setExpression('listen');
        if (refs.statusText && !state.isSpeaking) refs.statusText.textContent = 'Listening...';
      } else if (!state.isSpeaking) {
        api.setExpression('smile');
        if (refs.statusText) refs.statusText.textContent = 'Coach Ready';
      }
    },

    setSpeaking: function (speaking) {
      buildDrawer();
      var next = !!speaking;
      if (state.isSpeaking === next) return;
      state.isSpeaking = next;
      refs.stageWrap.classList.toggle('is-speaking', next);
      refs.statusPill.classList.toggle('is-speaking', next);
      if (refs.statusText) {
        refs.statusText.textContent = next ? 'Coach Speaking' : 'Coach Ready';
      }
      if (next && refs.greetBtn) {
        refs.greetBtn.classList.add('is-hidden');
      }
      updateTalkVideoState(next);
    },

    setAudioLevel: function (level) {
      var num = Number(level) || 0;
      if (num > 0.035) {
        if (!state.isSpeaking) api.setSpeaking(true);
        if (state.silenceTimer) clearTimeout(state.silenceTimer);
        state.silenceTimer = setTimeout(function () {
          api.setSpeaking(false);
        }, 300);
      }
    },

    onRoutineStep: function (stepData) {
      buildDrawer();
      var info = typeof stepData === 'string' ? { title: stepData } : (stepData || {});
      var title = info.title || info.name || info.cue || '';
      var durationSec = Number(info.durationSec || info.seconds || info.duration || 30);
      var pose = classifyPose(title);

      state.isPaused = false;
      state.mirrorSide = false;
      if (state.sideSwitchTimer) clearTimeout(state.sideSwitchTimer);

      api.setViewMode('full');
      if (pose.src === ASSETS.poseBreathe) {
        api.setExpression('calm');
      } else {
        api.setExpression('smile');
      }

      if (refs.fullPoseImg) {
        refs.fullPoseImg.classList.remove('is-mirrored');
        refs.fullPoseImg.src = pose.src;
        refs.fullPoseImg.classList.add('is-shown');
      }
      if (refs.poseBadge) {
        refs.poseBadge.textContent = pose.label;
        refs.poseBadge.style.display = 'inline-block';
      }

      if (pose.twoSided && durationSec >= 12) {
        state.sideSwitchTimer = setTimeout(function () {
          if (!state.isPaused && refs.fullPoseImg) {
            state.mirrorSide = true;
            refs.fullPoseImg.classList.add('is-mirrored');
            if (refs.poseBadge) refs.poseBadge.textContent = pose.label + ' (Switch Sides)';
          }
        }, Math.round((durationSec * 1000) / 2));
      }
    },

    onRoutinePause: function (paused) {
      state.isPaused = paused !== false;
    },

    onRoutineComplete: function () {
      if (state.sideSwitchTimer) clearTimeout(state.sideSwitchTimer);
      state.isPaused = false;
      if (refs.fullPoseImg) {
        refs.fullPoseImg.classList.remove('is-shown', 'is-mirrored');
      }
      if (refs.poseBadge) {
        refs.poseBadge.style.display = 'none';
      }
      api.setExpression('smile');
      if (!state.tvMode) {
        api.setViewMode('meet');
      }
    },

    setTvMode: function (enabled) {
      buildDrawer();
      state.tvMode = !!enabled;
      refs.card.classList.toggle('is-tv', state.tvMode);
      refs.tvBtn.classList.toggle('is-active', state.tvMode);
      if (state.tvMode) {
        api.setViewMode('full');
      }
    },

    greetOnOpen: function () {
      if (state.audioUnlocked) {
        playWelcomeGreeting(false);
      } else if (refs.greetBtn && !state.greeted) {
        refs.greetBtn.classList.remove('is-hidden');
      }
    },

    getRefs: function () {
      buildDrawer();
      return refs;
    }
  };

  window.CoachUI = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { api.init(); });
  } else {
    api.init();
  }
})();
