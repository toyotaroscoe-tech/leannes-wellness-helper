(function () {
  'use strict';

  var STORAGE_PREF_KEY = 'wellness_coach_view_mode_v1';

  var ASSETS = {
    meet: 'coach-avatar-hd.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png',
    full: 'coach-full.png',
    talkVideo: 'coach-talk.mp4',
    poses: {
      arms: 'coach-pose-arms.png',
      sidebend: 'coach-pose-sidebend.png',
      squat: 'coach-pose-squat.png',
      breathe: 'coach-pose-breathe.png'
    }
  };

  var state = {
    isOpen: false,
    viewMode: 'meet', // 'meet' (Jacket) | 'closeup' (Close-Up) | 'full' (Full Body)
    isSpeaking: false,
    isListening: false,
    expression: 'default', // 'default' | 'listen' | 'calm'
    tvMode: false,
    activeRoutineId: null,
    activeStepIndex: 0,
    isPaused: false,
    mirrorSide: false,
    halfwayTimer: null,
    speechMonitorTimer: null,
    levelListenerBound: false,
    lastGreetTime: 0
  };

  function getSavedViewMode() {
    try {
      var v = localStorage.getItem(STORAGE_PREF_KEY);
      if (v === 'meet' || v === 'closeup' || v === 'full') return v;
    } catch (e) {}
    return 'meet';
  }

  function saveViewMode(mode) {
    try {
      localStorage.setItem(STORAGE_PREF_KEY, mode);
    } catch (e) {}
  }

  function preloadAssets() {
    var urls = [
      ASSETS.meet,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.full,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    for (var i = 0; i < urls.length; i++) {
      var img = new Image();
      img.src = urls[i];
    }
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-styles-v70')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-styles-v70';
    style.textContent = [
      '@keyframes coachNaturalBreathe {',
      '  0%, 100% { transform: var(--coach-base-transform, scale(1)) translateY(0px); }',
      '  50% { transform: var(--coach-breathe-transform, scale(1.016)) translateY(-2.5px); }',
      '}',
      '@keyframes coachSpeakingMicroSway {',
      '  0%, 100% { transform: var(--coach-base-transform, scale(1)) translate(0px, 0px) rotate(0deg); }',
      '  33% { transform: var(--coach-breathe-transform, scale(1.015)) translate(1.2px, -2px) rotate(0.35deg); }',
      '  66% { transform: var(--coach-breathe-transform, scale(1.012)) translate(-1.2px, -1.5px) rotate(-0.35deg); }',
      '}',
      '@keyframes coachEqBar {',
      '  0%, 100% { height: 4px; }',
      '  50% { height: 14px; }',
      '}',
      '#coach-modal-overlay {',
      '  position: fixed; inset: 0; z-index: 9500;',
      '  background: rgba(15, 23, 42, 0.56);',
      '  backdrop-filter: blur(4px);',
      '  display: none; align-items: center; justify-content: center;',
      '  padding: 14px;',
      '}',
      '#coach-modal-overlay.open { display: flex; }',
      '#coach-drawer-card {',
      '  width: 100%; max-width: 580px; max-height: 92vh;',
      '  background: #ffffff; border-radius: 22px;',
      '  box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  border: 1px solid #fed7aa;',
      '}',
      '#coach-header-bar {',
      '  background: linear-gradient(135deg, #f97316, #ea580c);',
      '  color: #ffffff; padding: 12px 16px;',
      '  display: flex; align-items: center; justify-content: space-between; gap: 10px;',
      '  flex-shrink: 0;',
      '}',
      '#coach-stage-wrap {',
      '  position: relative; width: 100%; height: 248px;',
      '  background: linear-gradient(180deg, #f8fafc 0%, #eef2f6 65%, #e2e8f0 100%);',
      '  overflow: hidden; flex-shrink: 0;',
      '  border-bottom: 1px solid #e2e8f0;',
      '  transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease;',
      '  box-shadow: inset 0 0 0 2px transparent;',
      '}',
      '#coach-stage-wrap.view-full { height: 350px; }',
      '#coach-stage-wrap.is-speaking {',
      '  box-shadow: inset 0 0 0 3px #22c55e, 0 6px 20px rgba(34, 197, 94, 0.18);',
      '}',
      '.coach-stage-layer {',
      '  position: absolute; inset: 0; width: 100%; height: 100%;',
      '  object-fit: contain; object-position: center bottom;',
      '  user-select: none; pointer-events: none;',
      '  transition: opacity 0.55s cubic-bezier(0.4, 0, 0.2, 1), transform 1.4s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#coach-layer-portrait {',
      '  --coach-base-transform: scale(1.02) translateY(2px);',
      '  --coach-breathe-transform: scale(1.036) translateY(-1px);',
      '  animation: coachNaturalBreathe 6.2s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.view-closeup #coach-layer-portrait {',
      '  object-position: center 14%;',
      '  --coach-base-transform: scale(1.42) translateY(14%);',
      '  --coach-breathe-transform: scale(1.445) translateY(13.2%);',
      '}',
      '#coach-stage-wrap.is-speaking #coach-layer-portrait {',
      '  animation: coachSpeakingMicroSway 3.8s ease-in-out infinite;',
      '}',
      '#coach-layer-talk-video {',
      '  opacity: 0;',
      '  object-fit: contain; object-position: center bottom;',
      '  transform: scale(1.02) translateY(2px);',
      '  transition: opacity 0.32s ease-in-out, transform 0.6s ease;',
      '}',
      '#coach-stage-wrap.view-closeup #coach-layer-talk-video {',
      '  object-position: center 14%;',
      '  transform: scale(1.42) translateY(14%);',
      '}',
      '#coach-stage-wrap.show-talk-video #coach-layer-talk-video {',
      '  opacity: 1;',
      '}',
      '#coach-layer-full-base {',
      '  opacity: 0;',
      '  --coach-base-transform: scale(1) translateY(0px);',
      '  --coach-breathe-transform: scale(1.014) translateY(-2px);',
      '  animation: coachNaturalBreathe 6.5s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.view-full #coach-layer-full-base { opacity: 1; }',
      '#coach-layer-full-pose {',
      '  opacity: 0;',
      '  transition: opacity 1.35s cubic-bezier(0.4, 0, 0.2, 1), transform 1.6s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#coach-stage-wrap.view-full.pose-active #coach-layer-full-pose { opacity: 1; }',
      '#coach-stage-wrap.view-full.pose-active.mirror-side #coach-layer-full-pose {',
      '  transform: scaleX(-1);',
      '}',
      '#coach-status-pill {',
      '  position: absolute; top: 10px; left: 10px; z-index: 6;',
      '  background: rgba(15, 23, 42, 0.8); color: #f8fafc;',
      '  padding: 5px 11px; border-radius: 999px;',
      '  font-size: 12px; font-weight: 600;',
      '  display: inline-flex; align-items: center; gap: 7px;',
      '  backdrop-filter: blur(4px);',
      '}',
      '#coach-eq-bars { display: none; align-items: flex-end; gap: 2px; height: 14px; }',
      '#coach-stage-wrap.is-speaking #coach-eq-bars { display: inline-flex; }',
      '#coach-eq-bars span {',
      '  width: 3px; background: #4ade80; border-radius: 2px;',
      '  animation: coachEqBar 0.65s ease-in-out infinite;',
      '}',
      '#coach-eq-bars span:nth-child(2) { animation-delay: 0.18s; }',
      '#coach-eq-bars span:nth-child(3) { animation-delay: 0.34s; }',
      '#coach-pose-badge {',
      '  position: absolute; top: 42px; left: 10px; z-index: 6;',
      '  background: rgba(234, 88, 12, 0.9); color: #ffffff;',
      '  padding: 4px 10px; border-radius: 999px;',
      '  font-size: 11px; font-weight: 600;',
      '  display: none;',
      '}',
      '#coach-view-switcher {',
      '  position: absolute; bottom: 10px; right: 10px; z-index: 6;',
      '  display: inline-flex; gap: 4px;',
      '  background: rgba(15, 23, 42, 0.78); padding: 4px; border-radius: 999px;',
      '  backdrop-filter: blur(4px);',
      '}',
      '.coach-view-btn {',
      '  border: none; background: transparent; color: #e2e8f0;',
      '  font-size: 11.5px; font-weight: 600; padding: 4px 10px;',
      '  border-radius: 999px; cursor: pointer; transition: all 0.2s ease;',
      '}',
      '.coach-view-btn.active { background: #f97316; color: #ffffff; }',
      '#coach-body {',
      '  padding: 14px 16px 18px; overflow-y: auto; flex: 1;',
      '  display: flex; flex-direction: column; gap: 14px;',
      '}',
      '.coach-hdr-btn {',
      '  border: 1px solid rgba(255,255,255,0.45); background: rgba(255,255,255,0.16);',
      '  color: #ffffff; border-radius: 999px; padding: 5px 11px;',
      '  font-size: 12px; font-weight: 600; cursor: pointer;',
      '}',
      '.coach-hdr-btn.active { background: #ffffff; color: #ea580c; }',
      '#coach-drawer-card.tv-mode {',
      '  max-width: 96vw; max-height: 96vh;',
      '}',
      '#coach-drawer-card.tv-mode #coach-stage-wrap { height: 52vh; }',
      '#coach-drawer-card.tv-mode #coach-body { font-size: 1.08rem; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function buildDrawerDOM() {
    if (document.getElementById('coach-modal-overlay')) return;
    injectStyles();

    var overlay = document.createElement('div');
    overlay.id = 'coach-modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Wellness Coach');

    overlay.innerHTML = [
      '<div id="coach-drawer-card">',
      '  <div id="coach-header-bar">',
      '    <div>',
      '      <div style="font-weight:700;font-size:16px;line-height:1.2;">Wellness Coach</div>',
      '      <div style="font-size:11.5px;opacity:0.92;">Guided Movement &amp; Gentle Check-Ins</div>',
      '    </div>',
      '    <div style="display:flex;align-items:center;gap:6px;">',
      '      <button type="button" id="coach-tv-toggle" class="coach-hdr-btn">TV View</button>',
      '      <button type="button" id="coach-voice-settings-btn" class="coach-hdr-btn">Voice &amp; Key</button>',
      '      <button type="button" id="coach-close-btn" class="coach-hdr-btn" aria-label="Close Wellness Coach" style="padding:5px 10px;">✕</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-stage-wrap">',
      '    <img id="coach-layer-portrait" class="coach-stage-layer" src="' + ASSETS.meet + '" alt="Wellness Coach" />',
      '    <video id="coach-layer-talk-video" class="coach-stage-layer" src="' + ASSETS.talkVideo + '" muted loop playsinline preload="auto"></video>',
      '    <img id="coach-layer-full-base" class="coach-stage-layer" src="' + ASSETS.full + '" alt="Wellness Coach Full Body" />',
      '    <img id="coach-layer-full-pose" class="coach-stage-layer" src="' + ASSETS.poses.arms + '" alt="Exercise Demonstration" />',
      '    <div id="coach-status-pill">',
      '      <span id="coach-status-dot" style="width:8px;height:8px;border-radius:50%;background:#4ade80;display:inline-block;"></span>',
      '      <span id="coach-status-text">Coach Ready</span>',
      '      <span id="coach-eq-bars"><span></span><span></span><span></span></span>',
      '    </div>',
      '    <div id="coach-pose-badge">Follow Along</div>',
      '    <div id="coach-view-switcher" role="group" aria-label="Camera View">',
      '      <button type="button" class="coach-view-btn" data-view="meet">Jacket</button>',
      '      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-body">',
      '    <div id="family-voice-picker-mount" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px;"></div>',
      '    <div id="coach-active-step-card" style="display:none;background:#fff7ed;border:1.5px solid #fdba74;border-radius:16px;padding:14px;">',
      '      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">',
      '        <span id="coach-step-routine-title" style="font-size:12px;font-weight:700;color:#c2410c;text-transform:uppercase;letter-spacing:0.03em;">Routine</span>',
      '        <span id="coach-step-timer" style="font-size:18px;font-weight:800;color:#9a3412;">0:30</span>',
      '      </div>',
      '      <div id="coach-step-name" style="font-size:16px;font-weight:700;color:#1e293b;margin-bottom:4px;">Step Name</div>',
      '      <div id="coach-step-cue" style="font-size:13.5px;color:#475569;line-height:1.45;margin-bottom:12px;">Cue text</div>',
      '      <div style="display:flex;gap:8px;flex-wrap:wrap;">',
      '        <button type="button" id="coach-step-pause-btn" style="flex:1;min-width:84px;padding:9px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#ffffff;font-weight:600;cursor:pointer;">Pause</button>',
      '        <button type="button" id="coach-step-next-btn" style="flex:1;min-width:84px;padding:9px 12px;border-radius:10px;border:none;background:#f97316;color:#ffffff;font-weight:600;cursor:pointer;">Next</button>',
      '        <button type="button" id="coach-step-done-btn" style="flex:1;min-width:84px;padding:9px 12px;border-radius:10px;border:none;background:#16a34a;color:#ffffff;font-weight:600;cursor:pointer;">Done</button>',
      '      </div>',
      '    </div>',
      '    <div id="coach-qa-section" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:12px;">',
      '      <div style="font-size:13px;font-weight:700;color:#334155;margin-bottom:8px;">Ask Coach or Log by Voice</div>',
      '      <div id="coach-chat-log" style="max-height:150px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:8px;"></div>',
      '      <div style="display:flex;gap:6px;">',
      '        <input id="coach-chat-input" type="text" placeholder="Ask a gentle stretch or wellness question..." style="flex:1;padding:10px 12px;border-radius:12px;border:1px solid #cbd5e1;font-size:14px;" />',
      '        <button type="button" id="coach-mic-btn" title="Speak Question" style="padding:10px 12px;border-radius:12px;border:1px solid #cbd5e1;background:#ffffff;cursor:pointer;font-size:15px;">🎤</button>',
      '        <button type="button" id="coach-send-btn" style="padding:10px 15px;border-radius:12px;border:none;background:#f97316;color:#ffffff;font-weight:700;cursor:pointer;">Send</button>',
      '      </div>',
      '    </div>',
      '    <div id="coach-routines-section">',
      '      <div style="font-size:13px;font-weight:700;color:#334155;margin-bottom:8px;">Guided Movement Routines</div>',
      '      <div id="coach-routines-list" style="display:flex;flex-direction:column;gap:8px;"></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    document.body.appendChild(overlay);
    bindDrawerEvents();
  }

  function bindDrawerEvents() {
    var overlay = document.getElementById('coach-modal-overlay');
    var closeBtn = document.getElementById('coach-close-btn');
    var tvBtn = document.getElementById('coach-tv-toggle');
    var voiceBtn = document.getElementById('coach-voice-settings-btn');
    var chatInput = document.getElementById('coach-chat-input');
    var viewBtns = document.querySelectorAll('.coach-view-btn');

    if (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) closeDrawer();
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        closeDrawer();
      });
    }
    if (tvBtn) {
      tvBtn.addEventListener('click', function () {
        setTvMode(!state.tvMode);
      });
    }
    if (voiceBtn) {
      voiceBtn.addEventListener('click', function () {
        var mount = document.getElementById('family-voice-picker-mount');
        if (!mount) return;
        var isHidden = mount.style.display === 'none' || !mount.style.display;
        mount.style.display = isHidden ? 'block' : 'none';
        voiceBtn.classList.toggle('active', isHidden);
        if (isHidden && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
          window.FamilyVoice.renderPicker(mount);
        }
      });
    }
    if (chatInput) {
      chatInput.addEventListener('focus', function () {
        setExpression('listen');
      });
      chatInput.addEventListener('blur', function () {
        if (!state.isListening && state.expression === 'listen') {
          setExpression('default');
        }
      });
    }
    for (var i = 0; i < viewBtns.length; i++) {
      viewBtns[i].addEventListener('click', function () {
        var mode = this.getAttribute('data-view');
        if (mode) setViewMode(mode, true);
      });
    }
  }

  function updateStageVisuals() {
    var stage = document.getElementById('coach-stage-wrap');
    var portraitImg = document.getElementById('coach-layer-portrait');
    var talkVideo = document.getElementById('coach-layer-talk-video');
    var statusText = document.getElementById('coach-status-text');
    var viewBtns = document.querySelectorAll('.coach-view-btn');

    if (!stage) return;

    stage.classList.remove('view-meet', 'view-closeup', 'view-full');
    stage.classList.add('view-' + state.viewMode);

    if (portraitImg) {
      var targetSrc = ASSETS.meet;
      if (state.expression === 'listen') targetSrc = ASSETS.listen;
      else if (state.expression === 'calm') targetSrc = ASSETS.calm;
      if (portraitImg.getAttribute('src') !== targetSrc) {
        portraitImg.setAttribute('src', targetSrc);
      }
    }

    var shouldShowTalkVideo = state.isSpeaking && (state.viewMode === 'meet' || state.viewMode === 'closeup');
    stage.classList.toggle('is-speaking', state.isSpeaking);
    stage.classList.toggle('show-talk-video', shouldShowTalkVideo);

    if (talkVideo) {
      if (shouldShowTalkVideo) {
        if (talkVideo.paused) {
          var p = talkVideo.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } else if (!talkVideo.paused) {
        talkVideo.pause();
      }
    }

    if (statusText) {
      if (state.isSpeaking) {
        statusText.textContent = 'Coach Speaking...';
      } else if (state.isListening) {
        statusText.textContent = 'Listening...';
      } else if (state.activeRoutineId) {
        statusText.textContent = state.isPaused ? 'Routine Paused' : 'Guiding Movement';
      } else {
        statusText.textContent = 'Coach Ready';
      }
    }

    for (var i = 0; i < viewBtns.length; i++) {
      var btnView = viewBtns[i].getAttribute('data-view');
      viewBtns[i].classList.toggle('active', btnView === state.viewMode);
    }
  }

  function setViewMode(mode, userInitiated) {
    if (mode !== 'meet' && mode !== 'closeup' && mode !== 'full') return;
    state.viewMode = mode;
    if (userInitiated) saveViewMode(mode);
    updateStageVisuals();
  }

  function setExpression(expr) {
    if (expr !== 'default' && expr !== 'listen' && expr !== 'calm') expr = 'default';
    state.expression = expr;
    updateStageVisuals();
  }

  function setSpeaking(flag) {
    var next = !!flag;
    if (state.isSpeaking === next) return;
    state.isSpeaking = next;
    updateStageVisuals();
  }

  function setAudioLevel(level) {
    var num = Number(level) || 0;
    if (num > 0.04) {
      if (!state.isSpeaking) setSpeaking(true);
    } else if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) {
      if (!state.isSpeaking) setSpeaking(true);
    } else if (state.isSpeaking) {
      setSpeaking(false);
    }
  }

  function setListening(flag) {
    state.isListening = !!flag;
    if (state.isListening) {
      setExpression('listen');
    } else if (state.expression === 'listen') {
      setExpression('default');
    }
    updateStageVisuals();
  }

  function classifyPose(stepName, stepCue) {
    var text = ((stepName || '') + ' ' + (stepCue || '')).toLowerCase();
    if (/breathe|breath|inhale|exhale|calm|relax|wind-down|chest/.test(text)) {
      return { key: 'breathe', label: 'Calming Breath Hold', twoSided: false, calm: true };
    }
    if (/squat|chair|knee|leg|calf|balance|stand|march|heel/.test(text)) {
      return { key: 'squat', label: 'Gentle Lower-Body Form', twoSided: false, calm: false };
    }
    if (/side|bend|twist|neck|tilt|turn|waist|rib/.test(text)) {
      return { key: 'sidebend', label: 'Side Bend & Mobility', twoSided: true, calm: false };
    }
    return { key: 'arms', label: 'Upper-Body Reach & Stretch', twoSided: false, calm: false };
  }

  function clearHalfwayTimer() {
    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
  }

  function onRoutineStep(step, meta) {
    clearHalfwayTimer();
    state.activeRoutineId = (meta && meta.routineId) || 'active';
    state.activeStepIndex = (meta && typeof meta.stepIndex === 'number') ? meta.stepIndex : 0;
    state.isPaused = false;
    state.mirrorSide = false;

    var stage = document.getElementById('coach-stage-wrap');
    var poseImg = document.getElementById('coach-layer-full-pose');
    var poseBadge = document.getElementById('coach-pose-badge');

    var info = classifyPose(step && step.name, step && step.cue);
    setViewMode('full', false);
    setExpression(info.calm ? 'calm' : 'default');

    if (poseImg && ASSETS.poses[info.key]) {
      poseImg.setAttribute('src', ASSETS.poses[info.key]);
    }
    if (poseBadge) {
      poseBadge.textContent = info.label;
      poseBadge.style.display = 'inline-block';
    }
    if (stage) {
      stage.classList.remove('mirror-side');
      // Ease smoothly from standing stance into held demonstration pose
      stage.classList.remove('pose-active');
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (stage) stage.classList.add('pose-active');
        });
      });
    }

    var durationSec = (step && Number(step.duration)) || 30;
    if (info.twoSided && durationSec >= 12) {
      state.halfwayTimer = setTimeout(function () {
        if (!state.activeRoutineId || state.isPaused) return;
        state.mirrorSide = true;
        var st = document.getElementById('coach-stage-wrap');
        var pb = document.getElementById('coach-pose-badge');
        if (st) st.classList.add('mirror-side');
        if (pb) pb.textContent = info.label + ' (Switch Sides)';
      }, Math.round((durationSec * 1000) / 2));
    }

    updateStageVisuals();
  }

  function onRoutinePause(paused) {
    state.isPaused = !!paused;
    updateStageVisuals();
  }

  function onRoutineComplete() {
    clearHalfwayTimer();
    state.activeRoutineId = null;
    state.isPaused = false;
    state.mirrorSide = false;

    var stage = document.getElementById('coach-stage-wrap');
    var poseBadge = document.getElementById('coach-pose-badge');
    if (stage) {
      stage.classList.remove('pose-active', 'mirror-side');
    }
    if (poseBadge) {
      poseBadge.style.display = 'none';
    }
    setExpression('default');
    if (!state.tvMode) {
      setViewMode(getSavedViewMode(), false);
    }
    updateStageVisuals();
  }

  function setTvMode(enabled) {
    state.tvMode = !!enabled;
    var card = document.getElementById('coach-drawer-card');
    var tvBtn = document.getElementById('coach-tv-toggle');
    if (card) card.classList.toggle('tv-mode', state.tvMode);
    if (tvBtn) tvBtn.classList.toggle('active', state.tvMode);
    if (state.tvMode) {
      setViewMode('full', false);
    } else if (!state.activeRoutineId) {
      setViewMode(getSavedViewMode(), false);
    }
  }

  function bindVoiceSync() {
    if (!state.levelListenerBound && window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(function (lvl) {
        setAudioLevel(lvl);
      });
      state.levelListenerBound = true;
    }
    if (!state.speechMonitorTimer) {
      state.speechMonitorTimer = setInterval(function () {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          var sysSpeaking = !!window.speechSynthesis.speaking;
          if (sysSpeaking && !state.isSpeaking) {
            setSpeaking(true);
          } else if (!sysSpeaking && state.isSpeaking && !(window.FamilyVoice && window.FamilyVoice.isSpeaking)) {
            setSpeaking(false);
          }
        }
      }, 180);
    }
  }

  function greetOnOpen() {
    var now = Date.now();
    if (now - state.lastGreetTime < 45000) return;
    state.lastGreetTime = now;
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      window.FamilyVoice.speak('Hi Leanne! Ready for a gentle stretch or check-in whenever you are.');
    }
  }

  function openDrawer(options) {
    buildDrawerDOM();
    bindVoiceSync();
    var overlay = document.getElementById('coach-modal-overlay');
    if (overlay) overlay.classList.add('open');
    state.isOpen = true;
    updateStageVisuals();
    if (!options || options.silent !== true) {
      greetOnOpen();
    }
  }

  function closeDrawer() {
    var overlay = document.getElementById('coach-modal-overlay');
    if (overlay) overlay.classList.remove('open');
    state.isOpen = false;
    setSpeaking(false);
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  function init() {
    preloadAssets();
    state.viewMode = getSavedViewMode();
    buildDrawerDOM();
    bindVoiceSync();
    updateStageVisuals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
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
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    setListening: setListening,
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: greetOnOpen
  };
})();
