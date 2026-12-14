/* coach-ui.js — Clean Photorealistic 3-View Stage + Read-Only Audio Level Lip-Sync */
(function () {
  'use strict';

  var currentView = 'meet'; // 'meet' (Jacket) | 'closeup' (Close-Up) | 'full' (Full Body)
  var currentExpr = 'smile'; // 'smile' | 'listen' | 'calm'
  var isSpeaking = false;
  var isTvMode = false;
  var silenceTimer = null;
  var poseStepTimer = null;
  var poseMirrorTimer = null;
  var levelHooked = false;

  var ASSETS = {
    jacket: 'coach-avatar-hd.png',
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

  function injectStyles() {
    if (document.getElementById('coach-ui-clean-styles')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-clean-styles';
    style.textContent = `
      @keyframes coachGentleBreathe {
        0%, 100% { transform: translateY(0px) scale(1); }
        50% { transform: translateY(-2.5px) scale(1.008); }
      }
      @keyframes coachEqPulse {
        0%, 100% { height: 5px; }
        50% { height: 15px; }
      }

      #coach-drawer-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.45);
        backdrop-filter: blur(3px);
        z-index: 9990;
        display: none;
        align-items: flex-end;
        justify-content: center;
        padding: 12px;
      }
      #coach-drawer-backdrop.open {
        display: flex;
      }
      @media (min-width: 640px) {
        #coach-drawer-backdrop {
          align-items: center;
        }
      }

      #coach-drawer-card {
        width: 100%;
        max-width: 580px;
        max-height: 90vh;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1e293b;
      }

      #coach-drawer-header {
        background: linear-gradient(135deg, #f37021 0%, #ea580c 100%);
        color: #ffffff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      }
      #coach-drawer-title {
        font-size: 16px;
        font-weight: 800;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #coach-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .coach-hdr-btn {
        background: rgba(255, 255, 255, 0.2);
        border: 1px solid rgba(255, 255, 255, 0.35);
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        padding: 6px 10px;
        border-radius: 10px;
        cursor: pointer;
      }
      .coach-hdr-btn:hover {
        background: rgba(255, 255, 255, 0.3);
      }

      /* Pinned Studio Stage */
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 255px;
        background: linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%);
        border-bottom: 2px solid #e2e8f0;
        overflow: hidden;
        flex-shrink: 0;
        transition: height 0.35s ease, border-color 0.2s ease, box-shadow 0.2s ease;
      }
      #coach-stage-wrap.view-full {
        height: 365px;
      }
      #coach-stage-wrap.speaking {
        border-bottom-color: #78be20;
        box-shadow: inset 0 0 0 3px rgba(120, 190, 32, 0.45);
      }
      #coach-drawer-card.tv-mode #coach-stage-wrap {
        height: 56vh;
      }

      .coach-stage-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center top;
        transition: opacity 0.22s ease, transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        user-select: none;
      }

      #coach-portrait-img {
        opacity: 1;
        z-index: 2;
        animation: coachGentleBreathe 6s ease-in-out infinite;
      }
      #coach-stage-wrap.view-closeup #coach-portrait-img {
        transform: scale(1.48) translateY(3%);
        animation: none;
      }

      #coach-talk-video {
        opacity: 0;
        z-index: 3;
        background: transparent;
      }
      #coach-stage-wrap.speaking.view-meet #coach-talk-video,
      #coach-stage-wrap.speaking.view-closeup #coach-talk-video {
        opacity: 1;
      }
      #coach-stage-wrap.view-closeup #coach-talk-video {
        transform: scale(1.48) translateY(3%);
      }

      #coach-full-base-img {
        opacity: 0;
        z-index: 4;
        animation: coachGentleBreathe 6.5s ease-in-out infinite;
      }
      #coach-stage-wrap.view-full #coach-full-base-img {
        opacity: 1;
      }

      #coach-full-pose-img {
        opacity: 0;
        z-index: 5;
        transition: opacity 1.1s ease-in-out, transform 1.1s ease-in-out;
      }
      #coach-stage-wrap.view-full #coach-full-pose-img.active {
        opacity: 1;
      }
      #coach-full-pose-img.mirrored {
        transform: scaleX(-1);
      }

      /* Stage Pills & View Switcher */
      #coach-status-pill {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 10;
        background: rgba(15, 23, 42, 0.78);
        color: #ffffff;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 7px;
      }
      #coach-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #78be20;
      }
      #coach-eq-bars {
        display: none;
        align-items: center;
        gap: 2px;
        height: 15px;
      }
      #coach-stage-wrap.speaking #coach-eq-bars {
        display: inline-flex;
      }
      #coach-eq-bars span {
        width: 3px;
        height: 6px;
        background: #a3e635;
        border-radius: 2px;
        animation: coachEqPulse 0.45s ease-in-out infinite;
      }
      #coach-eq-bars span:nth-child(2) { animation-delay: 0.15s; }
      #coach-eq-bars span:nth-child(3) { animation-delay: 0.3s; }

      #coach-view-switcher {
        position: absolute;
        bottom: 10px;
        right: 12px;
        z-index: 10;
        display: flex;
        background: rgba(15, 23, 42, 0.8);
        padding: 3px;
        border-radius: 12px;
        gap: 3px;
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #e2e8f0;
        font-size: 11px;
        font-weight: 700;
        padding: 5px 9px;
        border-radius: 9px;
        cursor: pointer;
      }
      .coach-view-btn.active {
        background: #f37021;
        color: #ffffff;
      }

      /* Scrollable Body Underneath Stage */
      #coach-body {
        padding: 14px 16px 20px;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .coach-section-card {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 12px;
      }
      .coach-section-title {
        font-size: 13px;
        font-weight: 800;
        color: #334155;
        margin-bottom: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      #coach-chat-log {
        max-height: 150px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 8px;
      }
      .coach-msg {
        padding: 8px 12px;
        border-radius: 12px;
        font-size: 13.5px;
        line-height: 1.4;
        max-width: 88%;
      }
      .coach-msg.coach {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        color: #1e293b;
        align-self: flex-start;
      }
      .coach-msg.user {
        background: #f37021;
        color: #ffffff;
        align-self: flex-end;
      }

      #coach-chat-row {
        display: flex;
        gap: 6px;
      }
      #coach-chat-input {
        flex: 1;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 9px 11px;
        font-size: 14px;
        outline: none;
      }
      #coach-chat-input:focus {
        border-color: #f37021;
      }
      .coach-action-btn {
        background: #f37021;
        color: #ffffff;
        border: none;
        border-radius: 10px;
        padding: 9px 13px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-action-btn.secondary {
        background: #e2e8f0;
        color: #1e293b;
      }
      .coach-action-btn.green {
        background: #65a30d;
        color: #ffffff;
      }

      #coach-active-step-card {
        display: none;
        background: #fff7ed;
        border: 2px solid #fdba74;
        border-radius: 14px;
        padding: 12px;
      }
      #coach-active-step-card.visible {
        display: block;
      }
      #coach-step-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: 800;
        color: #9a3412;
        margin-bottom: 4px;
      }
      #coach-step-desc {
        font-size: 13.5px;
        color: #431407;
        margin-bottom: 10px;
      }
      #coach-step-controls {
        display: flex;
        gap: 8px;
      }

      .coach-routine-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 11px;
        padding: 10px 12px;
        margin-bottom: 7px;
      }
      .coach-routine-info strong {
        display: block;
        font-size: 14px;
        color: #0f172a;
      }
      .coach-routine-info span {
        font-size: 12px;
        color: #64748b;
      }

      #coach-voice-panel {
        display: none;
        margin-top: 8px;
      }
      #coach-voice-panel.open {
        display: block;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDrawerDOM() {
    if (document.getElementById('coach-drawer-backdrop')) return;
    injectStyles();

    var backdrop = document.createElement('div');
    backdrop.id = 'coach-drawer-backdrop';
    backdrop.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">
        <div id="coach-drawer-header">
          <div id="coach-drawer-title">🌿 Wellness Coach</div>
          <div id="coach-header-actions">
            <button type="button" id="coach-tv-btn" class="coach-hdr-btn">📺 TV View</button>
            <button type="button" id="coach-voice-toggle-btn" class="coach-hdr-btn">🎙️ Voice &amp; Key</button>
            <button type="button" id="coach-close-btn" class="coach-hdr-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap" class="view-meet">
          <div id="coach-status-pill">
            <span id="coach-status-dot"></span>
            <span id="coach-status-text">Ready</span>
            <span id="coach-eq-bars"><span></span><span></span><span></span></span>
          </div>

          <img id="coach-portrait-img" class="coach-stage-layer" src="${ASSETS.jacket}" alt="Wellness Coach" />
          <video id="coach-talk-video" class="coach-stage-layer" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>
          <img id="coach-full-base-img" class="coach-stage-layer" src="${ASSETS.full}" alt="Full Body Coach" />
          <img id="coach-full-pose-img" class="coach-stage-layer" src="${ASSETS.poses.arms}" alt="Exercise Demonstration" />

          <div id="coach-view-switcher">
            <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>
        </div>

        <div id="coach-body">
          <div id="coach-voice-panel" class="coach-section-card">
            <div class="coach-section-title">Voice &amp; AI Settings</div>
            <div id="family-voice-picker-mount"></div>
          </div>

          <div id="coach-active-step-card">
            <div id="coach-step-header">
              <span id="coach-step-name">Movement Step</span>
              <span id="coach-step-timer">00:30</span>
            </div>
            <div id="coach-step-desc">Follow along gently at your own pace.</div>
            <div id="coach-step-controls">
              <button type="button" id="coach-step-pause-btn" class="coach-action-btn secondary">Pause</button>
              <button type="button" id="coach-step-next-btn" class="coach-action-btn">Next</button>
              <button type="button" id="coach-step-done-btn" class="coach-action-btn green">Done</button>
            </div>
          </div>

          <div class="coach-section-card">
            <div class="coach-section-title">Ask Coach or Log by Voice</div>
            <div id="coach-chat-log"></div>
            <div id="coach-chat-row">
              <input id="coach-chat-input" type="text" placeholder="Ask about a stretch, check-in, or gentle tip..." />
              <button type="button" id="coach-mic-btn" class="coach-action-btn secondary" title="Speak">🎤</button>
              <button type="button" id="coach-send-btn" class="coach-action-btn">Send</button>
            </div>
          </div>

          <div class="coach-section-card">
            <div class="coach-section-title">Guided Movement Routines</div>
            <div id="coach-routines-list"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    // Preload images quietly
    [ASSETS.jacket, ASSETS.listen, ASSETS.calm, ASSETS.full,
     ASSETS.poses.arms, ASSETS.poses.sidebend, ASSETS.poses.squat, ASSETS.poses.breathe
    ].forEach(function (src) {
      var im = new Image();
      im.src = src;
    });

    var vid = document.getElementById('coach-talk-video');
    if (vid) {
      vid.muted = true;
      vid.playsInline = true;
      try { vid.load(); } catch (e) {}
    }

    // Wire UI buttons
    document.getElementById('coach-close-btn').addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeDrawer();
    });

    document.getElementById('coach-tv-btn').addEventListener('click', function () {
      setTvMode(!isTvMode);
    });

    document.getElementById('coach-voice-toggle-btn').addEventListener('click', function () {
      var panel = document.getElementById('coach-voice-panel');
      if (panel) panel.classList.toggle('open');
    });

    var viewBtns = backdrop.querySelectorAll('.coach-view-btn');
    viewBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setViewMode(btn.getAttribute('data-view'));
      });
    });

    var chatInput = document.getElementById('coach-chat-input');
    if (chatInput) {
      chatInput.addEventListener('focus', function () {
        setExpression('listen');
      });
      chatInput.addEventListener('blur', function () {
        if (!isSpeaking) setExpression('smile');
      });
    }

    attachReadOnlyAudioLevelListener();
  }

  function attachReadOnlyAudioLevelListener() {
    if (levelHooked) return;
    function tryBind() {
      if (levelHooked) return true;
      if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
        window.FamilyVoice.addLevelListener(function (lvl) {
          setAudioLevel(lvl);
        });
        levelHooked = true;
        return true;
      }
      return false;
    }
    if (!tryBind()) {
      var attempts = 0;
      var poll = setInterval(function () {
        attempts++;
        if (tryBind() || attempts > 40) clearInterval(poll);
      }, 250);
    }
  }

  function syncTalkVideo(active) {
    var vid = document.getElementById('coach-talk-video');
    if (!vid) return;
    if (active && (currentView === 'meet' || currentView === 'closeup')) {
      vid.muted = true;
      vid.playsInline = true;
      if (vid.paused) {
        var p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } else {
      if (!vid.paused) {
        try { vid.pause(); } catch (e) {}
      }
      try { vid.currentTime = 0; } catch (e) {}
    }
  }

  function setSpeaking(speaking) {
    buildDrawerDOM();
    isSpeaking = !!speaking;
    var stage = document.getElementById('coach-stage-wrap');
    var statusText = document.getElementById('coach-status-text');
    if (stage) {
      if (isSpeaking) stage.classList.add('speaking');
      else stage.classList.remove('speaking');
    }
    if (statusText) {
      statusText.textContent = isSpeaking ? 'Speaking...' : 'Ready';
    }
    syncTalkVideo(isSpeaking);
  }

  function setAudioLevel(level) {
    var num = Number(level) || 0;
    if (num > 0.035) {
      if (!isSpeaking) setSpeaking(true);
      if (silenceTimer) clearTimeout(silenceTimer);
      silenceTimer = setTimeout(function () {
        setSpeaking(false);
      }, 280);
    }
  }

  function setViewMode(mode) {
    buildDrawerDOM();
    if (mode !== 'meet' && mode !== 'closeup' && mode !== 'full') mode = 'meet';
    currentView = mode;

    var stage = document.getElementById('coach-stage-wrap');
    if (stage) {
      stage.classList.remove('view-meet', 'view-closeup', 'view-full');
      stage.classList.add('view-' + mode);
    }

    var btns = document.querySelectorAll('.coach-view-btn');
    btns.forEach(function (b) {
      if (b.getAttribute('data-view') === mode) b.classList.add('active');
      else b.classList.remove('active');
    });

    syncTalkVideo(isSpeaking);
  }

  function setExpression(expr) {
    buildDrawerDOM();
    currentExpr = expr || 'smile';
    var img = document.getElementById('coach-portrait-img');
    if (!img) return;
    if (currentExpr === 'listen') img.src = ASSETS.listen;
    else if (currentExpr === 'calm') img.src = ASSETS.calm;
    else img.src = ASSETS.jacket;
  }

  function setTvMode(enabled) {
    buildDrawerDOM();
    isTvMode = !!enabled;
    var card = document.getElementById('coach-drawer-card');
    var btn = document.getElementById('coach-tv-btn');
    if (card) {
      if (isTvMode) card.classList.add('tv-mode');
      else card.classList.remove('tv-mode');
    }
    if (btn) {
      btn.textContent = isTvMode ? '📱 Standard View' : '📺 TV View';
    }
    if (isTvMode) setViewMode('full');
  }

  function pickPoseForStep(stepTitle, stepDesc) {
    var txt = ((stepTitle || '') + ' ' + (stepDesc || '')).toLowerCase();
    if (/breath|inhale|exhale|calm|chest|heart|relax/.test(txt)) return { key: 'breathe', twoSided: false };
    if (/squat|chair|knee|calf|leg|balance|march|stand/.test(txt)) return { key: 'squat', twoSided: false };
    if (/side|bend|twist|neck|tilt|waist|spine/.test(txt)) return { key: 'sidebend', twoSided: true };
    return { key: 'arms', twoSided: false };
  }

  function onRoutineStep(step, durationSec) {
    buildDrawerDOM();
    setViewMode('full');

    var title = (step && (step.name || step.title)) || 'Guided Stretch';
    var desc = (step && (step.cue || step.desc || step.instruction)) || '';
    var poseInfo = pickPoseForStep(title, desc);

    if (poseInfo.key === 'breathe') setExpression('calm');
    else setExpression('smile');

    var poseImg = document.getElementById('coach-full-pose-img');
    if (!poseImg) return;

    if (poseStepTimer) clearTimeout(poseStepTimer);
    if (poseMirrorTimer) clearTimeout(poseMirrorTimer);

    poseImg.classList.remove('active', 'mirrored');
    poseImg.src = ASSETS.poses[poseInfo.key] || ASSETS.poses.arms;

    // Ease once into the demonstration pose and hold calmly
    poseStepTimer = setTimeout(function () {
      poseImg.classList.add('active');
    }, 350);

    // Single gentle halfway side-switch for two-sided stretches
    var dur = Number(durationSec) || (step && Number(step.duration)) || 30;
    if (poseInfo.twoSided && dur >= 12) {
      poseMirrorTimer = setTimeout(function () {
        poseImg.classList.add('mirrored');
      }, Math.round((dur * 1000) * 0.5));
    }
  }

  function onRoutinePause() {
    if (poseStepTimer) clearTimeout(poseStepTimer);
    if (poseMirrorTimer) clearTimeout(poseMirrorTimer);
  }

  function onRoutineComplete() {
    if (poseStepTimer) clearTimeout(poseStepTimer);
    if (poseMirrorTimer) clearTimeout(poseMirrorTimer);
    var poseImg = document.getElementById('coach-full-pose-img');
    if (poseImg) poseImg.classList.remove('active', 'mirrored');
    setExpression('smile');
    setViewMode('meet');
  }

  function openDrawer() {
    buildDrawerDOM();
    attachReadOnlyAudioLevelListener();
    var backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.add('open');
  }

  function closeDrawer() {
    var backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
    setSpeaking(false);
  }

  function toggleDrawer() {
    var backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop && backdrop.classList.contains('open')) closeDrawer();
    else openDrawer();
  }

  function greetOnOpen() {
    openDrawer();
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      window.FamilyVoice.speak('Hi Leanne! Ready for a gentle stretch or check-in whenever you are.');
    }
  }

  window.CoachUI = {
    init: buildDrawerDOM,
    mount: buildDrawerDOM,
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
    setListening: function (on) { setExpression(on ? 'listen' : 'smile'); },
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: greetOnOpen
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildDrawerDOM);
  } else {
    buildDrawerDOM();
  }
})();
