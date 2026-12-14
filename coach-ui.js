(function () {
  'use strict';

  var VIEW_MODES = {
    JACKET: 'meet',
    CLOSEUP: 'closeup',
    FULL: 'full'
  };

  var POSE_MAP = {
    arms: { file: 'coach-pose-arms.png', label: 'Overhead Arm Reach (Hold Calmly)', twoSided: false },
    sidebend: { file: 'coach-pose-sidebend.png', label: 'Gentle Side Bend (Hold & Switch Halfway)', twoSided: true },
    squat: { file: 'coach-pose-squat.png', label: 'Low-Impact Half Squat (Hold Steady)', twoSided: false },
    breathe: { file: 'coach-pose-breathe.png', label: 'Calming Belly & Heart Breath', twoSided: false }
  };

  var EXPRESSIONS = {
    smile: 'coach-avatar-hd.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png'
  };

  var state = {
    initialized: false,
    drawerOpen: false,
    viewMode: VIEW_MODES.JACKET,
    expression: 'smile',
    isSpeaking: false,
    isListening: false,
    audioLevel: 0,
    smoothedLevel: 0,
    activePoseKey: null,
    stepPaused: false,
    stepHalfwayTimer: null,
    mirrored: false,
    greetedThisSession: false,
    rafId: null
  };

  var dom = {};

  function preloadAssets() {
    var files = [
      'coach-avatar-hd.png',
      'coach-avatar.png',
      'coach-full.png',
      'coach-pose-arms.png',
      'coach-pose-sidebend.png',
      'coach-pose-squat.png',
      'coach-pose-breathe.png',
      'coach-listen.png',
      'coach-calm.png'
    ];
    files.forEach(function (src) {
      var img = new Image();
      img.src = src;
    });
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-photo-styles')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-photo-styles';
    style.textContent = [
      '@keyframes coachGentleBreathe {',
      '  0%, 100% { transform: scale(1) translateY(0px); }',
      '  50% { transform: scale(1.016) translateY(-2px); }',
      '}',
      '@keyframes coachEqPulse {',
      '  0%, 100% { transform: scaleY(0.3); }',
      '  50% { transform: scaleY(1); }',
      '}',
      '#coach-floating-trigger {',
      '  position: fixed;',
      '  bottom: 18px;',
      '  right: 18px;',
      '  z-index: 9998;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 8px;',
      '  background: linear-gradient(135deg, #f37021 0%, #e05a10 100%);',
      '  color: #ffffff;',
      '  border: none;',
      '  border-radius: 999px;',
      '  padding: 11px 18px;',
      '  font-size: 14px;',
      '  font-weight: 700;',
      '  cursor: pointer;',
      '  box-shadow: 0 8px 22px rgba(243, 112, 33, 0.36);',
      '  transition: transform 0.18s ease, box-shadow 0.18s ease;',
      '}',
      '#coach-floating-trigger:hover { transform: translateY(-2px); box-shadow: 0 10px 26px rgba(243, 112, 33, 0.44); }',
      '#coach-drawer-backdrop {',
      '  position: fixed;',
      '  inset: 0;',
      '  background: rgba(15, 23, 42, 0.45);',
      '  z-index: 10000;',
      '  display: none;',
      '  align-items: flex-end;',
      '  justify-content: center;',
      '  backdrop-filter: blur(2px);',
      '}',
      '#coach-drawer-backdrop.open { display: flex; }',
      '#coach-drawer-panel {',
      '  width: 100%;',
      '  max-width: 560px;',
      '  max-height: 92vh;',
      '  background: #fffaf5;',
      '  border-radius: 22px 22px 0 0;',
      '  box-shadow: 0 -10px 36px rgba(15, 23, 42, 0.24);',
      '  display: flex;',
      '  flex-direction: column;',
      '  overflow: hidden;',
      '}',
      '@media (min-width: 640px) {',
      '  #coach-drawer-backdrop { align-items: center; padding: 16px; }',
      '  #coach-drawer-panel { border-radius: 22px; max-height: 90vh; }',
      '}',
      '#coach-drawer-header {',
      '  background: linear-gradient(135deg, #f37021 0%, #e65c12 100%);',
      '  color: #ffffff;',
      '  padding: 12px 16px;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  flex-shrink: 0;',
      '}',
      '#coach-drawer-body {',
      '  overflow-y: auto;',
      '  padding: 14px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 14px;',
      '}',
      '#coach-stage-wrap {',
      '  position: relative;',
      '  width: 100%;',
      '  height: 290px;',
      '  border-radius: 18px;',
      '  overflow: hidden;',
      '  background: linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%);',
      '  border: 2px solid #e2e8f0;',
      '  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);',
      '  transition: height 0.45s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.25s ease;',
      '  flex-shrink: 0;',
      '}',
      '#coach-stage-wrap.mode-full { height: 410px; }',
      '#coach-stage-wrap.mode-closeup { height: 270px; }',
      '#coach-stage-wrap.speaking { border-color: #16a34a; box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.22); }',
      '.coach-stage-layer {',
      '  position: absolute;',
      '  inset: 0;',
      '  width: 100%;',
      '  height: 100%;',
      '  object-fit: cover;',
      '  object-position: center 16%;',
      '  transition: opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1), transform 1.2s cubic-bezier(0.4, 0, 0.2, 1);',
      '  animation: coachGentleBreathe 6.5s ease-in-out infinite;',
      '  pointer-events: none;',
      '}',
      '#coach-stage-wrap.mode-closeup .coach-portrait-layer {',
      '  transform: scale(1.36) translateY(8%);',
      '  object-position: center 14%;',
      '}',
      '#coach-stage-wrap.mode-full .coach-full-layer {',
      '  object-fit: contain;',
      '  object-position: center bottom;',
      '  background: #eef2f6;',
      '}',
      '#coach-mouth-canvas {',
      '  position: absolute;',
      '  inset: 0;',
      '  width: 100%;',
      '  height: 100%;',
      '  pointer-events: none;',
      '  z-index: 6;',
      '}',
      '#coach-stage-pill {',
      '  position: absolute;',
      '  top: 10px;',
      '  left: 10px;',
      '  z-index: 10;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 7px;',
      '  background: rgba(15, 23, 42, 0.78);',
      '  color: #ffffff;',
      '  padding: 5px 11px;',
      '  border-radius: 999px;',
      '  font-size: 12px;',
      '  font-weight: 600;',
      '  backdrop-filter: blur(4px);',
      '}',
      '.coach-eq-bars { display: inline-flex; align-items: center; gap: 2px; height: 12px; }',
      '.coach-eq-bars span { width: 3px; height: 10px; background: #4ade80; border-radius: 2px; transform: scaleY(0.3); }',
      '#coach-stage-wrap.speaking .coach-eq-bars span { animation: coachEqPulse 0.45s ease-in-out infinite; }',
      '#coach-stage-wrap.speaking .coach-eq-bars span:nth-child(2) { animation-delay: 0.12s; }',
      '#coach-stage-wrap.speaking .coach-eq-bars span:nth-child(3) { animation-delay: 0.24s; }',
      '#coach-view-switcher {',
      '  position: absolute;',
      '  bottom: 10px;',
      '  right: 10px;',
      '  z-index: 12;',
      '  display: inline-flex;',
      '  background: rgba(15, 23, 42, 0.82);',
      '  padding: 3px;',
      '  border-radius: 999px;',
      '  gap: 2px;',
      '  backdrop-filter: blur(4px);',
      '}',
      '.coach-view-btn {',
      '  border: none;',
      '  background: transparent;',
      '  color: #cbd5e1;',
      '  font-size: 11px;',
      '  font-weight: 700;',
      '  padding: 5px 10px;',
      '  border-radius: 999px;',
      '  cursor: pointer;',
      '  transition: background 0.18s ease, color 0.18s ease;',
      '}',
      '.coach-view-btn.active { background: #f37021; color: #ffffff; }',
      '#coach-form-banner {',
      '  position: absolute;',
      '  bottom: 10px;',
      '  left: 10px;',
      '  z-index: 11;',
      '  background: rgba(22, 101, 52, 0.88);',
      '  color: #ffffff;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  padding: 5px 10px;',
      '  border-radius: 10px;',
      '  display: none;',
      '}',
      '#coach-form-banner.visible { display: block; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function buildUI() {
    if (document.getElementById('coach-drawer-backdrop')) return;

    var trigger = document.getElementById('coach-floating-trigger');
    if (!trigger) {
      trigger = document.createElement('button');
      trigger.id = 'coach-floating-trigger';
      trigger.type = 'button';
      trigger.innerHTML = '<span>🌿</span><span>Wellness Coach</span>';
      document.body.appendChild(trigger);
    }
    dom.trigger = trigger;

    var backdrop = document.createElement('div');
    backdrop.id = 'coach-drawer-backdrop';
    backdrop.innerHTML = [
      '<div id="coach-drawer-panel" role="dialog" aria-label="Wellness Coach">',
      '  <div id="coach-drawer-header">',
      '    <div style="display:flex;align-items:center;gap:8px;">',
      '      <span style="font-size:18px;">🌿</span>',
      '      <div>',
      '        <div style="font-weight:800;font-size:15px;line-height:1.1;">Wellness Coach</div>',
      '        <div style="font-size:11px;opacity:0.9;">Guided Movement &amp; Gentle Check-Ins</div>',
      '      </div>',
      '    </div>',
      '    <div style="display:flex;align-items:center;gap:6px;">',
      '      <button type="button" id="coach-tv-btn" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.35);color:#fff;border-radius:999px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">TV View</button>',
      '      <button type="button" id="coach-voice-toggle-btn" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.35);color:#fff;border-radius:999px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">Voice &amp; Key</button>',
      '      <button type="button" id="coach-close-btn" aria-label="Close" style="background:rgba(15,23,42,0.25);border:none;color:#fff;width:30px;height:30px;border-radius:50%;font-size:16px;font-weight:700;cursor:pointer;">✕</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-drawer-body">',
      '    <div id="coach-stage-wrap" class="mode-meet">',
      '      <img id="coach-portrait-base" class="coach-stage-layer coach-portrait-layer" src="coach-avatar-hd.png" alt="Wellness Coach" />',
      '      <img id="coach-portrait-expr" class="coach-stage-layer coach-portrait-layer" src="coach-listen.png" alt="" style="opacity:0;" />',
      '      <img id="coach-full-base" class="coach-stage-layer coach-full-layer" src="coach-full.png" alt="Full Body Coach" style="opacity:0;" />',
      '      <img id="coach-full-pose" class="coach-stage-layer coach-full-layer" src="coach-pose-arms.png" alt="" style="opacity:0;" />',
      '      <canvas id="coach-mouth-canvas"></canvas>',
      '      <div id="coach-stage-pill">',
      '        <span class="coach-eq-bars"><span></span><span></span><span></span></span>',
      '        <span id="coach-stage-status">Coach Ready</span>',
      '      </div>',
      '      <div id="coach-form-banner"></div>',
      '      <div id="coach-view-switcher">',
      '        <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '        <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '        <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '      </div>',
      '    </div>',
      '    <div id="coach-dynamic-mount"></div>',
      '  </div>',
      '</div>'
    ].join('');

    document.body.appendChild(backdrop);

    dom.backdrop = backdrop;
    dom.panel = document.getElementById('coach-drawer-panel');
    dom.body = document.getElementById('coach-drawer-body');
    dom.stage = document.getElementById('coach-stage-wrap');
    dom.portraitBase = document.getElementById('coach-portrait-base');
    dom.portraitExpr = document.getElementById('coach-portrait-expr');
    dom.fullBase = document.getElementById('coach-full-base');
    dom.fullPose = document.getElementById('coach-full-pose');
    dom.mouthCanvas = document.getElementById('coach-mouth-canvas');
    dom.status = document.getElementById('coach-stage-status');
    dom.formBanner = document.getElementById('coach-form-banner');
    dom.dynamicMount = document.getElementById('coach-dynamic-mount');
    dom.closeBtn = document.getElementById('coach-close-btn');
    dom.tvBtn = document.getElementById('coach-tv-btn');
    dom.voiceToggleBtn = document.getElementById('coach-voice-toggle-btn');

    dom.portraitBase.onerror = function () {
      if (dom.portraitBase.src.indexOf('coach-avatar.png') === -1) {
        dom.portraitBase.src = 'coach-avatar.png';
      }
    };
  }

  function setViewMode(mode) {
    if (!dom.stage) return;
    var target = mode || VIEW_MODES.JACKET;
    if (target === 'jacket') target = VIEW_MODES.JACKET;
    state.viewMode = target;

    dom.stage.classList.remove('mode-meet', 'mode-closeup', 'mode-full');
    dom.stage.classList.add('mode-' + target);

    var btns = dom.stage.querySelectorAll('.coach-view-btn');
    btns.forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === target);
    });

    if (target === VIEW_MODES.FULL) {
      dom.fullBase.style.opacity = '1';
      dom.portraitBase.style.opacity = '0';
      dom.portraitExpr.style.opacity = '0';
      if (state.activePoseKey && POSE_MAP[state.activePoseKey]) {
        dom.fullPose.style.opacity = '1';
      }
    } else {
      dom.fullBase.style.opacity = '0';
      dom.fullPose.style.opacity = '0';
      dom.portraitBase.style.opacity = '1';
      applyExpression(state.expression);
    }
  }

  function applyExpression(exprKey) {
    state.expression = exprKey || 'smile';
    if (!dom.portraitExpr || state.viewMode === VIEW_MODES.FULL) return;
    if (state.expression === 'smile' || !EXPRESSIONS[state.expression]) {
      dom.portraitExpr.style.opacity = '0';
    } else {
      var targetSrc = EXPRESSIONS[state.expression];
      if (dom.portraitExpr.getAttribute('src') !== targetSrc) {
        dom.portraitExpr.src = targetSrc;
      }
      dom.portraitExpr.style.opacity = '1';
    }
  }

  function classifyPose(text) {
    var t = String(text || '').toLowerCase();
    if (/squat|chair|knee|calf|leg|march|heel|stand|balance/.test(t)) return 'squat';
    if (/side|bend|twist|turn|neck|tilt|lean|waist/.test(t)) return 'sidebend';
    if (/breath|inhale|exhale|calm|relax|rest|heart|belly|pause|cool/.test(t)) return 'breathe';
    return 'arms';
  }

  function onRoutineStep(stepOrTitle, stepText, durationSec) {
    var combined = (typeof stepOrTitle === 'object' && stepOrTitle !== null)
      ? ((stepOrTitle.title || '') + ' ' + (stepOrTitle.cue || stepOrTitle.text || ''))
      : ((stepOrTitle || '') + ' ' + (stepText || ''));
    var dur = (typeof stepOrTitle === 'object' && stepOrTitle !== null)
      ? (Number(stepOrTitle.duration) || 30)
      : (Number(durationSec) || 30);

    var poseKey = classifyPose(combined);
    var spec = POSE_MAP[poseKey] || POSE_MAP.arms;

    state.activePoseKey = poseKey;
    state.stepPaused = false;
    state.mirrored = false;

    if (state.stepHalfwayTimer) {
      clearTimeout(state.stepHalfwayTimer);
      state.stepHalfwayTimer = null;
    }

    setViewMode(VIEW_MODES.FULL);

    if (dom.fullPose) {
      dom.fullPose.style.transform = 'scale(1)';
      dom.fullPose.src = spec.file;
      dom.fullPose.style.opacity = '1';
    }
    if (dom.formBanner) {
      dom.formBanner.textContent = spec.label;
      dom.formBanner.classList.add('visible');
    }

    if (spec.twoSided && dur >= 14) {
      state.stepHalfwayTimer = setTimeout(function () {
        if (!state.stepPaused && state.activePoseKey === poseKey && dom.fullPose) {
          state.mirrored = true;
          dom.fullPose.style.transform = 'scaleX(-1)';
          if (dom.formBanner) {
            dom.formBanner.textContent = spec.label + ' — Opposite Side';
          }
        }
      }, Math.round((dur * 1000) / 2));
    }
  }

  function onRoutinePause(paused) {
    state.stepPaused = Boolean(paused);
    if (dom.status) {
      dom.status.textContent = state.stepPaused ? 'Paused' : 'Guiding Movement';
    }
  }

  function onRoutineComplete() {
    state.activePoseKey = null;
    state.stepPaused = false;
    if (state.stepHalfwayTimer) {
      clearTimeout(state.stepHalfwayTimer);
      state.stepHalfwayTimer = null;
    }
    if (dom.fullPose) {
      dom.fullPose.style.opacity = '0';
      dom.fullPose.style.transform = 'scale(1)';
    }
    if (dom.formBanner) {
      dom.formBanner.classList.remove('visible');
    }
    setViewMode(VIEW_MODES.JACKET);
    applyExpression('smile');
    if (dom.status) dom.status.textContent = 'Wonderful Job!';
  }

  function setSpeaking(speaking) {
    state.isSpeaking = Boolean(speaking);
    if (!dom.stage) return;
    dom.stage.classList.toggle('speaking', state.isSpeaking);
    if (dom.status && !state.activePoseKey) {
      dom.status.textContent = state.isSpeaking ? 'Coach Speaking...' : 'Coach Ready';
    }
    if (!state.isSpeaking) {
      state.audioLevel = 0;
    }
  }

  function setListening(listening) {
    state.isListening = Boolean(listening);
    if (state.isListening) {
      applyExpression('listen');
      if (dom.status) dom.status.textContent = 'Listening...';
    } else if (!state.isSpeaking) {
      applyExpression('smile');
      if (dom.status) dom.status.textContent = 'Coach Ready';
    }
  }

  function setAudioLevel(level) {
    var num = Number(level) || 0;
    state.audioLevel = Math.max(0, Math.min(1, num));
    if (state.audioLevel > 0.04 && !state.isSpeaking) {
      setSpeaking(true);
    }
  }

  function startMouthRenderLoop() {
    if (state.rafId) return;
    function tick() {
      var target = state.isSpeaking ? Math.max(state.audioLevel, 0.12) : 0;
      var rate = target > state.smoothedLevel ? 0.38 : 0.22;
      state.smoothedLevel += (target - state.smoothedLevel) * rate;

      if (dom.mouthCanvas) {
        var rect = dom.stage.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          if (dom.mouthCanvas.width !== Math.round(rect.width) || dom.mouthCanvas.height !== Math.round(rect.height)) {
            dom.mouthCanvas.width = Math.round(rect.width);
            dom.mouthCanvas.height = Math.round(rect.height);
          }
          var ctx = dom.mouthCanvas.getContext('2d');
          ctx.clearRect(0, 0, dom.mouthCanvas.width, dom.mouthCanvas.height);

          if (state.smoothedLevel > 0.03) {
            var w = dom.mouthCanvas.width;
            var h = dom.mouthCanvas.height;
            var mx = w * 0.50;
            var my = h * 0.42;
            var rx = 11;
            var ry = 3.2;

            if (state.viewMode === VIEW_MODES.CLOSEUP) {
              mx = w * 0.50;
              my = h * 0.53;
              rx = 16;
              ry = 5.0;
            } else if (state.viewMode === VIEW_MODES.FULL) {
              mx = w * 0.50;
              my = h * 0.235;
              rx = 5.5;
              ry = 1.8;
            }

            var openAmt = Math.min(1, state.smoothedLevel * 1.45);
            var curRy = ry * (0.25 + openAmt * 1.35);
            var curRx = rx * (1.04 - openAmt * 0.14);

            ctx.save();
            ctx.beginPath();
            ctx.ellipse(mx, my, curRx, curRy, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(74, 22, 26, ' + (0.42 + openAmt * 0.36).toFixed(2) + ')';
            ctx.fill();

            if (openAmt > 0.32) {
              ctx.beginPath();
              ctx.ellipse(mx, my - curRy * 0.38, curRx * 0.72, curRy * 0.28, 0, 0, Math.PI);
              ctx.fillStyle = 'rgba(255, 250, 248, ' + (0.45 + openAmt * 0.3).toFixed(2) + ')';
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }
      state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);
  }

  function greetOnOpen() {
    if (state.greetedThisSession) return;
    state.greetedThisSession = true;
    var greeting = 'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.';
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      try {
        window.FamilyVoice.speak(greeting);
      } catch (e) {}
    }
  }

  function openDrawer(options) {
    if (!state.initialized) init();
    if (!dom.backdrop) return;
    state.drawerOpen = true;
    dom.backdrop.classList.add('open');
    if (options && options.viewMode) {
      setViewMode(options.viewMode);
    }
    if (!options || options.silent !== true) {
      greetOnOpen();
    }
    try {
      window.dispatchEvent(new CustomEvent('coach-drawer-opened'));
    } catch (e) {}
  }

  function closeDrawer() {
    if (!dom.backdrop) return;
    state.drawerOpen = false;
    dom.backdrop.classList.remove('open');
    try {
      window.dispatchEvent(new CustomEvent('coach-drawer-closed'));
    } catch (e) {}
  }

  function toggleDrawer() {
    if (state.drawerOpen) {
      closeDrawer();
    } else {
      openDrawer();
    }
  }

  function bindVoiceEvents() {
    if (!window.FamilyVoice) return;
    if (typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(function (lvl) {
        setAudioLevel(lvl);
      });
    }
    if (typeof window.FamilyVoice.addStateListener === 'function') {
      window.FamilyVoice.addStateListener(function (st) {
        setSpeaking(st === 'speaking');
      });
    }
  }

  function wireDomEvents() {
    if (dom.trigger) {
      dom.trigger.addEventListener('click', function () {
        openDrawer();
      });
    }
    if (dom.closeBtn) {
      dom.closeBtn.addEventListener('click', function () {
        closeDrawer();
      });
    }
    if (dom.backdrop) {
      dom.backdrop.addEventListener('click', function (e) {
        if (e.target === dom.backdrop) closeDrawer();
      });
    }
    if (dom.stage) {
      var btns = dom.stage.querySelectorAll('.coach-view-btn');
      btns.forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          setViewMode(btn.getAttribute('data-view'));
        });
      });
    }
    if (dom.tvBtn) {
      dom.tvBtn.addEventListener('click', function () {
        var next = state.viewMode === VIEW_MODES.FULL ? VIEW_MODES.JACKET : VIEW_MODES.FULL;
        setViewMode(next);
      });
    }

    document.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('button, a, [role="button"], .card') : null;
      if (!target) return;
      var txt = (target.textContent || '').trim();
      if (/^(Open\s*→|3D Wellness Coach|Wellness Coach|Coach Ready)/i.test(txt) ||
          (target.closest && target.closest('[data-open-coach]'))) {
        openDrawer();
      }
    }, true);
  }

  function init() {
    if (state.initialized) return dom.dynamicMount;
    state.initialized = true;
    preloadAssets();
    injectStyles();
    buildUI();
    wireDomEvents();
    bindVoiceEvents();
    startMouthRenderLoop();
    return dom.dynamicMount;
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
    setExpression: applyExpression,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    greetOnOpen: greetOnOpen,
    getMountNode: function () {
      if (!state.initialized) init();
      return dom.dynamicMount;
    }
  };
})();
