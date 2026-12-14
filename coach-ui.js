(function () {
  if (window.CoachUI && window.CoachUI.__version === 'photoreal-v66') return;

  var DEFAULT_GREETING = "Hi Leanne! It's good to see you. How are you feeling today?";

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

  var state = {
    isOpen: false,
    viewMode: 'jacket', // 'jacket' | 'closeup' | 'full'
    expression: 'smile', // 'smile' | 'listen' | 'calm'
    speaking: false,
    activePose: null,
    poseMirrored: false,
    tvMode: false,
    greeted: false,
    audioUnlocked: false,
    lastAudioTs: 0,
    silenceTimer: null,
    halfwayTimer: null
  };

  var els = {};

  function preloadAssets() {
    var urls = [
      ASSETS.jacket,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.full,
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

  function injectStyles() {
    if (document.getElementById('coach-ui-styles-v66')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-styles-v66';
    style.textContent = `
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.55);
        backdrop-filter: blur(4px);
        z-index: 9998;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      #coach-drawer-overlay.open {
        display: flex;
      }
      #coach-drawer-card {
        background: #ffffff;
        border-radius: 22px;
        width: 100%;
        max-width: 600px;
        max-height: 92vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.32);
        border: 1px solid rgba(243, 112, 33, 0.25);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #coach-drawer-overlay.tv-mode #coach-drawer-card {
        max-width: 96vw;
        max-height: 96vh;
      }
      .coach-header-bar {
        background: linear-gradient(135deg, #f37021 0%, #fb8c3c 100%);
        color: #ffffff;
        padding: 12px 16px;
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
        font-size: 11.5px;
        opacity: 0.92;
        margin-top: 2px;
      }
      .coach-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .coach-hdr-btn {
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.35);
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .coach-hdr-btn:hover, .coach-hdr-btn.active {
        background: #ffffff;
        color: #ea580c;
      }
      .coach-close-btn {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.25);
        color: #ffffff;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .coach-close-btn:hover {
        background: rgba(255, 255, 255, 0.42);
      }

      /* Pinned Stage */
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 245px;
        background: radial-gradient(circle at 50% 35%, #f4f6f9 0%, #dde3ea 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 1px solid #e2e8f0;
        transition: height 0.32s ease, box-shadow 0.2s ease;
      }
      #coach-stage-wrap.view-full {
        height: 350px;
      }
      #coach-drawer-overlay.tv-mode #coach-stage-wrap {
        height: 54vh;
      }
      #coach-stage-wrap.speaking {
        box-shadow: inset 0 0 0 3px #78be20;
      }

      /* Studio Layers */
      .coach-media-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        pointer-events: none;
        user-select: none;
        will-change: transform, opacity;
      }

      /* Jacket vs Close-Up framing on upper-body portrait */
      #coach-portrait-img,
      #coach-talk-video {
        transform-origin: 50% 24%;
        transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
      }
      #coach-stage-wrap.view-jacket #coach-portrait-img,
      #coach-stage-wrap.view-jacket #coach-talk-video {
        transform: scale(1) translateY(0%);
      }
      #coach-stage-wrap.view-closeup #coach-portrait-img,
      #coach-stage-wrap.view-closeup #coach-talk-video {
        transform: scale(1.68) translateY(6%);
      }
      #coach-stage-wrap.view-full #coach-portrait-img,
      #coach-stage-wrap.view-full #coach-talk-video {
        opacity: 0 !important;
      }

      /* Subtle lifelike breathing when idle/listening */
      @keyframes coachGentleBreathe {
        0%, 100% { filter: brightness(1); }
        50% { filter: brightness(1.015); }
      }
      #coach-portrait-img.breathing {
        animation: coachGentleBreathe 6s ease-in-out infinite;
      }

      #coach-talk-video {
        opacity: 0;
        z-index: 2;
      }
      #coach-talk-video.visible {
        opacity: 1;
      }

      /* Full body base & active pose */
      #coach-full-base,
      #coach-full-pose {
        opacity: 0;
        transition: opacity 0.85s ease-in-out, transform 0.85s ease-in-out;
      }
      #coach-stage-wrap.view-full #coach-full-base.active {
        opacity: 1;
        z-index: 1;
      }
      #coach-stage-wrap.view-full #coach-full-pose.active {
        opacity: 1;
        z-index: 2;
      }
      #coach-full-pose.mirrored {
        transform: scaleX(-1);
      }

      /* Stage Pills & View Switcher */
      .coach-status-pill {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 5;
        background: rgba(15, 23, 42, 0.72);
        color: #ffffff;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 6px;
        backdrop-filter: blur(4px);
      }
      .coach-status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #78be20;
      }
      .coach-eq-bars {
        display: none;
        align-items: flex-end;
        gap: 2px;
        height: 11px;
      }
      #coach-stage-wrap.speaking .coach-eq-bars {
        display: inline-flex;
      }
      .coach-eq-bars span {
        width: 2.5px;
        background: #a3e635;
        border-radius: 2px;
        animation: coachEqPulse 0.55s ease-in-out infinite alternate;
      }
      .coach-eq-bars span:nth-child(2) { animation-delay: 0.18s; }
      .coach-eq-bars span:nth-child(3) { animation-delay: 0.34s; }
      @keyframes coachEqPulse {
        0% { height: 3px; }
        100% { height: 11px; }
      }

      #coach-greet-pill {
        position: absolute;
        bottom: 12px;
        left: 12px;
        z-index: 6;
        background: linear-gradient(135deg, #f37021 0%, #fb8c3c 100%);
        color: #ffffff;
        border: none;
        border-radius: 999px;
        padding: 7px 14px;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(243, 112, 33, 0.38);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: transform 0.15s ease, opacity 0.2s ease;
      }
      #coach-greet-pill:hover {
        transform: translateY(-1px);
      }
      #coach-greet-pill.hidden {
        display: none;
      }

      .coach-view-switcher {
        position: absolute;
        bottom: 12px;
        right: 12px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.72);
        padding: 3px;
        border-radius: 999px;
        display: flex;
        gap: 2px;
        backdrop-filter: blur(4px);
      }
      .coach-view-btn {
        background: transparent;
        color: rgba(255, 255, 255, 0.85);
        border: none;
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .coach-view-btn.active {
        background: #f37021;
        color: #ffffff;
      }

      /* Scrollable Body Below Stage */
      #coach-body {
        padding: 14px 16px 18px;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .coach-card-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        padding: 12px;
      }
      .coach-section-label {
        font-size: 13px;
        font-weight: 700;
        color: #1e293b;
        margin-bottom: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .coach-ask-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-ask-input {
        flex: 1;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 9px 12px;
        font-size: 13.5px;
        outline: none;
      }
      #coach-ask-input:focus {
        border-color: #f37021;
      }
      .coach-icon-btn {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        cursor: pointer;
        font-size: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .coach-send-btn {
        background: #f37021;
        color: #ffffff;
        border: none;
        border-radius: 10px;
        padding: 9px 15px;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-send-btn:hover {
        background: #ea580c;
      }
      #coach-reply-box {
        margin-top: 10px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 13.5px;
        color: #334155;
        line-height: 1.45;
        display: none;
      }
      #coach-reply-box.visible {
        display: block;
      }
      #coach-voice-settings-wrap {
        display: none;
      }
      #coach-voice-settings-wrap.open {
        display: block;
      }
      .coach-routine-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      @media (max-width: 520px) {
        .coach-routine-grid {
          grid-template-columns: 1fr;
        }
      }
      .coach-routine-item {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 11px;
        padding: 9px 11px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .coach-routine-name {
        font-size: 13px;
        font-weight: 700;
        color: #0f172a;
      }
      .coach-routine-meta {
        font-size: 11px;
        color: #64748b;
      }
      .coach-start-btn {
        background: #78be20;
        color: #ffffff;
        border: none;
        border-radius: 8px;
        padding: 6px 11px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }
      #coach-active-step-card {
        display: none;
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 14px;
        padding: 12px;
      }
      #coach-active-step-card.visible {
        display: block;
      }
      .coach-step-controls {
        display: flex;
        gap: 8px;
        margin-top: 10px;
      }
      .coach-step-btn {
        flex: 1;
        padding: 7px 10px;
        border-radius: 9px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-step-btn.primary {
        background: #78be20;
        color: #ffffff;
        border-color: #78be20;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDOM() {
    if (document.getElementById('coach-drawer-overlay')) return;
    injectStyles();

    var overlay = document.createElement('div');
    overlay.id = 'coach-drawer-overlay';
    overlay.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">
        <div class="coach-header-bar">
          <div>
            <div class="coach-header-title">Wellness Coach</div>
            <div class="coach-header-sub">Guided Movement &amp; Gentle Check-Ins</div>
          </div>
          <div class="coach-header-actions">
            <button type="button" class="coach-hdr-btn" id="coach-tv-toggle">TV View</button>
            <button type="button" class="coach-hdr-btn" id="coach-voice-toggle">Voice &amp; Key</button>
            <button type="button" class="coach-close-btn" id="coach-close-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap" class="view-jacket">
          <img id="coach-portrait-img" class="coach-media-layer breathing" src="${ASSETS.jacket}" alt="Wellness Coach" />
          <video id="coach-talk-video" class="coach-media-layer" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>
          <img id="coach-full-base" class="coach-media-layer active" src="${ASSETS.full}" alt="Wellness Coach Full Body" />
          <img id="coach-full-pose" class="coach-media-layer" src="${ASSETS.poses.arms}" alt="Exercise Demonstration" />

          <div class="coach-status-pill" id="coach-status-pill">
            <span class="coach-status-dot"></span>
            <span id="coach-status-text">Coach Ready</span>
            <span class="coach-eq-bars" aria-hidden="true"><span></span><span></span><span></span></span>
          </div>

          <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>

          <div class="coach-view-switcher" role="group" aria-label="Camera View">
            <button type="button" class="coach-view-btn active" data-view="jacket">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>
        </div>

        <div id="coach-body">
          <div id="coach-voice-settings-wrap" class="coach-card-box">
            <div class="coach-section-label">
              <span>Voice &amp; AI Key Setup</span>
              <button type="button" id="coach-voice-close-inner" style="border:none;background:none;color:#64748b;font-weight:700;cursor:pointer;">Hide ▲</button>
            </div>
            <div id="family-voice-picker-mount"></div>
          </div>

          <div id="coach-active-step-card">
            <div class="coach-section-label">
              <span id="coach-step-title">Gentle Stretch</span>
              <span id="coach-step-timer" style="color:#ea580c;">0:30</span>
            </div>
            <div id="coach-step-desc" style="font-size:13px;color:#475569;line-height:1.4;"></div>
            <div class="coach-step-controls">
              <button type="button" class="coach-step-btn" id="coach-step-pause">Pause</button>
              <button type="button" class="coach-step-btn" id="coach-step-next">Next Step</button>
              <button type="button" class="coach-step-btn primary" id="coach-step-done">Done</button>
            </div>
          </div>

          <div class="coach-card-box">
            <div class="coach-section-label"><span>Ask Coach or Log by Voice</span></div>
            <div class="coach-ask-row">
              <input type="text" id="coach-ask-input" placeholder="Ask about a stretch, energy, or check-in..." />
              <button type="button" class="coach-icon-btn" id="coach-mic-btn" title="Voice Input">🎤</button>
              <button type="button" class="coach-send-btn" id="coach-send-btn">Send</button>
            </div>
            <div id="coach-reply-box"></div>
          </div>

          <div class="coach-card-box">
            <div class="coach-section-label"><span>Guided Movement Routines</span></div>
            <div id="coach-routines-mount" class="coach-routine-grid"></div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    els.overlay = overlay;
    els.card = document.getElementById('coach-drawer-card');
    els.stage = document.getElementById('coach-stage-wrap');
    els.portrait = document.getElementById('coach-portrait-img');
    els.talkVideo = document.getElementById('coach-talk-video');
    els.fullBase = document.getElementById('coach-full-base');
    els.fullPose = document.getElementById('coach-full-pose');
    els.statusText = document.getElementById('coach-status-text');
    els.greetPill = document.getElementById('coach-greet-pill');
    els.voiceWrap = document.getElementById('coach-voice-settings-wrap');
    els.tvToggle = document.getElementById('coach-tv-toggle');
    els.voiceToggle = document.getElementById('coach-voice-toggle');
    els.askInput = document.getElementById('coach-ask-input');

    // Stop clicks inside card from bubbling to backdrop or document listeners
    els.card.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    // Backdrop click closes drawer
    els.overlay.addEventListener('click', function (e) {
      if (e.target === els.overlay) {
        closeDrawer();
      }
    });

    document.getElementById('coach-close-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      closeDrawer();
    });

    els.tvToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    els.voiceToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !els.voiceWrap.classList.contains('open');
      els.voiceWrap.classList.toggle('open', open);
      els.voiceToggle.classList.toggle('active', open);
    });

    document.getElementById('coach-voice-close-inner').addEventListener('click', function (e) {
      e.stopPropagation();
      els.voiceWrap.classList.remove('open');
      els.voiceToggle.classList.remove('active');
    });

    // 3-view switcher buttons
    els.stage.querySelectorAll('.coach-view-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setViewMode(btn.getAttribute('data-view'));
      });
    });

    // Greet pill tap
    els.greetPill.addEventListener('click', function (e) {
      e.stopPropagation();
      state.audioUnlocked = true;
      els.greetPill.classList.add('hidden');
      greetOnOpen(true);
    });

    // Listening expression when typing in Ask Coach
    if (els.askInput) {
      els.askInput.addEventListener('focus', function () {
        if (!state.speaking && !state.activePose) setExpression('listen');
      });
      els.askInput.addEventListener('blur', function () {
        if (!state.speaking && !state.activePose) setExpression('smile');
      });
    }

    // Unlock audio on first page gesture
    document.addEventListener('pointerdown', function () {
      state.audioUnlocked = true;
    }, { once: true, capture: true });

    bindAudioLevelListener();
  }

  function setViewMode(mode) {
    if (!els.stage) buildDOM();
    if (mode !== 'jacket' && mode !== 'closeup' && mode !== 'full') mode = 'jacket';
    state.viewMode = mode;

    els.stage.classList.remove('view-jacket', 'view-closeup', 'view-full');
    els.stage.classList.add('view-' + mode);

    els.stage.querySelectorAll('.coach-view-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === mode);
    });

    syncTalkVideo();
  }

  function setExpression(expr) {
    if (!els.portrait) buildDOM();
    state.expression = expr || 'smile';
    var src = ASSETS.jacket;
    if (state.expression === 'listen') src = ASSETS.listen;
    else if (state.expression === 'calm') src = ASSETS.calm;

    if (els.portrait.getAttribute('src') !== src) {
      els.portrait.setAttribute('src', src);
    }
  }

  function syncTalkVideo() {
    if (!els.talkVideo) return;
    var shouldPlay = state.speaking && (state.viewMode === 'jacket' || state.viewMode === 'closeup');

    if (shouldPlay) {
      els.talkVideo.muted = true;
      els.talkVideo.playsInline = true;
      els.talkVideo.playbackRate = 1.0;
      els.talkVideo.classList.add('visible');
      if (els.talkVideo.paused) {
        var p = els.talkVideo.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } else {
      els.talkVideo.classList.remove('visible');
      if (!els.talkVideo.paused) {
        els.talkVideo.pause();
      }
    }
  }

  function setSpeaking(isSpeaking, label) {
    if (!els.stage) buildDOM();
    state.speaking = !!isSpeaking;
    els.stage.classList.toggle('speaking', state.speaking);

    if (state.speaking) {
      if (els.greetPill) els.greetPill.classList.add('hidden');
      if (els.statusText) els.statusText.textContent = label || 'Speaking...';
      if (state.expression === 'listen') setExpression('smile');
    } else {
      if (els.statusText) {
        els.statusText.textContent = state.activePose ? 'Hold & Breathe' : 'Coach Ready';
      }
    }

    syncTalkVideo();
  }

  function setAudioLevel(level) {
    var num = Number(level) || 0;
    if (num > 0.035) {
      state.lastAudioTs = Date.now();
      if (!state.speaking) {
        setSpeaking(true);
      }
      if (state.silenceTimer) clearTimeout(state.silenceTimer);
      state.silenceTimer = setTimeout(function () {
        if (Date.now() - state.lastAudioTs >= 320) {
          setSpeaking(false);
        }
      }, 360);
    }
  }

  function bindAudioLevelListener() {
    var attach = function () {
      if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function' && !window.FamilyVoice.__coachUiBound) {
        window.FamilyVoice.__coachUiBound = true;
        window.FamilyVoice.addLevelListener(function (lvl) {
          setAudioLevel(lvl);
        });
      }
    };
    attach();
    setTimeout(attach, 600);
    setTimeout(attach, 1800);
  }

  function classifyPose(text) {
    var t = String(text || '').toLowerCase();
    if (/\b(breath|breathe|inhale|exhale|calm|relax|center)\b/.test(t)) return 'breathe';
    if (/\b(squat|chair|knee|leg|balance|calf|march|hip)\b/.test(t)) return 'squat';
    if (/\b(side|bend|twist|neck|tilt|waist|spine|torso)\b/.test(t)) return 'sidebend';
    return 'arms';
  }

  function onRoutineStep(stepInfo) {
    if (!els.stage) buildDOM();
    var title = (stepInfo && (stepInfo.title || stepInfo.name)) || '';
    var desc = (stepInfo && (stepInfo.instruction || stepInfo.desc || stepInfo.text)) || '';
    var durationSec = (stepInfo && Number(stepInfo.duration || stepInfo.seconds)) || 30;
    var poseKey = classifyPose(title + ' ' + desc);

    state.activePose = poseKey;
    state.poseMirrored = false;

    if (state.halfwayTimer) clearTimeout(state.halfwayTimer);

    setViewMode('full');
    if (poseKey === 'breathe') setExpression('calm');
    else setExpression('smile');

    if (els.fullPose) {
      els.fullPose.setAttribute('src', ASSETS.poses[poseKey] || ASSETS.poses.arms);
      els.fullPose.classList.remove('mirrored');
      els.fullPose.classList.add('active');
    }
    if (els.fullBase) {
      els.fullBase.classList.remove('active');
    }
    if (els.statusText) {
      els.statusText.textContent = title ? ('Guiding: ' + title) : 'Hold & Breathe';
    }

    // Single gentle halfway side-switch on two-sided stretches
    if (poseKey === 'sidebend' && durationSec >= 12) {
      state.halfwayTimer = setTimeout(function () {
        if (state.activePose === 'sidebend' && els.fullPose) {
          state.poseMirrored = true;
          els.fullPose.classList.add('mirrored');
        }
      }, Math.round((durationSec * 1000) / 2));
    }
  }

  function onRoutinePause() {
    if (els.statusText) els.statusText.textContent = 'Paused';
  }

  function onRoutineComplete() {
    if (state.halfwayTimer) clearTimeout(state.halfwayTimer);
    state.activePose = null;
    state.poseMirrored = false;

    if (els.fullPose) {
      els.fullPose.classList.remove('active', 'mirrored');
    }
    if (els.fullBase) {
      els.fullBase.classList.add('active');
    }
    setExpression('smile');
    setViewMode('jacket');
    if (els.statusText) els.statusText.textContent = 'Great Job!';
  }

  function setTvMode(enabled) {
    if (!els.overlay) buildDOM();
    state.tvMode = !!enabled;
    els.overlay.classList.toggle('tv-mode', state.tvMode);
    if (els.tvToggle) els.tvToggle.classList.toggle('active', state.tvMode);
    if (state.tvMode) setViewMode('full');
  }

  function greetOnOpen(forceSpeak) {
    if (!els.stage) buildDOM();
    if (!forceSpeak && state.greeted) return;
    if (!forceSpeak && !state.audioUnlocked) {
      if (els.greetPill) els.greetPill.classList.remove('hidden');
      return;
    }

    state.greeted = true;
    if (els.greetPill) els.greetPill.classList.add('hidden');

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      setSpeaking(true, 'Greeting...');
      Promise.resolve(window.FamilyVoice.speak(DEFAULT_GREETING))
        .catch(function () {})
        .finally(function () {
          setSpeaking(false);
        });
    }
  }

  function openDrawer(opts) {
    if (!els.overlay) buildDOM();
    state.isOpen = true;
    els.overlay.classList.add('open');

    if (opts && opts.tvMode) {
      setTvMode(true);
    }

    if (!state.greeted && !state.audioUnlocked && els.greetPill) {
      els.greetPill.classList.remove('hidden');
    } else if (!state.greeted && state.audioUnlocked) {
      greetOnOpen(true);
    }
  }

  function closeDrawer() {
    if (!els.overlay) return;
    state.isOpen = false;
    els.overlay.classList.remove('open');
    setSpeaking(false);
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  function init() {
    preloadAssets();
    buildDOM();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.CoachUI = {
    __version: 'photoreal-v66',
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
    setListening: function (on) { setExpression(on ? 'listen' : 'smile'); },
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: greetOnOpen
  };
})();
