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
    activePoseKey: null,
    stepPaused: false,
    stepHalfwayTimer: null,
    mirrored: false,
    greetedThisSession: false,
    voicePanelOpen: false,
    tvMode: false,
    coachRef: null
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
      '  50% { transform: scale(1.015) translateY(-2px); }',
      '}',
      '@keyframes coachSpeakingPulse {',
      '  0%, 100% { transform: scale(1.005) translateY(0px); }',
      '  50% { transform: scale(1.022) translateY(-2px); }',
      '}',
      '@keyframes coachEqPulse {',
      '  0%, 100% { transform: scaleY(0.28); }',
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
      '  max-width: 580px;',
      '  max-height: 92vh;',
      '  background: #fffaf5;',
      '  border-radius: 22px 22px 0 0;',
      '  box-shadow: 0 -10px 36px rgba(15, 23, 42, 0.24);',
      '  display: flex;',
      '  flex-direction: column;',
      '  overflow: hidden;',
      '  transition: max-width 0.3s ease, max-height 0.3s ease;',
      '}',
      '#coach-drawer-backdrop.tv-mode #coach-drawer-panel {',
      '  max-width: 96vw;',
      '  max-height: 96vh;',
      '}',
      '@media (min-width: 640px) {',
      '  #coach-drawer-backdrop { align-items: center; padding: 16px; }',
      '  #coach-drawer-panel { border-radius: 22px; max-height: 92vh; }',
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
      '  gap: 12px;',
      '}',
      '#coach-stage-wrap {',
      '  position: relative;',
      '  width: 100%;',
      '  height: 270px;',
      '  border-radius: 18px;',
      '  overflow: hidden;',
      '  background: linear-gradient(180deg, #f1f5f9 0%, #e2e8f0 100%);',
      '  border: 2px solid #e2e8f0;',
      '  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);',
      '  transition: height 0.45s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.15s ease, box-shadow 0.15s ease;',
      '  flex-shrink: 0;',
      '}',
      '#coach-stage-wrap.mode-full { height: 390px; }',
      '#coach-drawer-backdrop.tv-mode #coach-stage-wrap.mode-full { height: 56vh; }',
      '#coach-stage-wrap.mode-closeup { height: 250px; }',
      '#coach-stage-wrap.speaking {',
      '  border-color: #16a34a;',
      '  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.28), 0 8px 24px rgba(22, 163, 74, 0.16);',
      '}',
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
      '#coach-stage-wrap.speaking .coach-stage-layer {',
      '  animation: coachSpeakingPulse 2.4s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.mode-closeup .coach-portrait-layer {',
      '  transform: scale(1.34) translateY(8%);',
      '  object-position: center 14%;',
      '}',
      '#coach-stage-wrap.mode-full .coach-full-layer {',
      '  object-fit: contain;',
      '  object-position: center bottom;',
      '  background: #eef2f6;',
      '}',
      '#coach-stage-pill {',
      '  position: absolute;',
      '  top: 10px;',
      '  left: 10px;',
      '  z-index: 10;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 7px;',
      '  background: rgba(15, 23, 42, 0.8);',
      '  color: #ffffff;',
      '  padding: 5px 12px;',
      '  border-radius: 999px;',
      '  font-size: 12px;',
      '  font-weight: 700;',
      '  backdrop-filter: blur(4px);',
      '}',
      '.coach-eq-bars { display: inline-flex; align-items: center; gap: 2px; height: 12px; }',
      '.coach-eq-bars span { width: 3px; height: 11px; background: #4ade80; border-radius: 2px; transform: scaleY(0.28); transition: transform 0.06s linear; }',
      '#coach-stage-wrap.speaking .coach-eq-bars span { animation: coachEqPulse 0.42s ease-in-out infinite; }',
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
      '  background: rgba(22, 101, 52, 0.9);',
      '  color: #ffffff;',
      '  font-size: 11px;',
      '  font-weight: 700;',
      '  padding: 5px 10px;',
      '  border-radius: 10px;',
      '  display: none;',
      '}',
      '#coach-form-banner.visible { display: block; }',
      '.coach-card {',
      '  background: #ffffff;',
      '  border: 1px solid #e2e8f0;',
      '  border-radius: 16px;',
      '  padding: 13px;',
      '  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);',
      '}',
      '.coach-card-title {',
      '  font-size: 13px;',
      '  font-weight: 800;',
      '  color: #1e293b;',
      '  margin-bottom: 8px;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '}',
      '.coach-routine-row {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 10px;',
      '  padding: 9px 10px;',
      '  border-radius: 12px;',
      '  background: #f8fafc;',
      '  border: 1px solid #e2e8f0;',
      '  margin-bottom: 7px;',
      '}',
      '.coach-routine-row:last-child { margin-bottom: 0; }',
      '.coach-btn {',
      '  border: none;',
      '  border-radius: 10px;',
      '  padding: 8px 13px;',
      '  font-size: 12px;',
      '  font-weight: 800;',
      '  cursor: pointer;',
      '  transition: opacity 0.15s ease, transform 0.12s ease;',
      '}',
      '.coach-btn:active { transform: scale(0.98); }',
      '.coach-btn-orange { background: #f37021; color: #ffffff; }',
      '.coach-btn-green { background: #16a34a; color: #ffffff; }',
      '.coach-btn-slate { background: #e2e8f0; color: #1e293b; }',
      '#coach-reply-box {',
      '  background: #f0fdf4;',
      '  border: 1px solid #bbf7d0;',
      '  color: #14532d;',
      '  border-radius: 12px;',
      '  padding: 10px 12px;',
      '  font-size: 13px;',
      '  line-height: 1.45;',
      '  margin-bottom: 8px;',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
      '      <div id="coach-stage-pill">',
      '        <span class="coach-eq-bars" id="coach-eq-bars"><span></span><span></span><span></span></span>',
      '        <span id="coach-stage-status">Coach Ready</span>',
      '      </div>',
      '      <div id="coach-form-banner"></div>',
      '      <div id="coach-view-switcher">',
      '        <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '        <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '        <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '      </div>',
      '    </div>',
      '    <div id="coach-voice-settings-wrap" style="display:none;">',
      '      <div id="family-voice-picker-mount"></div>',
      '    </div>',
      '    <div id="coach-active-session-card" class="coach-card" style="display:none;background:#fff7ed;border-color:#fdba74;"></div>',
      '    <div id="coach-chat-card" class="coach-card">',
      '      <div class="coach-card-title">',
      '        <span>💬 Ask Coach or Log by Voice</span>',
      '        <button type="button" id="coach-wake-btn" class="coach-btn coach-btn-slate" style="padding:4px 9px;font-size:11px;">Wake Word: Off</button>',
      '      </div>',
      '      <div id="coach-reply-box">Hi Leanne! Ready for a gentle stretch or check-in whenever you are.</div>',
      '      <div style="display:flex;gap:6px;">',
      '        <input type="text" id="coach-ask-input" placeholder="Ask a stretch question or say how you feel..." style="flex:1;padding:9px 11px;border-radius:10px;border:1px solid #cbd5e1;font-size:13px;" />',
      '        <button type="button" id="coach-mic-btn" class="coach-btn coach-btn-slate" title="Speak">🎤</button>',
      '        <button type="button" id="coach-ask-send-btn" class="coach-btn coach-btn-orange">Send</button>',
      '      </div>',
      '    </div>',
      '    <div id="coach-routines-card" class="coach-card">',
      '      <div class="coach-card-title">',
      '        <span>🧘 Guided Movement Routines</span>',
      '        <span style="font-size:11px;color:#64748b;font-weight:600;">Follow Along</span>',
      '      </div>',
      '      <div id="coach-routines-list"></div>',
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
    dom.eqBars = document.getElementById('coach-eq-bars');
    dom.status = document.getElementById('coach-stage-status');
    dom.formBanner = document.getElementById('coach-form-banner');
    dom.voiceWrap = document.getElementById('coach-voice-settings-wrap');
    dom.voiceMount = document.getElementById('family-voice-picker-mount');
    dom.sessionCard = document.getElementById('coach-active-session-card');
    dom.replyBox = document.getElementById('coach-reply-box');
    dom.askInput = document.getElementById('coach-ask-input');
    dom.micBtn = document.getElementById('coach-mic-btn');
    dom.sendBtn = document.getElementById('coach-ask-send-btn');
    dom.wakeBtn = document.getElementById('coach-wake-btn');
    dom.routinesList = document.getElementById('coach-routines-list');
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

  function renderRoutinesList() {
    if (!dom.routinesList) return;
    var coach = state.coachRef || window.WellnessCoach;
    var routines = (coach && typeof coach.getAllRoutines === 'function') ? coach.getAllRoutines() : [];
    if (!routines.length) {
      dom.routinesList.innerHTML = '<div style="font-size:12px;color:#64748b;">Loading routines...</div>';
      return;
    }

    dom.routinesList.innerHTML = routines.map(function (r) {
      var mins = Math.max(1, Math.round((r.steps || []).reduce(function (s, st) { return s + (st.duration || 40); }, 0) / 60));
      return [
        '<div class="coach-routine-row">',
        '  <div>',
        '    <div style="font-weight:800;font-size:13px;color:#0f172a;">' + escapeHtml(r.title) + '</div>',
        '    <div style="font-size:11px;color:#64748b;">' + escapeHtml(r.category || 'Gentle') + ' • ' + (r.steps ? r.steps.length : 0) + ' steps (~' + mins + ' min)</div>',
        '  </div>',
        '  <button type="button" class="coach-btn coach-btn-green" data-start-routine="' + escapeHtml(r.id) + '">Start</button>',
        '</div>'
      ].join('');
    }).join('');
  }

  function mountVoiceControls() {
    if (!dom.voiceMount) return;
    if (window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
      try {
        window.FamilyVoice.renderPicker(dom.voiceMount);
      } catch (e) {}
    } else if (window.FamilyVoice && typeof window.FamilyVoice.mount === 'function') {
      try {
        window.FamilyVoice.mount(dom.voiceMount);
      } catch (e) {}
    }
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
    if (/squat|chair|knee|calf|leg|march|heel|stand|balance|hip/.test(t)) return 'squat';
    if (/side|bend|twist|turn|neck|tilt|lean|waist|spine/.test(t)) return 'sidebend';
    if (/breath|inhale|exhale|calm|relax|rest|heart|belly|pause|cool|4-7-8/.test(t)) return 'breathe';
    return 'arms';
  }

  function onRoutineStep(stepOrTitle, stepText, durationSec) {
    var combined = (typeof stepOrTitle === 'object' && stepOrTitle !== null)
      ? ((stepOrTitle.name || stepOrTitle.title || '') + ' ' + (stepOrTitle.cue || stepOrTitle.anim || ''))
      : ((stepOrTitle || '') + ' ' + (stepText || ''));
    var dur = (typeof stepOrTitle === 'object' && stepOrTitle !== null)
      ? (Number(stepOrTitle.duration) || 35)
      : (Number(durationSec) || 35);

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

  function updateSession(sessionData) {
    if (!dom.sessionCard) return;
    if (!sessionData || !sessionData.routine || !sessionData.step) {
      if (state.activePoseKey) {
        onRoutineComplete();
      }
      dom.sessionCard.style.display = 'none';
      return;
    }

    var step = sessionData.step;
    var stepNum = (sessionData.stepIndex || 0) + 1;
    var total = sessionData.totalSteps || 1;
    var secs = Math.max(0, Number(sessionData.secondsLeft) || 0);
    var stepKey = sessionData.routine.id + ':' + sessionData.stepIndex;

    if (dom.sessionCard.getAttribute('data-step-key') !== stepKey) {
      dom.sessionCard.setAttribute('data-step-key', stepKey);
      onRoutineStep(step);
    }

    if (sessionData.isRunning) {
      onRoutinePause(false);
    } else {
      onRoutinePause(true);
    }

    dom.sessionCard.style.display = 'block';
    dom.sessionCard.innerHTML = [
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">',
      '  <span style="font-size:11px;font-weight:800;color:#c2410c;text-transform:uppercase;">Step ' + stepNum + ' of ' + total + ' • ' + escapeHtml(sessionData.routine.title) + '</span>',
      '  <span style="font-size:18px;font-weight:900;color:#ea580c;">' + secs + 's</span>',
      '</div>',
      '<div style="font-size:15px;font-weight:800;color:#0f172a;margin-bottom:4px;">' + escapeHtml(step.name) + '</div>',
      '<div style="font-size:13px;color:#334155;margin-bottom:10px;line-height:1.4;">' + escapeHtml(step.cue) + '</div>',
      '<div style="display:flex;gap:8px;">',
      '  <button type="button" class="coach-btn coach-btn-orange" id="coach-session-toggle-btn" style="flex:1;">' + (sessionData.isRunning ? 'Pause' : 'Resume') + '</button>',
      '  <button type="button" class="coach-btn coach-btn-slate" id="coach-session-next-btn">Next</button>',
      '  <button type="button" class="coach-btn coach-btn-green" id="coach-session-done-btn">Done</button>',
      '</div>'
    ].join('');

    if (dom.wakeBtn) {
      dom.wakeBtn.textContent = sessionData.wakeWordEnabled ? 'Wake Word: On' : 'Wake Word: Off';
      dom.wakeBtn.style.background = sessionData.wakeWordEnabled ? '#dcfce7' : '#e2e8f0';
      dom.wakeBtn.style.color = sessionData.wakeWordEnabled ? '#166534' : '#1e293b';
    }
    if (dom.micBtn) {
      dom.micBtn.style.background = sessionData.isListening ? '#fecaca' : '#e2e8f0';
    }
    setListening(sessionData.isListening);
  }

  function showCoachReply(text) {
    if (!dom.replyBox) return;
    dom.replyBox.textContent = String(text || '');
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
      if (state.activePoseKey === 'breathe') {
        applyExpression('calm');
      } else {
        applyExpression('smile');
      }
      if (dom.status && !state.activePoseKey) dom.status.textContent = 'Coach Ready';
    }
  }

  function setAudioLevel(level) {
    var num = Math.max(0, Math.min(1, Number(level) || 0));
    state.audioLevel = num;
    if (dom.eqBars) {
      var spans = dom.eqBars.querySelectorAll('span');
      if (spans.length === 3) {
        var s1 = Math.max(0.28, Math.min(1, num * 1.4));
        var s2 = Math.max(0.28, Math.min(1, num * 1.8));
        var s3 = Math.max(0.28, Math.min(1, num * 1.2));
        spans[0].style.transform = 'scaleY(' + s1.toFixed(2) + ')';
        spans[1].style.transform = 'scaleY(' + s2.toFixed(2) + ')';
        spans[2].style.transform = 'scaleY(' + s3.toFixed(2) + ')';
      }
    }
    if (num > 0.04 && !state.isSpeaking) {
      setSpeaking(true);
    }
  }

  function openDrawer(options) {
    if (!state.initialized) init();
    if (!dom.backdrop) return;
    state.drawerOpen = true;
    dom.backdrop.classList.add('open');
    renderRoutinesList();
    mountVoiceControls();
    if (options && options.viewMode) {
      setViewMode(options.viewMode);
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
        state.tvMode = !state.tvMode;
        dom.backdrop.classList.toggle('tv-mode', state.tvMode);
        dom.tvBtn.textContent = state.tvMode ? 'Exit TV' : 'TV View';
        if (state.tvMode) {
          setViewMode(VIEW_MODES.FULL);
        }
      });
    }
    if (dom.voiceToggleBtn && dom.voiceWrap) {
      dom.voiceToggleBtn.addEventListener('click', function () {
        state.voicePanelOpen = !state.voicePanelOpen;
        dom.voiceWrap.style.display = state.voicePanelOpen ? 'block' : 'none';
        if (state.voicePanelOpen) {
          mountVoiceControls();
        }
      });
    }
    if (dom.askInput) {
      dom.askInput.addEventListener('focus', function () {
        applyExpression('listen');
      });
      dom.askInput.addEventListener('blur', function () {
        if (!state.isListening) applyExpression('smile');
      });
      dom.askInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (dom.sendBtn) dom.sendBtn.click();
        }
      });
    }
    if (dom.sendBtn && dom.askInput) {
      dom.sendBtn.addEventListener('click', function () {
        var q = dom.askInput.value.trim();
        if (!q) return;
        dom.askInput.value = '';
        showCoachReply('Thinking...');
        var coach = state.coachRef || window.WellnessCoach;
        if (coach && typeof coach.handleVoiceTranscript === 'function') {
          coach.handleVoiceTranscript(q);
        }
      });
    }
    if (dom.micBtn) {
      dom.micBtn.addEventListener('click', function () {
        var coach = state.coachRef || window.WellnessCoach;
        if (coach && typeof coach.startListening === 'function') {
          coach.startListening();
        }
      });
    }
    if (dom.wakeBtn) {
      dom.wakeBtn.addEventListener('click', function () {
        var coach = state.coachRef || window.WellnessCoach;
        if (coach && typeof coach.toggleWakeWord === 'function') {
          coach.toggleWakeWord();
        }
      });
    }

    dom.panel.addEventListener('click', function (e) {
      var target = e.target;
      if (!target) return;

      var startId = target.getAttribute('data-start-routine');
      if (startId) {
        var coach = state.coachRef || window.WellnessCoach;
        if (coach && typeof coach.startRoutine === 'function') {
          coach.startRoutine(startId);
        }
        return;
      }

      if (target.id === 'coach-session-toggle-btn') {
        var c1 = state.coachRef || window.WellnessCoach;
        if (c1 && typeof c1.getState === 'function') {
          if (c1.getState().isRunning) {
            c1.pauseRoutine();
          } else {
            c1.resumeRoutine();
          }
        }
        return;
      }

      if (target.id === 'coach-session-next-btn') {
        var c2 = state.coachRef || window.WellnessCoach;
        if (c2 && typeof c2.nextStep === 'function') c2.nextStep();
        return;
      }

      if (target.id === 'coach-session-done-btn') {
        var c3 = state.coachRef || window.WellnessCoach;
        if (c3 && typeof c3.stopRoutine === 'function') c3.stopRoutine(true);
      }
    });

    document.addEventListener('click', function (e) {
      var target = e.target && e.target.closest ? e.target.closest('button, a, [role="button"], .card') : null;
      if (!target || dom.panel.contains(target)) return;
      var txt = (target.textContent || '').trim();
      if (/^(Open\s*→|3D Wellness Coach|Wellness Coach|Coach Ready)/i.test(txt) ||
          (target.closest && target.closest('[data-open-coach]'))) {
        openDrawer();
      }
    }, true);
  }

  function init(coachInstance) {
    if (coachInstance) state.coachRef = coachInstance;
    if (state.initialized) {
      renderRoutinesList();
      return dom.dynamicMount;
    }
    state.initialized = true;
    preloadAssets();
    injectStyles();
    buildUI();
    renderRoutinesList();
    wireDomEvents();
    bindVoiceEvents();
    return dom.dynamicMount;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { init(); });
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
    updateSession: updateSession,
    showCoachReply: showCoachReply,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    getMountNode: function () {
      if (!state.initialized) init();
      return dom.dynamicMount;
    }
  };
})();
