/* coach-ui.js — Photorealistic Live Video Coach Stage & Auto-Synced Routine Engine */
(function () {
  'use strict';

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const VIDEO_ASSETS = {
    talk: 'coach-talk.mp4',
    idle: 'coach-idle.mp4',
    arms: 'coach-arms.mp4',
    squat: 'coach-squat.mp4',
    breathe: 'coach-breathe.mp4'
  };

  const IMAGE_ASSETS = {
    smile: 'coach-avatar-hd.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png',
    full: 'coach-full.png',
    arms: 'coach-pose-arms.png',
    sidebend: 'coach-pose-sidebend.png',
    squat: 'coach-pose-squat.png',
    breathe: 'coach-pose-breathe.png'
  };

  const state = {
    isOpen: false,
    viewMode: 'meet', // 'meet' (Jacket) | 'closeup' (Close-Up) | 'full' (Full Body)
    tvMode: false,
    speaking: false,
    listening: false,
    expression: 'smile',
    routineActive: false,
    routinePaused: false,
    routineStepKey: '',
    routineStepLabel: '',
    routineMode: 'idle', // 'idle' | 'hold' | 'pace'
    totalSeconds: 35,
    remainingSeconds: 35,
    greetingPlayed: false,
    audioUnlocked: false,
    videoAvailable: {
      talk: true,
      idle: false,
      arms: false,
      squat: false,
      breathe: false
    },
    activeFullVideoKey: '',
    holdTimer: null,
    domWatcherTimer: null,
    silenceTimer: null,
    lastDomSignature: ''
  };

  let stylesInjected = false;

  function injectStyles() {
    if (stylesInjected || document.getElementById('coach-ui-live-styles')) return;
    stylesInjected = true;
    const style = document.createElement('style');
    style.id = 'coach-ui-live-styles';
    style.textContent = `
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(18, 22, 20, 0.56);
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
        width: 100%;
        max-width: 580px;
        max-height: 92vh;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.28);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #coach-drawer-card.tv-mode {
        max-width: 96vw;
        max-height: 96vh;
      }
      .coach-header {
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #fff;
        padding: 14px 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-shrink: 0;
      }
      .coach-header-title {
        font-size: 1.08rem;
        font-weight: 800;
        line-height: 1.2;
      }
      .coach-header-sub {
        font-size: 0.78rem;
        opacity: 0.92;
      }
      .coach-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .coach-tv-btn {
        background: rgba(255, 255, 255, 0.22);
        color: #fff;
        border: 1px solid rgba(255, 255, 255, 0.45);
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .coach-tv-btn.active {
        background: #ffffff;
        color: #ea580c;
        border-color: #ffffff;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
      }
      .coach-close-btn {
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.22);
        color: #fff;
        font-size: 1rem;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 260px;
        background: radial-gradient(circle at 50% 42%, #f4f1ec 0%, #e4dfd7 68%, #d6cfc5 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 1px solid #ece7df;
        transition: height 0.3s ease;
      }
      #coach-drawer-card.tv-mode .coach-stage-wrap {
        height: 54vh;
      }
      .coach-media-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        transition: opacity 0.45s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        user-select: none;
      }
      /* Framing per camera view */
      .coach-stage-wrap.view-meet .coach-portrait-layer,
      .coach-stage-wrap.view-meet .coach-talk-layer {
        transform: scale(1.0) translateY(0%);
      }
      .coach-stage-wrap.view-closeup .coach-portrait-layer,
      .coach-stage-wrap.view-closeup .coach-talk-layer {
        transform: scale(1.66) translateY(14%);
      }
      .coach-stage-wrap.view-full .coach-full-layer {
        transform: scale(1.06) translateY(0%);
      }
      /* Live HUD overlays */
      .coach-hud-top-left {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 12;
        display: flex;
        align-items: center;
        gap: 7px;
        background: rgba(22, 26, 24, 0.76);
        backdrop-filter: blur(6px);
        color: #fff;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 700;
      }
      .coach-live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #22c55e;
        box-shadow: 0 0 8px #22c55e;
        animation: coachPulseDot 1.6s infinite ease-in-out;
      }
      @keyframes coachPulseDot {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.55; transform: scale(0.85); }
      }
      .coach-eq-bars {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 11px;
        margin-left: 2px;
      }
      .coach-eq-bars span {
        width: 2.5px;
        height: 4px;
        background: #84cc16;
        border-radius: 2px;
        transition: height 0.12s ease;
      }
      .coach-stage-wrap.is-speaking .coach-eq-bars span:nth-child(1) { animation: coachEq 0.45s infinite alternate; }
      .coach-stage-wrap.is-speaking .coach-eq-bars span:nth-child(2) { animation: coachEq 0.35s 0.1s infinite alternate; }
      .coach-stage-wrap.is-speaking .coach-eq-bars span:nth-child(3) { animation: coachEq 0.5s 0.2s infinite alternate; }
      @keyframes coachEq {
        0% { height: 3px; }
        100% { height: 11px; }
      }
      .coach-hud-top-right {
        position: absolute;
        top: 10px;
        right: 12px;
        z-index: 12;
        display: none;
        align-items: center;
        gap: 6px;
        background: rgba(22, 26, 24, 0.84);
        backdrop-filter: blur(6px);
        color: #fff;
        padding: 5px 12px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 800;
        border: 1px solid rgba(132, 204, 22, 0.5);
      }
      .coach-hud-top-right.visible {
        display: inline-flex;
      }
      .coach-hud-timer-num {
        color: #a3e635;
        font-variant-numeric: tabular-nums;
      }
      .coach-greet-pill {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 15;
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #fff;
        border: 2px solid #fff;
        border-radius: 999px;
        padding: 10px 18px;
        font-size: 0.88rem;
        font-weight: 800;
        box-shadow: 0 10px 26px rgba(234, 88, 12, 0.38);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        transition: transform 0.15s ease, opacity 0.25s ease;
      }
      .coach-greet-pill:hover {
        transform: translate(-50%, -52%) scale(1.03);
      }
      .coach-greet-pill.hidden {
        opacity: 0;
        pointer-events: none;
      }
      .coach-view-switcher {
        position: absolute;
        bottom: 12px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 13;
        display: inline-flex;
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(8px);
        padding: 3px;
        border-radius: 999px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
        border: 1px solid rgba(0, 0, 0, 0.06);
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #374151;
        font-size: 0.76rem;
        font-weight: 700;
        padding: 5px 13px;
        border-radius: 999px;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .coach-view-btn.active {
        background: #ea580c;
        color: #fff;
        box-shadow: 0 2px 6px rgba(234, 88, 12, 0.32);
      }
      .coach-progress-track {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        height: 4px;
        background: rgba(0, 0, 0, 0.12);
        z-index: 14;
        display: none;
      }
      .coach-progress-track.visible {
        display: block;
      }
      .coach-progress-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #f97316, #84cc16);
        transition: width 0.35s linear;
      }
      #coach-body {
        padding: 16px 18px 20px;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .coach-section-label {
        font-size: 0.72rem;
        font-weight: 800;
        letter-spacing: 0.06em;
        color: #c2410c;
        text-transform: uppercase;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 6px;
      }
      .coach-ask-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-ask-input {
        flex: 1;
        border: 1.5px solid #e5e7eb;
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 0.88rem;
        outline: none;
      }
      #coach-ask-input:focus {
        border-color: #f97316;
      }
      #coach-ask-mic {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        border: 1.5px solid #e5e7eb;
        background: #f9fafb;
        cursor: pointer;
        font-size: 1rem;
      }
      #coach-ask-send {
        background: #ea580c;
        color: #fff;
        border: none;
        border-radius: 12px;
        padding: 10px 16px;
        font-size: 0.86rem;
        font-weight: 700;
        cursor: pointer;
      }
      #coach-reply-box {
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 12px;
        padding: 10px 13px;
        font-size: 0.85rem;
        color: #1f2937;
        line-height: 1.45;
      }
      #coach-routines-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .coach-voice-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 6px;
        border-top: 1px solid #f3f4f6;
      }
      #coach-voice-settings-panel {
        display: none;
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
        padding: 12px;
      }
      #coach-voice-settings-panel.open {
        display: block;
      }
    `;
    document.head.appendChild(style);
  }

  function buildDrawerDOM() {
    if (document.getElementById('coach-drawer-overlay')) return;
    injectStyles();

    const overlay = document.createElement('div');
    overlay.id = 'coach-drawer-overlay';
    overlay.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Leanne's Wellness Coach">
        <div class="coach-header">
          <div>
            <div class="coach-header-title">Leanne's Wellness Coach</div>
            <div class="coach-header-sub">Gentle Movement &amp; Everyday Support</div>
          </div>
          <div class="coach-header-actions">
            <button type="button" id="coach-tv-toggle" class="coach-tv-btn">TV View</button>
            <button type="button" id="coach-drawer-close" class="coach-close-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap" class="coach-stage-wrap view-meet">
          <div class="coach-hud-top-left">
            <span class="coach-live-dot"></span>
            <span id="coach-hud-status">LIVE • Coach Ready</span>
            <span class="coach-eq-bars"><span></span><span></span><span></span></span>
          </div>

          <div id="coach-hud-top-right" class="coach-hud-top-right">
            <span id="coach-hud-timer-num" class="coach-hud-timer-num">35s</span>
            <span>•</span>
            <span id="coach-hud-mode-label">HOLD STRETCH</span>
          </div>

          <!-- Portrait layers (Jacket & Close-Up) -->
          <img id="coach-portrait-img" class="coach-media-layer coach-portrait-layer" src="${IMAGE_ASSETS.smile}" alt="Wellness Coach" style="opacity: 1; z-index: 2;" />
          <video id="coach-talk-video" class="coach-media-layer coach-talk-layer" src="${VIDEO_ASSETS.talk}" muted playsinline loop preload="auto" style="opacity: 0; z-index: 3;"></video>

          <!-- Full-body layers (Full Body & Routines) -->
          <img id="coach-full-img" class="coach-media-layer coach-full-layer" src="${IMAGE_ASSETS.full}" alt="Full Body Coach" style="opacity: 0; z-index: 4;" />
          <video id="coach-full-video" class="coach-media-layer coach-full-layer" muted playsinline preload="auto" style="opacity: 0; z-index: 5;"></video>

          <button type="button" id="coach-greet-pill" class="coach-greet-pill">
            <span>👋</span><span>Tap to Hear Greeting</span>
          </button>

          <div class="coach-view-switcher" role="group" aria-label="Camera View">
            <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>

          <div id="coach-progress-track" class="coach-progress-track">
            <div id="coach-progress-fill" class="coach-progress-fill"></div>
          </div>
        </div>

        <div id="coach-body">
          <div>
            <div class="coach-section-label">
              <span>ASK COACH OR LOG BY VOICE</span>
              <span style="color:#15803d;font-size:0.68rem;">OFFLINE + AI READY</span>
            </div>
            <div class="coach-ask-row">
              <input id="coach-ask-input" type="text" placeholder="Ask about energy, gentle stretches, sleep..." />
              <button type="button" id="coach-ask-mic" title="Voice Input">🎤</button>
              <button type="button" id="coach-ask-send">Send</button>
            </div>
          </div>

          <div id="coach-reply-box" style="display:none;"></div>

          <div>
            <div class="coach-section-label">
              <span>GUIDED MOVEMENT ROUTINES</span>
            </div>
            <div id="coach-routines-list"></div>
          </div>

          <div class="coach-voice-toggle-row">
            <span style="font-size:0.78rem;color:#6b7280;font-weight:600;">Voice &amp; AI Key Settings</span>
            <button type="button" id="coach-voice-toggle-btn" style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:999px;padding:4px 12px;font-size:0.76rem;font-weight:700;cursor:pointer;">Voice &amp; Key ▾</button>
          </div>

          <div id="coach-voice-settings-panel">
            <div id="family-voice-picker-mount"></div>
            <div id="family-voice-picker"></div>
            <div id="coach-fallback-keys"></div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    const card = document.getElementById('coach-drawer-card');
    card.addEventListener('click', (e) => e.stopPropagation());

    overlay.addEventListener('click', () => closeDrawer());
    document.getElementById('coach-drawer-close').addEventListener('click', (e) => {
      e.stopPropagation();
      closeDrawer();
    });

    document.getElementById('coach-tv-toggle').addEventListener('click', (e) => {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    document.querySelectorAll('.coach-view-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setViewMode(btn.getAttribute('data-view'));
      });
    });

    const greetPill = document.getElementById('coach-greet-pill');
    greetPill.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerGreeting();
    });

    const voiceToggleBtn = document.getElementById('coach-voice-toggle-btn');
    const voicePanel = document.getElementById('coach-voice-settings-panel');
    voiceToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !voicePanel.classList.contains('open');
      voicePanel.classList.toggle('open', willOpen);
      voiceToggleBtn.textContent = willOpen ? 'Hide ▲' : 'Voice & Key ▾';
    });
  }

  function probeVideos() {
    Object.keys(VIDEO_ASSETS).forEach((key) => {
      const url = VIDEO_ASSETS[key];
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.muted = true;
      probe.onloadedmetadata = () => {
        state.videoAvailable[key] = true;
        if (state.viewMode === 'full') {
          syncFullBodyMedia();
        }
      };
      probe.onerror = () => {
        state.videoAvailable[key] = false;
      };
      probe.src = url;
    });
  }

  function classifyExercise(labelText) {
    const s = String(labelText || '').toLowerCase();
    if (!s) {
      return { key: 'idle', mode: 'idle', badge: 'Coach Ready', img: IMAGE_ASSETS.full };
    }
    if (/(squat|knee|chair|balance|march|heel|calf|leg|step)/.test(s)) {
      return { key: 'squat', mode: 'pace', badge: 'FOLLOW PACE', img: IMAGE_ASSETS.squat };
    }
    if (/(roll|shrug|circle|swing)/.test(s)) {
      return { key: 'arms', mode: 'pace', badge: 'FOLLOW PACE', img: IMAGE_ASSETS.arms };
    }
    if (/(breath|inhale|exhale|calm|relax|wind|tension|heart|belly)/.test(s)) {
      return { key: 'breathe', mode: 'pace', badge: 'SLOW BREATH', img: IMAGE_ASSETS.breathe };
    }
    if (/(side|bend|twist|torso)/.test(s)) {
      return { key: 'arms', mode: 'hold', badge: 'HOLD STRETCH', img: IMAGE_ASSETS.sidebend };
    }
    if (/(arm|reach|overhead|shoulder|stretch|neck|tilt|chest|open|wake)/.test(s)) {
      return { key: 'arms', mode: 'hold', badge: 'HOLD STRETCH', img: IMAGE_ASSETS.arms };
    }
    return { key: 'arms', mode: 'hold', badge: 'HOLD STRETCH', img: IMAGE_ASSETS.arms };
  }

  function syncFullBodyMedia() {
    const fullImg = document.getElementById('coach-full-img');
    const fullVid = document.getElementById('coach-full-video');
    if (!fullImg || !fullVid) return;

    if (state.viewMode !== 'full') {
      fullImg.style.opacity = '0';
      fullVid.style.opacity = '0';
      if (!fullVid.paused) {
        try { fullVid.pause(); } catch (_) {}
      }
      return;
    }

    const info = state.routineActive
      ? classifyExercise(state.routineStepLabel)
      : { key: 'idle', mode: 'idle', badge: 'Coach Ready', img: IMAGE_ASSETS.full };

    fullImg.src = info.img;
    const hasVideo = !!state.videoAvailable[info.key];

    if (!hasVideo) {
      fullImg.style.opacity = '1';
      fullVid.style.opacity = '0';
      if (!fullVid.paused) {
        try { fullVid.pause(); } catch (_) {}
      }
      return;
    }

    const targetSrc = VIDEO_ASSETS[info.key];
    const currentAttr = fullVid.getAttribute('data-active-key');

    if (currentAttr !== info.key || !fullVid.src.endsWith(targetSrc)) {
      fullVid.setAttribute('data-active-key', info.key);
      fullVid.src = targetSrc;
      fullVid.currentTime = 0;
    }

    if (state.holdTimer) {
      clearTimeout(state.holdTimer);
      state.holdTimer = null;
    }

    fullImg.style.opacity = '1';
    fullVid.style.opacity = '1';
    fullVid.muted = true;
    fullVid.playsInline = true;

    if (state.routinePaused) {
      try { fullVid.pause(); } catch (_) {}
      return;
    }

    if (info.mode === 'hold') {
      // Reach the peak stretch smoothly (~2.15s) and hold steady while timer runs
      fullVid.loop = false;
      fullVid.playbackRate = 0.92;
      fullVid.play().catch(() => {});
      state.holdTimer = setTimeout(() => {
        if (state.routineActive && !state.routinePaused && state.routineMode === 'hold') {
          try { fullVid.pause(); } catch (_) {}
        }
      }, 2150);
    } else {
      // Continuous calm repetitions for squats, rolls, breathing, or idle
      fullVid.loop = true;
      fullVid.playbackRate = info.key === 'idle' ? 0.95 : 0.82;
      fullVid.play().catch(() => {});
    }
  }

  function syncPortraitAndTalkMedia() {
    const portraitImg = document.getElementById('coach-portrait-img');
    const talkVid = document.getElementById('coach-talk-video');
    const stage = document.getElementById('coach-stage-wrap');
    if (!portraitImg || !talkVid || !stage) return;

    if (state.viewMode === 'full') {
      portraitImg.style.opacity = '0';
      talkVid.style.opacity = '0';
      if (!talkVid.paused) {
        try { talkVid.pause(); } catch (_) {}
      }
      return;
    }

    // Choose portrait expression
    if (state.expression === 'calm') {
      portraitImg.src = IMAGE_ASSETS.calm;
    } else if (state.listening || state.expression === 'listen') {
      portraitImg.src = IMAGE_ASSETS.listen;
    } else {
      portraitImg.src = IMAGE_ASSETS.smile;
    }

    portraitImg.style.opacity = '1';

    if (state.speaking && state.videoAvailable.talk) {
      talkVid.muted = true;
      talkVid.playsInline = true;
      talkVid.loop = true;
      talkVid.playbackRate = 1.0;
      talkVid.style.opacity = '1';
      talkVid.play().catch(() => {});
    } else {
      talkVid.style.opacity = '0';
      if (!talkVid.paused) {
        try { talkVid.pause(); } catch (_) {}
      }
    }
  }

  function updateHud() {
    const statusEl = document.getElementById('coach-hud-status');
    const rightHud = document.getElementById('coach-hud-top-right');
    const timerNum = document.getElementById('coach-hud-timer-num');
    const modeLabel = document.getElementById('coach-hud-mode-label');
    const progressTrack = document.getElementById('coach-progress-track');
    const progressFill = document.getElementById('coach-progress-fill');

    if (statusEl) {
      if (state.speaking) {
        statusEl.textContent = 'LIVE • Coach Speaking...';
      } else if (state.routineActive) {
        statusEl.textContent = state.routinePaused
          ? 'PAUSED • Routine Paused'
          : `LIVE • ${state.routineStepLabel || 'Guided Movement'}`;
      } else if (state.listening) {
        statusEl.textContent = 'LIVE • Listening...';
      } else {
        statusEl.textContent = 'LIVE • Coach Ready';
      }
    }

    if (rightHud && progressTrack) {
      if (state.routineActive) {
        rightHud.classList.add('visible');
        progressTrack.classList.add('visible');
        if (timerNum) timerNum.textContent = `${Math.max(0, Math.ceil(state.remainingSeconds))}s`;
        const info = classifyExercise(state.routineStepLabel);
        if (modeLabel) modeLabel.textContent = state.routinePaused ? 'PAUSED' : info.badge;
        const pct = state.totalSeconds > 0
          ? Math.max(0, Math.min(100, (state.remainingSeconds / state.totalSeconds) * 100))
          : 100;
        if (progressFill) progressFill.style.width = `${pct}%`;
      } else {
        rightHud.classList.remove('visible');
        progressTrack.classList.remove('visible');
      }
    }
  }

  function setViewMode(mode) {
    const valid = mode === 'closeup' || mode === 'full' ? mode : 'meet';
    state.viewMode = valid;
    const stage = document.getElementById('coach-stage-wrap');
    if (stage) {
      stage.classList.remove('view-meet', 'view-closeup', 'view-full');
      stage.classList.add(`view-${valid}`);
    }
    document.querySelectorAll('.coach-view-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === valid);
    });
    syncPortraitAndTalkMedia();
    syncFullBodyMedia();
    updateHud();
  }

  function setTvMode(enabled) {
    state.tvMode = !!enabled;
    const card = document.getElementById('coach-drawer-card');
    const btn = document.getElementById('coach-tv-toggle');
    if (card) card.classList.toggle('tv-mode', state.tvMode);
    if (btn) btn.classList.toggle('active', state.tvMode);
    if (state.tvMode && state.viewMode !== 'full') {
      setViewMode('full');
    }
  }

  function setSpeaking(isSpeaking) {
    state.speaking = !!isSpeaking;
    const stage = document.getElementById('coach-stage-wrap');
    if (stage) stage.classList.toggle('is-speaking', state.speaking);
    syncPortraitAndTalkMedia();
    updateHud();
  }

  function setAudioLevel(level) {
    const num = Number(level) || 0;
    if (num > 0.035) {
      if (state.silenceTimer) {
        clearTimeout(state.silenceTimer);
        state.silenceTimer = null;
      }
      if (!state.speaking) setSpeaking(true);
      state.silenceTimer = setTimeout(() => {
        setSpeaking(false);
      }, 340);
    }
  }

  function setListening(isListening) {
    state.listening = !!isListening;
    state.expression = state.listening ? 'listen' : 'smile';
    syncPortraitAndTalkMedia();
    updateHud();
  }

  function setExpression(expr) {
    state.expression = expr || 'smile';
    syncPortraitAndTalkMedia();
  }

  function onRoutineStep(stepArg, idxArg) {
    let label = '';
    let duration = 35;

    if (typeof stepArg === 'string') {
      label = stepArg;
    } else if (stepArg && typeof stepArg === 'object') {
      label = stepArg.title || stepArg.name || stepArg.label || stepArg.cue || '';
      duration = Number(stepArg.duration || stepArg.seconds || 35) || 35;
    }

    if (!label) {
      const domTitle = document.getElementById('coach-step-title');
      if (domTitle) label = domTitle.textContent.trim();
    }

    const info = classifyExercise(label);
    state.routineActive = true;
    state.routinePaused = false;
    state.routineStepLabel = label || 'Guided Movement';
    state.routineStepKey = info.key;
    state.routineMode = info.mode;
    state.totalSeconds = duration;
    state.remainingSeconds = duration;

    const greetPill = document.getElementById('coach-greet-pill');
    if (greetPill) greetPill.classList.add('hidden');

    if (state.viewMode !== 'full') {
      setViewMode('full');
    } else {
      syncFullBodyMedia();
    }
    updateHud();
  }

  function onRoutineTick(remaining, total) {
    if (typeof remaining === 'number') state.remainingSeconds = remaining;
    if (typeof total === 'number' && total > 0) state.totalSeconds = total;
    updateHud();
  }

  function onRoutinePause(paused) {
    state.routinePaused = paused === undefined ? !state.routinePaused : !!paused;
    syncFullBodyMedia();
    updateHud();
  }

  function onRoutineComplete() {
    state.routineActive = false;
    state.routinePaused = false;
    state.routineStepLabel = '';
    state.routineMode = 'idle';
    if (state.holdTimer) {
      clearTimeout(state.holdTimer);
      state.holdTimer = null;
    }
    syncFullBodyMedia();
    updateHud();
  }

  function triggerGreeting(customText) {
    const text = (typeof customText === 'string' && customText.trim()) ? customText.trim() : GREETING_TEXT;
    state.greetingPlayed = true;
    state.audioUnlocked = true;

    const pill = document.getElementById('coach-greet-pill');
    if (pill) pill.classList.add('hidden');

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      setSpeaking(true);
      Promise.resolve(window.FamilyVoice.speak(text))
        .catch(() => {})
        .finally(() => {
          setTimeout(() => setSpeaking(false), 260);
        });
    }
  }

  function openDrawer() {
    buildDrawerDOM();
    const overlay = document.getElementById('coach-drawer-overlay');
    if (overlay) overlay.classList.add('open');
    state.isOpen = true;
    syncPortraitAndTalkMedia();
    syncFullBodyMedia();
    updateHud();
  }

  function closeDrawer() {
    const overlay = document.getElementById('coach-drawer-overlay');
    if (overlay) overlay.classList.remove('open');
    state.isOpen = false;
    setSpeaking(false);
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  // Watch DOM directly so routine step changes & timer ticks ALWAYS update the top stage
  function startDomRoutineWatcher() {
    if (state.domWatcherTimer) return;
    state.domWatcherTimer = setInterval(() => {
      const titleEl = document.getElementById('coach-step-title');
      const timerEl = document.getElementById('coach-step-timer');
      const cardEl = document.getElementById('coach-active-step-card') || (titleEl ? titleEl.parentElement : null);

      const isStepVisible = !!(titleEl && titleEl.textContent.trim() && (!cardEl || cardEl.style.display !== 'none'));

      if (isStepVisible) {
        const titleText = titleEl.textContent.trim();
        const timerText = timerEl ? timerEl.textContent.trim() : '';
        const secMatch = timerText.match(/(\d+)/);
        const secs = secMatch ? parseInt(secMatch[1], 10) : state.remainingSeconds;

        if (!state.routineActive || state.routineStepLabel !== titleText) {
          onRoutineStep({ title: titleText, duration: secs || 35 });
        } else if (typeof secs === 'number' && !Number.isNaN(secs)) {
          if (secs > state.totalSeconds) state.totalSeconds = secs;
          state.remainingSeconds = secs;
          updateHud();
        }
      } else if (state.routineActive) {
        onRoutineComplete();
      }
    }, 300);
  }

  function bindHostButtons() {
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!target) return;
      if (target.closest && target.closest('#coach-drawer-overlay')) return;

      const btn = target.closest('button, a, [role="button"], .coach-fab, #coach-fab, #open-coach-btn');
      if (!btn) return;
      const txt = (btn.textContent || '').trim().toLowerCase();
      const id = (btn.id || '').toLowerCase();

      if (
        id.includes('coach') ||
        txt === 'open →' ||
        txt === 'open' && btn.closest('[class*="coach"], [id*="coach"]') ||
        txt.includes('coach ready') ||
        txt.includes('wellness coach')
      ) {
        e.preventDefault();
        openDrawer();
      }
    }, true);
  }

  function hookVoiceLevels() {
    let attempts = 0;
    const poll = setInterval(() => {
      attempts++;
      if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
        clearInterval(poll);
        window.FamilyVoice.addLevelListener((lvl) => setAudioLevel(lvl));
      } else if (attempts > 40) {
        clearInterval(poll);
      }
    }, 250);
  }

  function init() {
    buildDrawerDOM();
    probeVideos();
    bindHostButtons();
    hookVoiceLevels();
    startDomRoutineWatcher();
  }

  window.CoachUI = {
    init,
    open: openDrawer,
    openDrawer,
    show: openDrawer,
    close: closeDrawer,
    closeDrawer,
    hide: closeDrawer,
    toggle: toggleDrawer,
    setViewMode,
    setTvMode,
    setSpeaking,
    setAudioLevel,
    setListening,
    setExpression,
    onRoutineStep,
    onRoutineTick,
    onRoutinePause,
    onRoutineComplete,
    greetOnOpen: triggerGreeting,
    triggerGreeting
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
