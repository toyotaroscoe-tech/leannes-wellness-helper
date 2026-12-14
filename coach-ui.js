(function () {
  'use strict';

  var ASSETS = {
    AVATAR_HD: 'coach-avatar-hd.png',
    AVATAR_FALLBACK: 'coach-avatar.png',
    LISTEN: 'coach-listen.png',
    CALM: 'coach-calm.png',
    FULL: 'coach-full.png',
    POSE_ARMS: 'coach-pose-arms.png',
    POSE_SIDEBEND: 'coach-pose-sidebend.png',
    POSE_SQUAT: 'coach-pose-squat.png',
    POSE_BREATHE: 'coach-pose-breathe.png'
  };

  var VIEW_MODES = {
    JACKET: 'meet',
    CLOSEUP: 'closeup',
    FULL: 'full'
  };

  var state = {
    viewMode: VIEW_MODES.JACKET,
    isSpeaking: false,
    isListening: false,
    isRoutineActive: false,
    isPaused: false,
    isTvMode: false,
    currentStepTitle: '',
    currentStepText: '',
    currentPoseKey: 'full',
    mirroredSide: false,
    halfwayTimer: null,
    audioLevel: 0,
    smoothedMouth: 0,
    animFrameId: null,
    isDrawerOpen: false
  };

  var els = {};

  function preloadAssets() {
    Object.keys(ASSETS).forEach(function (k) {
      var img = new Image();
      img.src = ASSETS[k];
    });
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-styles-v70')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-styles-v70';
    style.textContent = [
      '@keyframes coachCalmBreathe {',
      '  0%, 100% { transform: scale(1) translateY(0px); }',
      '  50% { transform: scale(1.014) translateY(-2px); }',
      '}',
      '@keyframes coachEqualizer {',
      '  0%, 100% { transform: scaleY(0.35); }',
      '  50% { transform: scaleY(1); }',
      '}',
      '#coach-stage-wrap {',
      '  position: sticky;',
      '  top: 0px;',
      '  z-index: 40;',
      '  width: 100%;',
      '  height: 295px;',
      '  border-radius: 18px;',
      '  overflow: hidden;',
      '  background: linear-gradient(180deg, #f6f4f0 0%, #eae5dc 100%);',
      '  border: 2px solid rgba(243, 112, 33, 0.25);',
      '  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.12);',
      '  transition: height 0.55s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.3s ease, box-shadow 0.3s ease;',
      '  margin-bottom: 14px;',
      '  flex-shrink: 0;',
      '}',
      '#coach-stage-wrap.view-full {',
      '  height: 390px;',
      '}',
      '#coach-stage-wrap.speaking {',
      '  border-color: #78BE20;',
      '  box-shadow: 0 0 0 3px rgba(120, 190, 32, 0.22), 0 12px 28px rgba(15, 23, 42, 0.16);',
      '}',
      '#coach-stage-wrap.listening {',
      '  border-color: #F37021;',
      '  box-shadow: 0 0 0 3px rgba(243, 112, 33, 0.22), 0 12px 28px rgba(15, 23, 42, 0.16);',
      '}',
      '.coach-layer {',
      '  position: absolute;',
      '  inset: 0;',
      '  width: 100%;',
      '  height: 100%;',
      '  object-fit: cover;',
      '  object-position: center 18%;',
      '  transition: opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1), transform 1.2s cubic-bezier(0.22, 1, 0.36, 1), object-position 0.7s ease;',
      '  pointer-events: none;',
      '  user-select: none;',
      '}',
      '.coach-layer.breathing {',
      '  animation: coachCalmBreathe 6.5s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.view-closeup .coach-portrait-layer {',
      '  transform: scale(1.36) translateY(8%);',
      '  object-position: center 14%;',
      '}',
      '#coach-stage-wrap.view-jacket .coach-portrait-layer {',
      '  transform: scale(1.0) translateY(0%);',
      '  object-position: center 18%;',
      '}',
      '.coach-full-layer {',
      '  object-fit: contain;',
      '  object-position: center center;',
      '  background: linear-gradient(180deg, #f5f2ec 0%, #e5dfd5 100%);',
      '}',
      '.coach-full-layer.mirrored {',
      '  transform: scaleX(-1);',
      '}',
      '#coach-mouth-canvas {',
      '  position: absolute;',
      '  inset: 0;',
      '  width: 100%;',
      '  height: 100%;',
      '  pointer-events: none;',
      '  z-index: 12;',
      '}',
      '#coach-status-pill {',
      '  position: absolute;',
      '  top: 10px;',
      '  left: 10px;',
      '  z-index: 20;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 7px;',
      '  padding: 5px 11px;',
      '  border-radius: 999px;',
      '  background: rgba(15, 23, 42, 0.78);',
      '  backdrop-filter: blur(6px);',
      '  color: #ffffff;',
      '  font-size: 12px;',
      '  font-weight: 600;',
      '  letter-spacing: 0.01em;',
      '}',
      '#coach-status-dot {',
      '  width: 8px;',
      '  height: 8px;',
      '  border-radius: 50%;',
      '  background: #78BE20;',
      '  box-shadow: 0 0 8px #78BE20;',
      '}',
      '#coach-eq-bars {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 2px;',
      '  height: 12px;',
      '}',
      '#coach-eq-bars span {',
      '  width: 2.5px;',
      '  height: 10px;',
      '  border-radius: 2px;',
      '  background: #78BE20;',
      '  transform: scaleY(0.3);',
      '  transition: transform 0.08s ease;',
      '}',
      '#coach-view-switcher {',
      '  position: absolute;',
      '  bottom: 10px;',
      '  right: 10px;',
      '  z-index: 22;',
      '  display: inline-flex;',
      '  background: rgba(15, 23, 42, 0.80);',
      '  backdrop-filter: blur(6px);',
      '  padding: 3px;',
      '  border-radius: 999px;',
      '  border: 1px solid rgba(255, 255, 255, 0.16);',
      '  gap: 2px;',
      '}',
      '.coach-view-btn {',
      '  border: none;',
      '  background: transparent;',
      '  color: #e2e8f0;',
      '  font-size: 11px;',
      '  font-weight: 700;',
      '  padding: 5px 10px;',
      '  border-radius: 999px;',
      '  cursor: pointer;',
      '  transition: background 0.2s ease, color 0.2s ease;',
      '}',
      '.coach-view-btn.active {',
      '  background: #F37021;',
      '  color: #ffffff;',
      '}',
      '#coach-form-cue-pill {',
      '  position: absolute;',
      '  bottom: 10px;',
      '  left: 10px;',
      '  z-index: 21;',
      '  padding: 5px 10px;',
      '  border-radius: 10px;',
      '  background: rgba(255, 255, 255, 0.90);',
      '  color: #1e293b;',
      '  font-size: 11.5px;',
      '  font-weight: 700;',
      '  box-shadow: 0 2px 8px rgba(0,0,0,0.12);',
      '  max-width: 58%;',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '  display: none;',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function ensureStageDom() {
    var wrap = document.getElementById('coach-stage-wrap');
    if (!wrap) {
      var drawer = document.querySelector('#coach-drawer, .coach-drawer, [data-coach-drawer]');
      if (!drawer) return null;
      wrap = document.createElement('div');
      wrap.id = 'coach-stage-wrap';
      var scrollArea = drawer.querySelector('.coach-drawer-body, .drawer-body, [data-coach-scroll]') || drawer;
      scrollArea.insertBefore(wrap, scrollArea.firstChild);
    }

    if (wrap.dataset.builtV70 === '1') {
      return wrap;
    }

    wrap.innerHTML = '';
    wrap.className = 'view-jacket';

    var portraitBase = document.createElement('img');
    portraitBase.id = 'coach-portrait-base';
    portraitBase.className = 'coach-layer coach-portrait-layer breathing';
    portraitBase.src = ASSETS.AVATAR_HD;
    portraitBase.alt = 'Wellness Coach';
    portraitBase.onerror = function () {
      if (portraitBase.src.indexOf(ASSETS.AVATAR_FALLBACK) === -1) {
        portraitBase.src = ASSETS.AVATAR_FALLBACK;
      }
    };

    var portraitExpr = document.createElement('img');
    portraitExpr.id = 'coach-portrait-expr';
    portraitExpr.className = 'coach-layer coach-portrait-layer breathing';
    portraitExpr.src = ASSETS.LISTEN;
    portraitExpr.alt = 'Coach Expression';
    portraitExpr.style.opacity = '0';

    var fullBase = document.createElement('img');
    fullBase.id = 'coach-full-base';
    fullBase.className = 'coach-layer coach-full-layer breathing';
    fullBase.src = ASSETS.FULL;
    fullBase.alt = 'Full Body Coach';
    fullBase.style.opacity = '0';

    var fullPose = document.createElement('img');
    fullPose.id = 'coach-full-pose';
    fullPose.className = 'coach-layer coach-full-layer';
    fullPose.src = ASSETS.POSE_ARMS;
    fullPose.alt = 'Exercise Demonstration';
    fullPose.style.opacity = '0';

    var mouthCanvas = document.createElement('canvas');
    mouthCanvas.id = 'coach-mouth-canvas';
    mouthCanvas.width = 480;
    mouthCanvas.height = 360;

    var statusPill = document.createElement('div');
    statusPill.id = 'coach-status-pill';
    statusPill.innerHTML = [
      '<span id="coach-status-dot"></span>',
      '<span id="coach-status-text">Coach Ready</span>',
      '<span id="coach-eq-bars"><span></span><span></span><span></span><span></span></span>'
    ].join('');

    var formCue = document.createElement('div');
    formCue.id = 'coach-form-cue-pill';

    var switcher = document.createElement('div');
    switcher.id = 'coach-view-switcher';
    switcher.innerHTML = [
      '<button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '<button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '<button type="button" class="coach-view-btn" data-view="full">Full Body</button>'
    ].join('');

    switcher.addEventListener('click', function (e) {
      var btn = e.target.closest('.coach-view-btn');
      if (!btn) return;
      e.stopPropagation();
      setViewMode(btn.getAttribute('data-view'));
    });

    wrap.appendChild(portraitBase);
    wrap.appendChild(portraitExpr);
    wrap.appendChild(fullBase);
    wrap.appendChild(fullPose);
    wrap.appendChild(mouthCanvas);
    wrap.appendChild(statusPill);
    wrap.appendChild(formCue);
    wrap.appendChild(switcher);

    wrap.dataset.builtV70 = '1';

    els.wrap = wrap;
    els.portraitBase = portraitBase;
    els.portraitExpr = portraitExpr;
    els.fullBase = fullBase;
    els.fullPose = fullPose;
    els.mouthCanvas = mouthCanvas;
    els.statusText = document.getElementById('coach-status-text');
    els.statusDot = document.getElementById('coach-status-dot');
    els.eqBars = document.getElementById('coach-eq-bars');
    els.formCue = formCue;
    els.switcher = switcher;

    startRenderLoop();
    return wrap;
  }

  function setStatus(text, mode) {
    if (!els.statusText) return;
    els.statusText.textContent = text;
    if (els.statusDot) {
      if (mode === 'speaking') {
        els.statusDot.style.background = '#78BE20';
        els.statusDot.style.boxShadow = '0 0 10px #78BE20';
      } else if (mode === 'listening') {
        els.statusDot.style.background = '#F37021';
        els.statusDot.style.boxShadow = '0 0 10px #F37021';
      } else {
        els.statusDot.style.background = '#38bdf8';
        els.statusDot.style.boxShadow = '0 0 8px #38bdf8';
      }
    }
  }

  function setExpression(exprKey) {
    if (!els.portraitExpr || !els.portraitBase) return;
    if (state.viewMode === VIEW_MODES.FULL) {
      els.portraitExpr.style.opacity = '0';
      return;
    }
    if (exprKey === 'listen') {
      els.portraitExpr.src = ASSETS.LISTEN;
      els.portraitExpr.style.opacity = '1';
      setStatus('Listening...', 'listening');
    } else if (exprKey === 'calm') {
      els.portraitExpr.src = ASSETS.CALM;
      els.portraitExpr.style.opacity = '1';
      setStatus('Calm Breathing', 'ready');
    } else {
      els.portraitExpr.style.opacity = '0';
      if (!state.isSpeaking) {
        setStatus('Coach Ready', 'ready');
      }
    }
  }

  function detectPoseForText(text) {
    var t = (text || '').toLowerCase();
    if (/breathe|inhale|exhale|calm|chest|heart|relax/.test(t)) {
      return { key: 'breathe', src: ASSETS.POSE_BREATHE, label: 'Calming Breath & Posture', twoSided: false };
    }
    if (/squat|knee|calf|leg|chair|heel|ankle|march|balance/.test(t)) {
      return { key: 'squat', src: ASSETS.POSE_SQUAT, label: 'Gentle Lower-Body Form', twoSided: false };
    }
    if (/side|bend|twist|neck|tilt|waist|spine|hip/.test(t)) {
      return { key: 'sidebend', src: ASSETS.POSE_SIDEBEND, label: 'Gentle Side Stretch', twoSided: true };
    }
    if (/arm|shoulder|reach|overhead|stretch|wrist|hand|upper/.test(t)) {
      return { key: 'arms', src: ASSETS.POSE_ARMS, label: 'Overhead Reach & Shoulder Stretch', twoSided: false };
    }
    return { key: 'full', src: ASSETS.FULL, label: 'Ready Stance', twoSided: false };
  }

  function applyFullBodyPose(poseInfo, durationSec) {
    if (!els.fullBase || !els.fullPose) return;

    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
    state.mirroredSide = false;
    els.fullPose.classList.remove('mirrored');

    if (!poseInfo || poseInfo.key === 'full') {
      els.fullPose.style.opacity = '0';
      els.fullBase.style.opacity = state.viewMode === VIEW_MODES.FULL ? '1' : '0';
      if (els.formCue) els.formCue.style.display = 'none';
      return;
    }

    state.currentPoseKey = poseInfo.key;
    els.fullPose.src = poseInfo.src;
    if (state.viewMode === VIEW_MODES.FULL) {
      els.fullBase.style.opacity = '1';
      els.fullPose.style.opacity = '1';
      if (els.formCue) {
        els.formCue.textContent = poseInfo.label;
        els.formCue.style.display = 'block';
      }
    }

    // Single unhurried halfway side-switch for two-sided stretches
    if (poseInfo.twoSided) {
      var halfMs = Math.max(6000, Math.round(((durationSec || 30) * 1000) / 2));
      state.halfwayTimer = setTimeout(function () {
        if (!state.isRoutineActive || state.isPaused) return;
        state.mirroredSide = true;
        els.fullPose.classList.add('mirrored');
        if (els.formCue) {
          els.formCue.textContent = poseInfo.label + ' (Switch Sides)';
        }
      }, halfMs);
    }
  }

  function setViewMode(mode) {
    ensureStageDom();
    if (!els.wrap) return;

    if (mode === 'jacket') mode = VIEW_MODES.JACKET;
    state.viewMode = mode;

    els.wrap.classList.remove('view-jacket', 'view-closeup', 'view-full');
    if (mode === VIEW_MODES.CLOSEUP) {
      els.wrap.classList.add('view-closeup');
    } else if (mode === VIEW_MODES.FULL) {
      els.wrap.classList.add('view-full');
    } else {
      els.wrap.classList.add('view-jacket');
    }

    if (els.switcher) {
      var btns = els.switcher.querySelectorAll('.coach-view-btn');
      btns.forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-view') === mode);
      });
    }

    if (mode === VIEW_MODES.FULL) {
      els.portraitBase.style.opacity = '0';
      els.portraitExpr.style.opacity = '0';
      els.fullBase.style.opacity = '1';
      if (state.isRoutineActive && state.currentPoseKey !== 'full') {
        els.fullPose.style.opacity = '1';
        if (els.formCue) els.formCue.style.display = 'block';
      } else {
        els.fullPose.style.opacity = '0';
        if (els.formCue) els.formCue.style.display = 'none';
      }
    } else {
      els.fullBase.style.opacity = '0';
      els.fullPose.style.opacity = '0';
      if (els.formCue) els.formCue.style.display = 'none';
      els.portraitBase.style.opacity = '1';
      if (state.isListening) {
        setExpression('listen');
      } else if (state.currentPoseKey === 'breathe' && state.isRoutineActive) {
        setExpression('calm');
      } else {
        els.portraitExpr.style.opacity = '0';
      }
    }
  }

  function drawSpeechMouth() {
    if (!els.mouthCanvas) return;
    var canvas = els.mouthCanvas;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    var openAmt = state.smoothedMouth;
    if (openAmt < 0.03) return;

    // Anchor coordinates tuned to studio portrait & full-body face positions
    var cx = canvas.width * 0.5;
    var cy = canvas.height * 0.305;
    var rx = 11.5;
    var ry = 1.5 + openAmt * 7.5;

    if (state.viewMode === VIEW_MODES.CLOSEUP) {
      cy = canvas.height * 0.34;
      rx = 15.5;
      ry = 2.0 + openAmt * 10.5;
    } else if (state.viewMode === VIEW_MODES.FULL) {
      cy = canvas.height * 0.215;
      rx = 6.2;
      ry = 0.8 + openAmt * 3.8;
    }

    ctx.save();
    // Subtle soft shadow contour for natural syllable articulation
    var grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, 'rgba(68, 24, 24, ' + (0.68 * openAmt).toFixed(3) + ')');
    grad.addColorStop(0.65, 'rgba(138, 58, 54, ' + (0.45 * openAmt).toFixed(3) + ')');
    grad.addColorStop(1, 'rgba(195, 110, 100, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper teeth highlight on wider vowels
    if (openAmt > 0.38) {
      ctx.fillStyle = 'rgba(255, 250, 246, ' + (0.42 * (openAmt - 0.3)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.32, rx * 0.62, ry * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function updateEqBars(level) {
    if (!els.eqBars) return;
    var bars = els.eqBars.querySelectorAll('span');
    if (!bars.length) return;
    var t = performance.now() * 0.012;
    for (var i = 0; i < bars.length; i++) {
      var scale = level > 0.04
        ? Math.max(0.28, Math.min(1.0, level * (0.75 + 0.45 * Math.sin(t + i * 1.4))))
        : 0.25;
      bars[i].style.transform = 'scaleY(' + scale.toFixed(2) + ')';
    }
  }

  function startRenderLoop() {
    if (state.animFrameId) return;
    function tick() {
      var target = 0;
      if (state.isSpeaking) {
        if (state.audioLevel > 0.02) {
          target = Math.min(1, state.audioLevel * 1.65);
        } else {
          // Gentle natural cadence when browser speechSynthesis doesn't emit raw PCM levels
          var now = performance.now() * 0.014;
          target = 0.25 + 0.45 * Math.abs(Math.sin(now)) * Math.abs(Math.cos(now * 0.63));
        }
      }

      // Fast attack, smooth natural release
      var lerp = target > state.smoothedMouth ? 0.38 : 0.22;
      state.smoothedMouth += (target - state.smoothedMouth) * lerp;

      drawSpeechMouth();
      updateEqBars(state.smoothedMouth);
      state.animFrameId = requestAnimationFrame(tick);
    }
    state.animFrameId = requestAnimationFrame(tick);
  }

  function setSpeaking(speaking) {
    ensureStageDom();
    state.isSpeaking = !!speaking;
    if (els.wrap) {
      els.wrap.classList.toggle('speaking', state.isSpeaking);
    }
    if (state.isSpeaking) {
      setStatus('Coach Speaking', 'speaking');
      if (state.viewMode !== VIEW_MODES.FULL && els.portraitExpr) {
        els.portraitExpr.style.opacity = '0';
      }
    } else {
      state.audioLevel = 0;
      if (state.isListening) {
        setExpression('listen');
      } else if (state.currentPoseKey === 'breathe' && state.isRoutineActive) {
        setExpression('calm');
      } else {
        setStatus('Coach Ready', 'ready');
      }
    }
  }

  function setAudioLevel(lvl) {
    var num = Number(lvl) || 0;
    state.audioLevel = num;
    if (num > 0.03 && !state.isSpeaking) {
      setSpeaking(true);
    }
  }

  function setListening(listening) {
    ensureStageDom();
    state.isListening = !!listening;
    if (els.wrap) {
      els.wrap.classList.toggle('listening', state.isListening);
    }
    if (state.isListening) {
      setExpression('listen');
    } else if (!state.isSpeaking) {
      setExpression('neutral');
    }
  }

  function bindVoiceAndInputHooks() {
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(function (lvl) {
        setAudioLevel(lvl);
      });
    }

    // Monitor browser speechSynthesis state so lips stop cleanly when speech ends
    setInterval(function () {
      if ('speechSynthesis' in window) {
        if (window.speechSynthesis.speaking && !state.isSpeaking) {
          setSpeaking(true);
        } else if (!window.speechSynthesis.speaking && state.isSpeaking && state.audioLevel <= 0.02) {
          setSpeaking(false);
        }
      }
    }, 180);

    // Switch to attentive listening portrait when user focuses chat input or mic
    document.addEventListener('focusin', function (e) {
      var target = e.target;
      if (!target) return;
      if (target.matches('#coach-chat-input, [data-coach-input], textarea, input[type="text"]')) {
        var drawer = target.closest('#coach-drawer, .coach-drawer, [data-coach-drawer]');
        if (drawer) setListening(true);
      }
    });

    document.addEventListener('focusout', function (e) {
      var target = e.target;
      if (!target) return;
      if (target.matches('#coach-chat-input, [data-coach-input], textarea, input[type="text"]')) {
        setListening(false);
      }
    });
  }

  function onRoutineStep(stepInfo) {
    ensureStageDom();
    state.isRoutineActive = true;
    state.isPaused = false;
    var title = (stepInfo && (stepInfo.title || stepInfo.name)) || '';
    var desc = (stepInfo && (stepInfo.instruction || stepInfo.text || stepInfo.desc)) || '';
    var duration = (stepInfo && (stepInfo.duration || stepInfo.seconds)) || 30;
    state.currentStepTitle = title;
    state.currentStepText = desc;

    var pose = detectPoseForText(title + ' ' + desc);
    setViewMode(VIEW_MODES.FULL);
    applyFullBodyPose(pose, duration);
  }

  function onRoutineComplete() {
    state.isRoutineActive = false;
    state.isPaused = false;
    state.currentPoseKey = 'full';
    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
    if (els.fullPose) {
      els.fullPose.style.opacity = '0';
      els.fullPose.classList.remove('mirrored');
    }
    if (els.formCue) els.formCue.style.display = 'none';
    setViewMode(VIEW_MODES.JACKET);
    setExpression('neutral');
  }

  function onRoutinePause(paused) {
    state.isPaused = !!paused;
    setStatus(state.isPaused ? 'Paused' : 'Coach Ready', 'ready');
  }

  function setTvMode(enabled) {
    state.isTvMode = !!enabled;
    if (state.isTvMode) {
      setViewMode(VIEW_MODES.FULL);
    }
  }

  function greetOnOpen() {
    if (sessionStorage.getItem('coach_greeted_v70') === '1') return;
    sessionStorage.setItem('coach_greeted_v70', '1');
    var greeting = 'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.';
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      setTimeout(function () {
        window.FamilyVoice.speak(greeting, {
          onStart: function () { setSpeaking(true); },
          onEnd: function () { setSpeaking(false); }
        });
      }, 450);
    }
  }

  function init() {
    preloadAssets();
    injectStyles();
    ensureStageDom();
    bindVoiceAndInputHooks();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Re-check DOM dynamically when drawer opens
  var observer = new MutationObserver(function () {
    var wrap = ensureStageDom();
    if (wrap && !state.isDrawerOpen) {
      var drawer = wrap.closest('#coach-drawer, .coach-drawer, [data-coach-drawer]');
      if (drawer && drawer.offsetParent !== null) {
        state.isDrawerOpen = true;
        greetOnOpen();
      }
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });

  window.CoachUI = {
    init: init,
    setViewMode: setViewMode,
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    setListening: setListening,
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutineComplete: onRoutineComplete,
    onRoutinePause: onRoutinePause,
    setTvMode: setTvMode,
    greetOnOpen: greetOnOpen
  };
})();
