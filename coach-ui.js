/* coach-ui.js — Photorealistic Studio Coach UI + Full Routine, Q&A & Voice Mounts */
(function () {
  'use strict';

  const ASSETS = {
    portrait: 'coach-avatar-hd.png',
    fallbackPortrait: 'coach-avatar.png',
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

  const GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  const state = {
    isOpen: false,
    tvMode: false,
    viewMode: 'meet', // 'meet' (Jacket), 'closeup' (Close-Up), 'full' (Full Body)
    speaking: false,
    listening: false,
    expression: 'smile',
    activePoseKey: null,
    poseMirrored: false,
    halfwayTimer: null,
    silenceTimer: null,
    greetingDismissed: false,
    mounted: false
  };

  let styleEl = null;
  let overlayEl = null;
  let cardEl = null;
  let stageEl = null;
  let mainImgEl = null;
  let poseImgEl = null;
  let talkVideoEl = null;
  let statusPillEl = null;
  let poseBadgeEl = null;
  let greetBtnEl = null;
  let tvBtnEl = null;
  let voiceToggleBtnEl = null;
  let voicePanelEl = null;
  let viewBtns = {};

  function injectStyles() {
    if (styleEl || document.getElementById('coach-ui-styles')) return;
    styleEl = document.createElement('style');
    styleEl.id = 'coach-ui-styles';
    styleEl.textContent = `
      #coach-drawer-overlay {
        position: fixed;
        inset: 0;
        background: rgba(18, 22, 26, 0.56);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        z-index: 9990;
        display: none;
        align-items: flex-start;
        justify-content: center;
        overflow-y: auto;
        padding: 18px 12px 48px;
      }
      #coach-drawer-overlay.is-open {
        display: flex;
      }
      #coach-drawer-overlay.is-tv {
        padding: 0;
        background: #11161a;
      }
      #coach-drawer-card {
        width: 100%;
        max-width: 620px;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 22px 60px rgba(0, 0, 0, 0.28);
        overflow: hidden;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1f2933;
        position: relative;
      }
      #coach-drawer-overlay.is-tv #coach-drawer-card {
        max-width: 100%;
        min-height: 100vh;
        border-radius: 0;
      }
      .coach-header {
        background: linear-gradient(135deg, #f37021 0%, #e05a10 100%);
        color: #ffffff;
        padding: 14px 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        position: sticky;
        top: 0;
        z-index: 20;
      }
      .coach-header-title h2 {
        margin: 0;
        font-size: 18px;
        font-weight: 700;
        line-height: 1.2;
      }
      .coach-header-title p {
        margin: 2px 0 0;
        font-size: 12px;
        opacity: 0.92;
      }
      .coach-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .coach-hdr-btn {
        border: none;
        border-radius: 999px;
        padding: 7px 13px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        transition: transform 0.14s ease, filter 0.14s ease, background 0.14s ease;
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
        white-space: nowrap;
      }
      .coach-hdr-btn:hover {
        filter: brightness(1.06);
      }
      .coach-hdr-btn:active {
        transform: scale(0.96);
      }
      /* Clean, crisp TV View active state (no muddy green) */
      #coach-tv-btn.is-active {
        background: #ffffff;
        color: #d9530f;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
      }
      #coach-voice-toggle-btn.is-active {
        background: #ffffff;
        color: #1f2933;
      }
      #coach-close-btn {
        width: 32px;
        height: 32px;
        padding: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        background: rgba(255, 255, 255, 0.24);
      }
      /* Warm studio-matched backdrop so sidebars blend seamlessly */
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 290px;
        background: radial-gradient(circle at 50% 42%, #f4f1ec 0%, #e5e0d8 68%, #dad4cb 100%);
        overflow: hidden;
        user-select: none;
        border-bottom: 1px solid #e6e2da;
        transition: height 0.28s ease;
      }
      #coach-drawer-overlay.is-tv #coach-stage-wrap {
        height: 56vh;
        min-height: 380px;
      }
      #coach-stage-wrap.is-speaking {
        box-shadow: inset 0 0 0 3px #78be20;
      }
      .coach-stage-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        pointer-events: none;
        will-change: transform, opacity;
      }
      #coach-photo-main {
        z-index: 2;
        opacity: 1;
        transition: opacity 0.45s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
      }
      #coach-photo-pose {
        z-index: 3;
        opacity: 0;
        transition: opacity 0.9s ease-in-out, transform 0.9s ease-in-out;
      }
      #coach-photo-pose.is-visible {
        opacity: 1;
      }
      #coach-talk-video {
        z-index: 4;
        opacity: 0;
        transition: opacity 0.22s ease;
      }
      #coach-talk-video.is-visible {
        opacity: 1;
      }
      @keyframes coachGentleBreathe {
        0%, 100% { transform: scale(var(--coach-scale, 1)) translate(0px, var(--coach-y, 0px)); }
        50% { transform: scale(calc(var(--coach-scale, 1) * 1.012)) translate(0px, calc(var(--coach-y, 0px) - 2px)); }
      }
      #coach-photo-main.is-breathing {
        animation: coachGentleBreathe 6.5s ease-in-out infinite;
      }
      .coach-status-pill {
        position: absolute;
        top: 12px;
        left: 12px;
        z-index: 10;
        background: rgba(24, 32, 38, 0.78);
        color: #ffffff;
        font-size: 11px;
        font-weight: 600;
        padding: 5px 11px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        backdrop-filter: blur(4px);
      }
      .coach-status-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #78be20;
      }
      .coach-pose-badge {
        position: absolute;
        top: 44px;
        left: 12px;
        z-index: 10;
        background: rgba(243, 112, 33, 0.92);
        color: #ffffff;
        font-size: 11px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 999px;
        display: none;
      }
      .coach-pose-badge.is-visible {
        display: inline-block;
      }
      #coach-greet-pill {
        position: absolute;
        bottom: 14px;
        left: 14px;
        z-index: 12;
        background: #ffffff;
        color: #1f2933;
        border: 2px solid #78be20;
        border-radius: 999px;
        padding: 8px 14px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: transform 0.15s ease, opacity 0.2s ease;
      }
      #coach-greet-pill:hover {
        transform: translateY(-1px);
      }
      #coach-greet-pill.is-hidden {
        display: none;
      }
      .coach-view-switcher {
        position: absolute;
        bottom: 12px;
        right: 12px;
        z-index: 12;
        display: inline-flex;
        background: rgba(24, 32, 38, 0.8);
        padding: 3px;
        border-radius: 999px;
        gap: 2px;
        backdrop-filter: blur(4px);
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #e5e7eb;
        font-size: 11px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }
      .coach-view-btn.is-active {
        background: #f37021;
        color: #ffffff;
      }
      #coach-body {
        padding: 16px 18px 22px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        background: #ffffff;
      }
      #coach-voice-panel {
        display: none;
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
        padding: 12px 14px;
      }
      #coach-voice-panel.is-open {
        display: block;
      }
      .coach-voice-panel-hdr {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
        font-size: 13px;
        font-weight: 700;
        color: #1f2933;
      }
      .coach-section-label {
        font-size: 13px;
        font-weight: 700;
        color: #374151;
        margin: 0 0 8px;
      }
      .coach-ask-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      #coach-ask-input {
        flex: 1;
        border: 1.5px solid #d1d5db;
        border-radius: 12px;
        padding: 10px 13px;
        font-size: 14px;
        outline: none;
        color: #111827;
        background: #ffffff;
      }
      #coach-ask-input:focus {
        border-color: #f37021;
      }
      #coach-ask-mic {
        border: 1.5px solid #d1d5db;
        background: #ffffff;
        border-radius: 12px;
        width: 40px;
        height: 40px;
        cursor: pointer;
        font-size: 16px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      #coach-ask-mic.is-listening {
        border-color: #dc2626;
        background: #fef2f2;
      }
      #coach-ask-send {
        border: none;
        background: #f37021;
        color: #ffffff;
        font-weight: 700;
        font-size: 14px;
        padding: 10px 16px;
        border-radius: 12px;
        cursor: pointer;
      }
      #coach-reply-box {
        display: none;
        margin-top: 10px;
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 12px;
        padding: 11px 13px;
        font-size: 14px;
        line-height: 1.45;
        color: #1f2933;
      }
      #coach-reply-box.is-visible {
        display: block;
      }
      #coach-active-step-card {
        display: none;
        background: #f0fdf4;
        border: 1.5px solid #86efac;
        border-radius: 14px;
        padding: 13px 15px;
      }
      #coach-active-step-card.is-visible {
        display: block;
      }
      .coach-step-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }
      #coach-step-title {
        font-size: 15px;
        font-weight: 800;
        color: #14532d;
      }
      #coach-step-timer {
        font-size: 15px;
        font-weight: 800;
        color: #15803d;
        background: #dcfce7;
        padding: 3px 10px;
        border-radius: 999px;
      }
      #coach-step-desc {
        font-size: 13.5px;
        color: #1f2937;
        margin: 0 0 10px;
        line-height: 1.45;
      }
      .coach-step-controls {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .coach-step-btn {
        border: none;
        border-radius: 10px;
        padding: 8px 13px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        background: #e5e7eb;
        color: #1f2937;
      }
      #coach-step-done {
        background: #16a34a;
        color: #ffffff;
      }
      #coach-routines-list {
        display: grid;
        grid-template-columns: 1fr;
        gap: 9px;
      }
      .coach-routine-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: #f9fafb;
        border: 1.5px solid #e5e7eb;
        border-radius: 14px;
        padding: 11px 14px;
        text-align: left;
        cursor: pointer;
        transition: border-color 0.15s ease, background 0.15s ease;
      }
      .coach-routine-card:hover {
        border-color: #f37021;
        background: #fffaf5;
      }
      .coach-routine-info h4 {
        margin: 0;
        font-size: 14px;
        font-weight: 700;
        color: #111827;
      }
      .coach-routine-info p {
        margin: 2px 0 0;
        font-size: 12px;
        color: #6b7280;
      }
      .coach-routine-start {
        background: #f37021;
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        padding: 6px 12px;
        border-radius: 999px;
        white-space: nowrap;
      }
    `;
    document.head.appendChild(styleEl);
  }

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
    urls.forEach(function (src) {
      const img = new Image();
      img.src = src;
    });
  }

  function buildDOM() {
    if (overlayEl && document.body.contains(overlayEl)) return;

    overlayEl = document.getElementById('coach-drawer-overlay');
    if (!overlayEl) {
      overlayEl = document.createElement('div');
      overlayEl.id = 'coach-drawer-overlay';
      document.body.appendChild(overlayEl);
    }

    overlayEl.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-modal="true" aria-label="Wellness Coach">
        <div class="coach-header">
          <div class="coach-header-title">
            <h2>Wellness Coach</h2>
            <p>Guided Movement &amp; Gentle Check-Ins</p>
          </div>
          <div class="coach-header-actions">
            <button type="button" id="coach-tv-btn" class="coach-hdr-btn">TV View</button>
            <button type="button" id="coach-voice-toggle-btn" class="coach-hdr-btn">Voice &amp; Key</button>
            <button type="button" id="coach-close-btn" class="coach-hdr-btn" aria-label="Close">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap">
          <div id="coach-status-pill" class="coach-status-pill">
            <span class="coach-status-dot"></span>
            <span id="coach-status-text">Coach Ready</span>
          </div>
          <div id="coach-pose-badge" class="coach-pose-badge"></div>

          <img id="coach-photo-main" class="coach-stage-layer is-breathing" src="${ASSETS.portrait}" alt="Wellness Coach" />
          <img id="coach-photo-pose" class="coach-stage-layer" src="${ASSETS.full}" alt="Exercise Demonstration" />
          <video id="coach-talk-video" class="coach-stage-layer" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>

          <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>

          <div class="coach-view-switcher" role="group" aria-label="Camera View">
            <button type="button" class="coach-view-btn is-active" data-view="meet">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>
        </div>

        <div id="coach-body">
          <div id="coach-voice-panel">
            <div class="coach-voice-panel-hdr">
              <span>Voice &amp; AI Key Setup</span>
              <button type="button" id="coach-voice-hide-btn" style="border:none;background:none;color:#6b7280;font-weight:700;cursor:pointer;">Hide ▲</button>
            </div>
            <div id="family-voice-picker-mount"></div>
            <div id="family-voice-picker"></div>
            <div id="coach-fallback-keys" style="margin-top:10px;"></div>
          </div>

          <div>
            <div class="coach-section-label">Ask Coach or Log by Voice</div>
            <div class="coach-ask-row">
              <input type="text" id="coach-ask-input" placeholder="Ask a wellness question or say how you feel..." autocomplete="off" />
              <button type="button" id="coach-ask-mic" title="Speak">🎤</button>
              <button type="button" id="coach-ask-send">Send</button>
            </div>
            <div id="coach-reply-box"></div>
          </div>

          <div id="coach-active-step-card">
            <div class="coach-step-top">
              <span id="coach-step-title">Step</span>
              <span id="coach-step-timer">0:30</span>
            </div>
            <p id="coach-step-desc"></p>
            <div class="coach-step-controls">
              <button type="button" id="coach-step-pause" class="coach-step-btn">Pause</button>
              <button type="button" id="coach-step-next" class="coach-step-btn">Next</button>
              <button type="button" id="coach-step-done" class="coach-step-btn">Done</button>
            </div>
          </div>

          <div>
            <div class="coach-section-label">Guided Movement Routines</div>
            <div id="coach-routines-list"></div>
          </div>
        </div>
      </div>
    `;

    cardEl = document.getElementById('coach-drawer-card');
    stageEl = document.getElementById('coach-stage-wrap');
    mainImgEl = document.getElementById('coach-photo-main');
    poseImgEl = document.getElementById('coach-photo-pose');
    talkVideoEl = document.getElementById('coach-talk-video');
    statusPillEl = document.getElementById('coach-status-text');
    poseBadgeEl = document.getElementById('coach-pose-badge');
    greetBtnEl = document.getElementById('coach-greet-pill');
    tvBtnEl = document.getElementById('coach-tv-btn');
    voiceToggleBtnEl = document.getElementById('coach-voice-toggle-btn');
    voicePanelEl = document.getElementById('coach-voice-panel');

    mainImgEl.onerror = function () {
      if (!mainImgEl.src.endsWith(ASSETS.fallbackPortrait)) {
        mainImgEl.src = ASSETS.fallbackPortrait;
      }
    };

    if (talkVideoEl) {
      talkVideoEl.muted = true;
      talkVideoEl.playsInline = true;
    }

    // Prevent clicks inside card from bubbling out to backdrop/document listeners
    cardEl.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    overlayEl.addEventListener('click', function (e) {
      if (e.target === overlayEl) {
        close();
      }
    });

    document.getElementById('coach-close-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      close();
    });

    tvBtnEl.addEventListener('click', function (e) {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    voiceToggleBtnEl.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleVoicePanel();
    });

    document.getElementById('coach-voice-hide-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      toggleVoicePanel(false);
    });

    greetBtnEl.addEventListener('click', function (e) {
      e.stopPropagation();
      state.greetingDismissed = true;
      greetBtnEl.classList.add('is-hidden');
      greetOnOpen(true);
    });

    viewBtns = {};
    overlayEl.querySelectorAll('.coach-view-btn').forEach(function (btn) {
      const mode = btn.getAttribute('data-view');
      viewBtns[mode] = btn;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setViewMode(mode);
      });
    });

    // Mount FamilyVoice picker if available
    if (window.FamilyVoice && typeof window.FamilyVoice.mountPicker === 'function') {
      const mountTarget = document.getElementById('family-voice-picker-mount') || document.getElementById('family-voice-picker');
      if (mountTarget) {
        try {
          window.FamilyVoice.mountPicker(mountTarget);
        } catch (err) {
          console.warn('Voice picker mount warning:', err);
        }
      }
    }

    state.mounted = true;
    applyVisualState();
  }

  function toggleVoicePanel(forceState) {
    if (!voicePanelEl) return;
    const next = typeof forceState === 'boolean' ? forceState : !voicePanelEl.classList.contains('is-open');
    voicePanelEl.classList.toggle('is-open', next);
    if (voiceToggleBtnEl) {
      voiceToggleBtnEl.classList.toggle('is-active', next);
    }
    if (next && window.FamilyVoice && typeof window.FamilyVoice.mountPicker === 'function') {
      const mountTarget = document.getElementById('family-voice-picker-mount');
      if (mountTarget && !mountTarget.hasChildNodes()) {
        try { window.FamilyVoice.mountPicker(mountTarget); } catch (_) {}
      }
    }
  }

  function applyVisualState() {
    if (!mainImgEl || !stageEl) return;

    Object.keys(viewBtns).forEach(function (k) {
      viewBtns[k].classList.toggle('is-active', k === state.viewMode);
    });

    let targetSrc = ASSETS.portrait;
    let scale = 1;
    let translateY = '0px';

    if (state.viewMode === 'full') {
      targetSrc = ASSETS.full;
      scale = 1;
      translateY = '0px';
    } else if (state.viewMode === 'closeup') {
      targetSrc = state.listening ? ASSETS.listen : (state.expression === 'calm' ? ASSETS.calm : ASSETS.portrait);
      scale = 1.66;
      translateY = '15%';
    } else {
      // 'meet' (Jacket view)
      targetSrc = state.listening ? ASSETS.listen : (state.expression === 'calm' ? ASSETS.calm : ASSETS.portrait);
      scale = 1;
      translateY = '0px';
    }

    if (!mainImgEl.src.endsWith(targetSrc)) {
      mainImgEl.src = targetSrc;
    }

    mainImgEl.style.setProperty('--coach-scale', String(scale));
    mainImgEl.style.setProperty('--coach-y', translateY);
    mainImgEl.style.transform = `scale(${scale}) translateY(${translateY})`;

    // Pose layer (only visible in full body view when a pose is active)
    if (poseImgEl) {
      if (state.viewMode === 'full' && state.activePoseKey && ASSETS.poses[state.activePoseKey]) {
        const poseSrc = ASSETS.poses[state.activePoseKey];
        if (!poseImgEl.src.endsWith(poseSrc)) {
          poseImgEl.src = poseSrc;
        }
        poseImgEl.style.transform = state.poseMirrored ? 'scaleX(-1)' : 'scaleX(1)';
        poseImgEl.classList.add('is-visible');
      } else {
        poseImgEl.classList.remove('is-visible');
      }
    }

    // Talk video layer (used in Jacket / Close-Up while speaking)
    if (talkVideoEl) {
      const showVideo = state.speaking && state.viewMode !== 'full';
      if (showVideo) {
        talkVideoEl.style.transform = `scale(${scale}) translateY(${translateY})`;
        talkVideoEl.muted = true;
        talkVideoEl.playbackRate = 1.0;
        talkVideoEl.classList.add('is-visible');
        if (talkVideoEl.paused) {
          talkVideoEl.play().catch(function () {});
        }
      } else {
        talkVideoEl.classList.remove('is-visible');
        if (!talkVideoEl.paused) {
          talkVideoEl.pause();
        }
      }
    }

    stageEl.classList.toggle('is-speaking', state.speaking);
    if (statusPillEl) {
      if (state.speaking) {
        statusPillEl.textContent = 'Coach Speaking...';
      } else if (state.listening) {
        statusPillEl.textContent = 'Listening...';
      } else if (state.activePoseKey) {
        statusPillEl.textContent = 'Following Routine';
      } else {
        statusPillEl.textContent = 'Coach Ready';
      }
    }
  }

  function setViewMode(mode) {
    if (!['meet', 'closeup', 'full'].includes(mode)) return;
    state.viewMode = mode;
    applyVisualState();
  }

  function setTvMode(enabled) {
    state.tvMode = !!enabled;
    if (overlayEl) overlayEl.classList.toggle('is-tv', state.tvMode);
    if (tvBtnEl) tvBtnEl.classList.toggle('is-active', state.tvMode);
    if (state.tvMode) {
      setViewMode('full');
    } else {
      applyVisualState();
    }
  }

  function setSpeaking(isSpeaking) {
    state.speaking = !!isSpeaking;
    if (state.silenceTimer) {
      clearTimeout(state.silenceTimer);
      state.silenceTimer = null;
    }
    applyVisualState();
  }

  function setAudioLevel(level) {
    const lvl = Number(level) || 0;
    if (lvl > 0.035) {
      if (!state.speaking) {
        state.speaking = true;
        applyVisualState();
      }
      if (state.silenceTimer) clearTimeout(state.silenceTimer);
      state.silenceTimer = setTimeout(function () {
        state.speaking = false;
        applyVisualState();
      }, 360);
    }
  }

  function setListening(isListening) {
    state.listening = !!isListening;
    const micBtn = document.getElementById('coach-ask-mic');
    if (micBtn) micBtn.classList.toggle('is-listening', state.listening);
    applyVisualState();
  }

  function setExpression(expr) {
    state.expression = expr || 'smile';
    applyVisualState();
  }

  function inferPoseFromText(text) {
    const t = String(text || '').toLowerCase();
    if (/(squat|chair|knee|leg|balance|march|calf|heel|ankle)/.test(t)) return 'squat';
    if (/(side|bend|twist|neck|tilt|lean|waist|spine)/.test(t)) return 'sidebend';
    if (/(breath|inhale|exhale|calm|relax|chest|heart|rest)/.test(t)) return 'breathe';
    if (/(arm|shoulder|reach|overhead|wrist|upper|stretch)/.test(t)) return 'arms';
    return 'arms';
  }

  function isTwoSidedStep(text) {
    return /(side|twist|neck|tilt|left|right)/.test(String(text || '').toLowerCase());
  }

  function onRoutineStep(stepInfo) {
    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
    const title = (stepInfo && (stepInfo.title || stepInfo.name)) || '';
    const desc = (stepInfo && (stepInfo.instruction || stepInfo.desc || stepInfo.text)) || '';
    const duration = Number(stepInfo && stepInfo.duration) || 30;
    const combined = `${title} ${desc}`;

    state.activePoseKey = inferPoseFromText(combined);
    state.poseMirrored = false;
    state.expression = state.activePoseKey === 'breathe' ? 'calm' : 'smile';

    if (poseBadgeEl) {
      poseBadgeEl.textContent = title ? `Form Guide: ${title}` : 'Form Guide';
      poseBadgeEl.classList.add('is-visible');
    }

    setViewMode('full');

    if (isTwoSidedStep(combined) && duration >= 12) {
      state.halfwayTimer = setTimeout(function () {
        state.poseMirrored = true;
        applyVisualState();
      }, Math.round((duration * 1000) / 2));
    }
  }

  function onRoutinePause() {
    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
    applyVisualState();
  }

  function onRoutineComplete() {
    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
    state.activePoseKey = null;
    state.poseMirrored = false;
    state.expression = 'smile';
    if (poseBadgeEl) poseBadgeEl.classList.remove('is-visible');
    if (!state.tvMode) {
      setViewMode('meet');
    } else {
      applyVisualState();
    }
  }

  function greetOnOpen(userInitiated) {
    if (!userInitiated) return;
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      setSpeaking(true);
      Promise.resolve(window.FamilyVoice.speak(GREETING_TEXT))
        .catch(function () {})
        .finally(function () {
          setSpeaking(false);
        });
    }
  }

  function open() {
    injectStyles();
    buildDOM();
    state.isOpen = true;
    overlayEl.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    if (greetBtnEl && !state.greetingDismissed) {
      greetBtnEl.classList.remove('is-hidden');
    }
    applyVisualState();
  }

  function close() {
    state.isOpen = false;
    if (overlayEl) overlayEl.classList.remove('is-open');
    document.body.style.overflow = '';
    setSpeaking(false);
  }

  function toggle() {
    if (state.isOpen) close();
    else open();
  }

  function init() {
    injectStyles();
    preloadAssets();
    buildDOM();
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(setAudioLevel);
    }
  }

  window.CoachUI = {
    init: init,
    open: open,
    openDrawer: open,
    show: open,
    close: close,
    closeDrawer: close,
    hide: close,
    toggle: toggle,
    setViewMode: setViewMode,
    setTvMode: setTvMode,
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    setListening: setListening,
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    greetOnOpen: greetOnOpen,
    toggleVoicePanel: toggleVoicePanel
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
