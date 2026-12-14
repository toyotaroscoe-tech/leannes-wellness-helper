/* coach-ui.js — Photorealistic 3-View Stage, Tap-to-Greet Unlock, Unhurried Poses & Audio-Synced Lip Movement */
(function () {
  'use strict';

  const ASSETS = {
    portrait: 'coach-avatar-hd.png',
    portraitFallback: 'coach-avatar.png',
    full: 'coach-full.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png',
    talkVideo: 'coach-talk.mp4',
    poses: {
      arms: 'coach-pose-arms.png',
      sidebend: 'coach-pose-sidebend.png',
      squat: 'coach-pose-squat.png',
      breathe: 'coach-pose-breathe.png'
    }
  };

  const GREETING_TEXT = 'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.';

  let overlayEl = null;
  let cardEl = null;
  let stageWrap = null;
  let statusPillEl = null;
  let statusTextEl = null;
  let eqBarsEl = null;
  let greetBtnEl = null;
  let poseBadgeEl = null;

  let portraitLayer = null;
  let portraitImg = null;
  let talkVideo = null;

  let fullLayer = null;
  let fullBaseImg = null;
  let fullPoseImg = null;

  let viewBtns = {};
  let currentView = 'meet'; // 'meet' (Jacket) | 'closeup' (Close-Up) | 'full' (Full Body)
  let currentExpression = 'smile'; // 'smile' | 'listen' | 'calm'
  let isSpeaking = false;
  let isTvMode = false;
  let activePoseKey = null;
  let halfWayTimer = null;
  let silenceTimer = null;
  let greetDismissed = false;
  let voiceHooked = false;

  const VIEW_TRANSFORMS = {
    meet: 'scale(1.0) translateY(0%)',
    closeup: 'scale(1.42) translateY(11%)',
    full: 'scale(1.0) translateY(0%)'
  };

  function preloadAssets() {
    const urls = [
      ASSETS.portrait,
      ASSETS.full,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    urls.forEach(src => {
      const img = new Image();
      img.src = src;
    });
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-photo-styles')) return;
    const style = document.createElement('style');
    style.id = 'coach-ui-photo-styles';
    style.textContent = `
      @keyframes coachGentleBreath {
        0%, 100% { transform: var(--coach-base-tf, scale(1)) translateY(0px); }
        50% { transform: var(--coach-base-tf, scale(1)) translateY(-3px) scale(1.008); }
      }
      @keyframes coachEqPulse {
        0%, 100% { height: 4px; }
        50% { height: 14px; }
      }
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.58);
        backdrop-filter: blur(4px);
        z-index: 9990;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      #coach-drawer-overlay.open {
        display: flex;
      }
      #coach-drawer-card {
        width: 100%;
        max-width: 580px;
        max-height: 92vh;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1e293b;
      }
      #coach-drawer-card.tv-mode {
        max-width: 960px;
        max-height: 95vh;
      }
      .coach-header-bar {
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      }
      .coach-header-title h3 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 800;
        letter-spacing: -0.01em;
      }
      .coach-header-title p {
        margin: 2px 0 0;
        font-size: 0.78rem;
        opacity: 0.92;
      }
      .coach-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .coach-hdr-btn {
        background: rgba(255, 255, 255, 0.2);
        border: 1px solid rgba(255, 255, 255, 0.35);
        color: #ffffff;
        border-radius: 999px;
        padding: 6px 12px;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .coach-hdr-btn:hover, .coach-hdr-btn.active {
        background: #ffffff;
        color: #ea580c;
      }
      .coach-close-btn {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
        font-size: 1rem;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 265px;
        background: radial-gradient(circle at 50% 35%, #f8fafc 0%, #e2e8f0 68%, #cbd5e1 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 3px solid transparent;
        transition: height 0.35s ease, border-color 0.25s ease;
      }
      #coach-stage-wrap.view-full {
        height: 350px;
      }
      #coach-drawer-card.tv-mode #coach-stage-wrap {
        height: 440px;
      }
      #coach-stage-wrap.speaking {
        border-bottom-color: #78be20;
      }
      .coach-media-layer {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: opacity 0.45s ease;
      }
      .coach-stage-img, .coach-stage-video {
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center top;
        transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
        user-select: none;
        pointer-events: none;
      }
      .coach-breathing {
        animation: coachGentleBreath 6s ease-in-out infinite;
      }
      #coach-talk-video {
        position: absolute;
        inset: 0;
        opacity: 0;
        z-index: 2;
      }
      #coach-talk-video.active {
        opacity: 1;
      }
      #coach-photo-full-pose {
        position: absolute;
        inset: 0;
        opacity: 0;
        transition: opacity 1.8s cubic-bezier(0.4, 0, 0.2, 1), transform 1.2s ease;
        z-index: 2;
      }
      #coach-status-pill {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.72);
        color: #f8fafc;
        backdrop-filter: blur(6px);
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 0.74rem;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }
      .coach-eq-bars {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 14px;
      }
      .coach-eq-bars span {
        width: 3px;
        height: 4px;
        border-radius: 2px;
        background: #78be20;
      }
      #coach-status-pill.speaking .coach-eq-bars span:nth-child(1) { animation: coachEqPulse 0.55s infinite 0.0s; }
      #coach-status-pill.speaking .coach-eq-bars span:nth-child(2) { animation: coachEqPulse 0.45s infinite 0.15s; }
      #coach-status-pill.speaking .coach-eq-bars span:nth-child(3) { animation: coachEqPulse 0.60s infinite 0.25s; }
      #coach-pose-badge {
        position: absolute;
        top: 44px;
        left: 12px;
        z-index: 6;
        background: rgba(120, 190, 32, 0.92);
        color: #0f172a;
        border-radius: 999px;
        padding: 4px 11px;
        font-size: 0.72rem;
        font-weight: 800;
        display: none;
      }
      #coach-greet-btn {
        position: absolute;
        bottom: 14px;
        left: 14px;
        z-index: 8;
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        border: 2px solid #ffffff;
        border-radius: 999px;
        padding: 8px 16px;
        font-size: 0.82rem;
        font-weight: 800;
        box-shadow: 0 8px 22px rgba(234, 88, 12, 0.42);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: transform 0.15s ease, opacity 0.25s ease;
      }
      #coach-greet-btn:hover {
        transform: scale(1.03);
      }
      #coach-greet-btn.hidden {
        opacity: 0;
        pointer-events: none;
      }
      .coach-view-switcher {
        position: absolute;
        bottom: 12px;
        right: 12px;
        z-index: 7;
        background: rgba(15, 23, 42, 0.78);
        backdrop-filter: blur(6px);
        padding: 4px;
        border-radius: 999px;
        display: inline-flex;
        gap: 3px;
      }
      .coach-view-btn {
        background: transparent;
        border: none;
        color: #e2e8f0;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .coach-view-btn.active {
        background: #f97316;
        color: #ffffff;
      }
      #coach-scroll-body {
        padding: 14px 16px 20px;
        overflow-y: auto;
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .coach-card-box {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        padding: 12px 14px;
      }
      .coach-card-box h4 {
        margin: 0 0 8px;
        font-size: 0.9rem;
        font-weight: 800;
        color: #0f172a;
      }
      .coach-chat-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-question-input {
        flex: 1;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid #cbd5e1;
        font-size: 0.9rem;
        outline: none;
      }
      #coach-question-input:focus {
        border-color: #f97316;
      }
      .coach-icon-btn {
        width: 40px;
        height: 40px;
        border-radius: 12px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        cursor: pointer;
        font-size: 1rem;
      }
      .coach-send-btn {
        background: #f97316;
        color: #ffffff;
        border: none;
        border-radius: 12px;
        padding: 10px 16px;
        font-weight: 800;
        font-size: 0.88rem;
        cursor: pointer;
      }
      #coach-chat-log {
        margin-top: 10px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 180px;
        overflow-y: auto;
      }
      .coach-msg {
        padding: 8px 12px;
        border-radius: 12px;
        font-size: 0.86rem;
        line-height: 1.4;
      }
      .coach-msg.user {
        background: #ffedd5;
        color: #7c2d12;
        align-self: flex-end;
      }
      .coach-msg.coach {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        color: #1e293b;
        align-self: flex-start;
      }
      #coach-routines-list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 8px;
      }
      .coach-routine-btn {
        text-align: left;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 12px;
        padding: 10px 12px;
        cursor: pointer;
        transition: border-color 0.15s ease, transform 0.1s ease;
      }
      .coach-routine-btn:hover {
        border-color: #f97316;
        transform: translateY(-1px);
      }
      #coach-active-step-card {
        display: none;
        background: #fff7ed;
        border: 2px solid #fdba74;
        border-radius: 16px;
        padding: 12px 14px;
      }
      #coach-active-step-card.active {
        display: block;
      }
      .coach-step-controls {
        display: flex;
        gap: 8px;
        margin-top: 10px;
      }
      .coach-step-controls button {
        flex: 1;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-step-controls button.primary {
        background: #78be20;
        border-color: #78be20;
        color: #ffffff;
      }
      #coach-voice-settings-panel {
        display: none;
      }
      #coach-voice-settings-panel.open {
        display: block;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDrawerDOM() {
    if (document.getElementById('coach-drawer-overlay')) {
      overlayEl = document.getElementById('coach-drawer-overlay');
      return;
    }

    injectStyles();
    preloadAssets();

    overlayEl = document.createElement('div');
    overlayEl.id = 'coach-drawer-overlay';

    cardEl = document.createElement('div');
    cardEl.id = 'coach-drawer-card';

    // Header
    const header = document.createElement('div');
    header.className = 'coach-header-bar';
    header.innerHTML = `
      <div class="coach-header-title">
        <h3>Wellness Coach</h3>
        <p>Guided Movement & Gentle Check-Ins</p>
      </div>
      <div class="coach-header-actions">
        <button type="button" class="coach-hdr-btn" id="coach-tv-toggle">TV View</button>
        <button type="button" class="coach-hdr-btn" id="coach-voice-key-toggle">Voice & Key</button>
        <button type="button" class="coach-close-btn" id="coach-drawer-close" aria-label="Close">✕</button>
      </div>
    `;

    // Stage
    stageWrap = document.createElement('div');
    stageWrap.id = 'coach-stage-wrap';

    // Portrait Layer (Jacket & Close-Up)
    portraitLayer = document.createElement('div');
    portraitLayer.className = 'coach-media-layer';
    portraitLayer.id = 'coach-portrait-layer';

    portraitImg = document.createElement('img');
    portraitImg.id = 'coach-avatar-img';
    portraitImg.className = 'coach-stage-img coach-breathing';
    portraitImg.src = ASSETS.portrait;
    portraitImg.alt = 'Wellness Coach';
    portraitImg.onerror = function () {
      if (!this.dataset.triedFallback) {
        this.dataset.triedFallback = '1';
        this.src = ASSETS.portraitFallback;
      }
    };

    talkVideo = document.createElement('video');
    talkVideo.id = 'coach-talk-video';
    talkVideo.className = 'coach-stage-video';
    talkVideo.src = ASSETS.talkVideo;
    talkVideo.muted = true;
    talkVideo.defaultMuted = true;
    talkVideo.loop = true;
    talkVideo.playsInline = true;
    talkVideo.setAttribute('muted', '');
    talkVideo.setAttribute('playsinline', '');
    talkVideo.setAttribute('preload', 'auto');
    talkVideo.load();

    portraitLayer.appendChild(portraitImg);
    portraitLayer.appendChild(talkVideo);

    // Full Body Layer
    fullLayer = document.createElement('div');
    fullLayer.className = 'coach-media-layer';
    fullLayer.id = 'coach-full-layer';
    fullLayer.style.opacity = '0';
    fullLayer.style.pointerEvents = 'none';

    fullBaseImg = document.createElement('img');
    fullBaseImg.id = 'coach-photo-full-base';
    fullBaseImg.className = 'coach-stage-img coach-breathing';
    fullBaseImg.src = ASSETS.full;
    fullBaseImg.alt = 'Wellness Coach Full Body';

    fullPoseImg = document.createElement('img');
    fullPoseImg.id = 'coach-photo-full-pose';
    fullPoseImg.className = 'coach-stage-img';
    fullPoseImg.alt = 'Exercise Demonstration Pose';

    fullLayer.appendChild(fullBaseImg);
    fullLayer.appendChild(fullPoseImg);

    // Status Pill
    statusPillEl = document.createElement('div');
    statusPillEl.id = 'coach-status-pill';
    statusPillEl.innerHTML = `
      <span class="coach-eq-bars" id="coach-eq-bars"><span></span><span></span><span></span></span>
      <span id="coach-status-text">Coach Ready</span>
    `;

    // Pose Form Badge
    poseBadgeEl = document.createElement('div');
    poseBadgeEl.id = 'coach-pose-badge';

    // Tap to Hear Greeting Button
    greetBtnEl = document.createElement('button');
    greetBtnEl.type = 'button';
    greetBtnEl.id = 'coach-greet-btn';
    greetBtnEl.innerHTML = '👋 Tap to Hear Greeting';
    greetBtnEl.addEventListener('click', function (e) {
      e.stopPropagation();
      dismissGreetButton();
      if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
        window.FamilyVoice.speak(GREETING_TEXT);
      }
    });

    // View Switcher
    const switcher = document.createElement('div');
    switcher.className = 'coach-view-switcher';
    switcher.innerHTML = `
      <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>
      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
    `;

    stageWrap.appendChild(portraitLayer);
    stageWrap.appendChild(fullLayer);
    stageWrap.appendChild(statusPillEl);
    stageWrap.appendChild(poseBadgeEl);
    stageWrap.appendChild(greetBtnEl);
    stageWrap.appendChild(switcher);

    // Scroll Body
    const scrollBody = document.createElement('div');
    scrollBody.id = 'coach-scroll-body';
    scrollBody.innerHTML = `
      <div id="coach-voice-settings-panel" class="coach-card-box">
        <h4>Voice & AI Key Settings</h4>
        <div id="family-voice-picker-mount"></div>
      </div>

      <div id="coach-active-step-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong id="coach-step-title" style="font-size:0.95rem;">Step</strong>
          <span id="coach-step-timer" style="font-weight:800;color:#ea580c;font-size:1rem;">0:30</span>
        </div>
        <p id="coach-step-cue" style="margin:6px 0 0;font-size:0.86rem;color:#334155;"></p>
        <div class="coach-step-controls">
          <button type="button" id="coach-step-pause">Pause</button>
          <button type="button" id="coach-step-next">Next Step</button>
          <button type="button" id="coach-step-done" class="primary">Done</button>
        </div>
      </div>

      <div class="coach-card-box">
        <h4>Ask Coach or Log by Voice</h4>
        <div class="coach-chat-row">
          <input type="text" id="coach-question-input" placeholder="Ask about a stretch, energy, or check-in..." />
          <button type="button" class="coach-icon-btn" id="coach-mic-btn" title="Speak">🎤</button>
          <button type="button" class="coach-send-btn" id="coach-send-btn">Send</button>
        </div>
        <div id="coach-chat-log"></div>
      </div>

      <div class="coach-card-box">
        <h4>Guided Movement Routines</h4>
        <div id="coach-routines-list"></div>
      </div>
    `;

    cardEl.appendChild(header);
    cardEl.appendChild(stageWrap);
    cardEl.appendChild(scrollBody);
    overlayEl.appendChild(cardEl);
    document.body.appendChild(overlayEl);

    statusTextEl = document.getElementById('coach-status-text');
    eqBarsEl = document.getElementById('coach-eq-bars');

    switcher.querySelectorAll('.coach-view-btn').forEach(btn => {
      const v = btn.getAttribute('data-view');
      viewBtns[v] = btn;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setViewMode(v);
      });
    });

    document.getElementById('coach-drawer-close').addEventListener('click', function (e) {
      e.stopPropagation();
      close();
    });

    overlayEl.addEventListener('click', function (e) {
      if (e.target === overlayEl) {
        close();
      }
    });

    const tvBtn = document.getElementById('coach-tv-toggle');
    tvBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setTvMode(!isTvMode);
      tvBtn.classList.toggle('active', isTvMode);
    });

    const vkBtn = document.getElementById('coach-voice-key-toggle');
    const vkPanel = document.getElementById('coach-voice-settings-panel');
    vkBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      const willOpen = !vkPanel.classList.contains('open');
      vkPanel.classList.toggle('open', willOpen);
      vkBtn.classList.toggle('active', willOpen);
      if (willOpen && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        const mount = document.getElementById('family-voice-picker-mount');
        if (mount && !mount.children.length) {
          window.FamilyVoice.renderPicker(mount);
        }
      }
    });

    const qInput = document.getElementById('coach-question-input');
    const micBtn = document.getElementById('coach-mic-btn');
    if (qInput) {
      qInput.addEventListener('focus', () => setListening(true));
      qInput.addEventListener('blur', () => setListening(false));
    }
    if (micBtn) {
      micBtn.addEventListener('click', () => setListening(true));
    }

    attachVoiceHooks();
    applyViewTransforms();
  }

  function dismissGreetButton() {
    greetDismissed = true;
    if (greetBtnEl) {
      greetBtnEl.classList.add('hidden');
    }
  }

  function applyViewTransforms() {
    const tf = VIEW_TRANSFORMS[currentView] || VIEW_TRANSFORMS.meet;
    if (portraitImg) {
      portraitImg.style.setProperty('--coach-base-tf', tf);
      portraitImg.style.transform = tf;
    }
    if (talkVideo) {
      talkVideo.style.transform = tf;
    }
  }

  function setViewMode(mode) {
    if (!VIEW_TRANSFORMS[mode]) mode = 'meet';
    currentView = mode;

    Object.keys(viewBtns).forEach(k => {
      if (viewBtns[k]) viewBtns[k].classList.toggle('active', k === mode);
    });

    if (stageWrap) {
      stageWrap.classList.toggle('view-full', mode === 'full');
    }

    if (portraitLayer && fullLayer) {
      if (mode === 'full') {
        portraitLayer.style.opacity = '0';
        portraitLayer.style.pointerEvents = 'none';
        fullLayer.style.opacity = '1';
        fullLayer.style.pointerEvents = 'auto';
      } else {
        fullLayer.style.opacity = '0';
        fullLayer.style.pointerEvents = 'none';
        portraitLayer.style.opacity = '1';
        portraitLayer.style.pointerEvents = 'auto';
      }
    }

    applyViewTransforms();
  }

  function setExpression(expr) {
    currentExpression = expr || 'smile';
    if (!portraitImg) return;
    if (currentExpression === 'listen') {
      portraitImg.src = ASSETS.listen;
    } else if (currentExpression === 'calm') {
      portraitImg.src = ASSETS.calm;
    } else {
      portraitImg.src = ASSETS.portrait;
    }
  }

  function setListening(listening) {
    if (isSpeaking) return;
    if (listening) {
      setExpression('listen');
      if (statusTextEl) statusTextEl.textContent = 'Listening...';
    } else {
      setExpression(activePoseKey === 'breathe' ? 'calm' : 'smile');
      if (statusTextEl) statusTextEl.textContent = activePoseKey ? 'Demonstrating Form' : 'Coach Ready';
    }
  }

  function startTalkVideo() {
    if (!talkVideo) return;
    talkVideo.muted = true;
    talkVideo.playsInline = true;
    talkVideo.classList.add('active');
    const p = talkVideo.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  }

  function stopTalkVideo() {
    if (!talkVideo) return;
    talkVideo.classList.remove('active');
    try {
      talkVideo.pause();
    } catch (_) {}
  }

  function setSpeaking(speaking) {
    const next = Boolean(speaking);
    if (next) {
      dismissGreetButton();
      clearTimeout(silenceTimer);
      if (!isSpeaking) {
        isSpeaking = true;
        if (stageWrap) stageWrap.classList.add('speaking');
        if (statusPillEl) statusPillEl.classList.add('speaking');
        if (statusTextEl) statusTextEl.textContent = 'Coach Speaking...';
        startTalkVideo();
      }
    } else {
      isSpeaking = false;
      clearTimeout(silenceTimer);
      if (stageWrap) stageWrap.classList.remove('speaking');
      if (statusPillEl) statusPillEl.classList.remove('speaking');
      if (statusTextEl) {
        statusTextEl.textContent = activePoseKey ? 'Demonstrating Form' : 'Coach Ready';
      }
      stopTalkVideo();
    }
  }

  function setAudioLevel(level) {
    const num = Number(level) || 0;
    if (num > 0.035) {
      setSpeaking(true);
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => {
        setSpeaking(false);
      }, 450);
    }
  }

  function attachVoiceHooks() {
    if (voiceHooked) return;
    if (!window.FamilyVoice) {
      setTimeout(attachVoiceHooks, 300);
      return;
    }
    voiceHooked = true;

    if (typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(lvl => setAudioLevel(lvl));
    }

    if (typeof window.FamilyVoice.speak === 'function' && !window.FamilyVoice._coachUiHooked) {
      const origSpeak = window.FamilyVoice.speak.bind(window.FamilyVoice);
      window.FamilyVoice._coachUiHooked = true;
      window.FamilyVoice.speak = function (text, opts) {
        setSpeaking(true);
        const res = origSpeak(text, opts);
        if (res && typeof res.finally === 'function') {
          return res.finally(() => {
            setTimeout(() => setSpeaking(false), 180);
          });
        }
        return res;
      };
    }
  }

  function inferPoseFromStep(stepTitle, stepCue) {
    const hay = `${stepTitle || ''} ${stepCue || ''}`.toLowerCase();
    if (/squat|chair|leg|calf|knee|heel|balance|march/.test(hay)) return 'squat';
    if (/side|bend|twist|neck|tilt|turn|waist/.test(hay)) return 'sidebend';
    if (/breath|breathe|inhale|exhale|calm|relax|rest|heart/.test(hay)) return 'breathe';
    return 'arms';
  }

  function onRoutineStep(step, durationSec) {
    const title = (step && (step.title || step.name)) || '';
    const cue = (step && (step.cue || step.instruction || step.text)) || '';
    const poseKey = inferPoseFromStep(title, cue);
    activePoseKey = poseKey;

    setViewMode('full');
    setExpression(poseKey === 'breathe' ? 'calm' : 'smile');

    if (fullPoseImg && ASSETS.poses[poseKey]) {
      fullPoseImg.style.transform = 'scaleX(1)';
      fullPoseImg.src = ASSETS.poses[poseKey];
      requestAnimationFrame(() => {
        fullPoseImg.style.opacity = '1';
      });
    }

    if (poseBadgeEl) {
      const labels = {
        arms: 'Overhead Arm & Shoulder Stretch',
        sidebend: 'Gentle Side Bend & Twist',
        squat: 'Low-Impact Chair & Balance',
        breathe: 'Calming Deep Breath'
      };
      poseBadgeEl.textContent = labels[poseKey] || 'Guided Form';
      poseBadgeEl.style.display = 'inline-block';
    }

    clearTimeout(halfWayTimer);
    if (poseKey === 'sidebend' && Number(durationSec) >= 12) {
      halfWayTimer = setTimeout(() => {
        if (fullPoseImg && activePoseKey === 'sidebend') {
          fullPoseImg.style.transform = 'scaleX(-1)';
        }
      }, Math.round((Number(durationSec) * 1000) / 2));
    }
  }

  function onRoutinePause() {
    clearTimeout(halfWayTimer);
    if (statusTextEl && !isSpeaking) {
      statusTextEl.textContent = 'Routine Paused';
    }
  }

  function onRoutineComplete() {
    activePoseKey = null;
    clearTimeout(halfWayTimer);
    if (fullPoseImg) {
      fullPoseImg.style.opacity = '0';
      fullPoseImg.style.transform = 'scaleX(1)';
    }
    if (poseBadgeEl) {
      poseBadgeEl.style.display = 'none';
    }
    setExpression('smile');
    setViewMode('meet');
    if (statusTextEl && !isSpeaking) {
      statusTextEl.textContent = 'Great Job!';
    }
  }

  function setTvMode(enabled) {
    isTvMode = Boolean(enabled);
    if (cardEl) {
      cardEl.classList.toggle('tv-mode', isTvMode);
    }
    if (isTvMode) {
      setViewMode('full');
    }
  }

  function open() {
    buildDrawerDOM();
    if (overlayEl) {
      overlayEl.classList.add('open');
    }
    if (!greetDismissed && greetBtnEl) {
      greetBtnEl.classList.remove('hidden');
    }
  }

  function close() {
    if (overlayEl) {
      overlayEl.classList.remove('open');
    }
    setSpeaking(false);
  }

  function toggle() {
    if (overlayEl && overlayEl.classList.contains('open')) {
      close();
    } else {
      open();
    }
  }

  window.CoachUI = {
    init: buildDrawerDOM,
    open,
    openDrawer: open,
    show: open,
    close,
    closeDrawer: close,
    hide: close,
    toggle,
    setViewMode,
    setExpression,
    setListening,
    setSpeaking,
    setAudioLevel,
    onRoutineStep,
    onRoutinePause,
    onRoutineComplete,
    setTvMode,
    greetOnOpen: open
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildDrawerDOM);
  } else {
    buildDrawerDOM();
  }
})();
