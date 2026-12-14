/* ==========================================================================
   coach-ui.js — Photorealistic Studio Coach Stage, 3 Views, Expressions & Lip Sync
   ========================================================================== */
(function () {
  'use strict';

  const ASSETS = {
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

  const VIEW_MODES = {
    jacket: {
      label: 'Jacket',
      scale: '1',
      origin: 'center 24%'
    },
    closeup: {
      label: 'Close-Up',
      scale: '1.52',
      origin: 'center 15%'
    },
    full: {
      label: 'Full Body',
      scale: '1',
      origin: 'center center'
    }
  };

  let state = {
    isOpen: false,
    viewMode: 'jacket',
    expression: 'smile', // 'smile' | 'listen' | 'calm'
    speaking: false,
    tvMode: false,
    activePose: null,
    activePoseLabel: '',
    poseTimer: null,
    silenceTimer: null,
    speechPollTimer: null,
    audioUnlocked: false,
    greetedOnce: false
  };

  let els = {};

  function injectStyles() {
    if (document.getElementById('coach-ui-styles')) return;
    const style = document.createElement('style');
    style.id = 'coach-ui-styles';
    style.textContent = `
      @keyframes coachBreathe {
        0%, 100% { transform: translateY(0px) scale(var(--coach-scale, 1)); }
        50% { transform: translateY(-2.5px) scale(calc(var(--coach-scale, 1) * 1.012)); }
      }
      @keyframes coachEqPulse {
        0%, 100% { height: 5px; }
        50% { height: 14px; }
      }
      #coach-drawer-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(4px);
        z-index: 9990;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      #coach-drawer-backdrop.open {
        display: flex;
      }
      #coach-drawer-card {
        width: 100%;
        max-width: 600px;
        max-height: 92vh;
        background: #ffffff;
        border-radius: 22px;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #coach-drawer-backdrop.tv-mode #coach-drawer-card {
        max-width: 960px;
        max-height: 96vh;
      }
      #coach-drawer-header {
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-shrink: 0;
      }
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: 255px;
        background: linear-gradient(180deg, #f4efe8 0%, #e7dfd5 100%);
        overflow: hidden;
        flex-shrink: 0;
        border-bottom: 1px solid #e2e8f0;
        transition: height 0.35s ease, box-shadow 0.25s ease;
      }
      #coach-stage-wrap.full-view {
        height: 365px;
      }
      #coach-drawer-backdrop.tv-mode #coach-stage-wrap {
        height: 460px;
      }
      #coach-stage-wrap.is-speaking {
        box-shadow: inset 0 0 0 3px #65a30d;
      }
      .coach-layer-img,
      #coach-talk-video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center center;
        transform-origin: var(--coach-origin, center 24%);
        transform: scale(var(--coach-scale, 1));
        transition: opacity 0.45s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: none;
        user-select: none;
      }
      .coach-layer-img.breathing {
        animation: coachBreathe 6.5s ease-in-out infinite;
      }
      #coach-talk-video {
        opacity: 0;
        z-index: 4;
      }
      #coach-talk-video.visible {
        opacity: 1;
      }
      #coach-photo-full-base {
        z-index: 2;
        opacity: 0;
      }
      #coach-photo-full-pose {
        z-index: 3;
        opacity: 0;
        transition: opacity 1.15s cubic-bezier(0.4, 0, 0.2, 1), transform 1.2s ease;
      }
      #coach-stage-status {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 10;
        background: rgba(15, 23, 42, 0.72);
        color: #f8fafc;
        font-size: 12px;
        font-weight: 600;
        padding: 5px 11px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        backdrop-filter: blur(4px);
      }
      .coach-eq-bars {
        display: none;
        align-items: center;
        gap: 2px;
        height: 14px;
      }
      #coach-stage-wrap.is-speaking .coach-eq-bars {
        display: inline-flex;
      }
      .coach-eq-bars span {
        display: block;
        width: 3px;
        height: 6px;
        background: #84cc16;
        border-radius: 2px;
        animation: coachEqPulse 0.55s ease-in-out infinite;
      }
      .coach-eq-bars span:nth-child(2) { animation-delay: 0.15s; }
      .coach-eq-bars span:nth-child(3) { animation-delay: 0.3s; }
      #coach-greet-pill {
        position: absolute;
        bottom: 48px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 12;
        background: linear-gradient(135deg, #f97316, #ea580c);
        color: #ffffff;
        border: 2px solid rgba(255, 255, 255, 0.85);
        border-radius: 999px;
        padding: 8px 18px;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 8px 22px rgba(234, 88, 12, 0.38);
        white-space: nowrap;
      }
      #coach-view-switcher {
        position: absolute;
        bottom: 10px;
        right: 12px;
        z-index: 11;
        display: inline-flex;
        background: rgba(15, 23, 42, 0.76);
        padding: 3px;
        border-radius: 999px;
        gap: 2px;
        backdrop-filter: blur(4px);
      }
      .coach-view-btn {
        border: none;
        background: transparent;
        color: #e2e8f0;
        font-size: 11.5px;
        font-weight: 700;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: background 0.2s ease, color 0.2s ease;
      }
      .coach-view-btn.active {
        background: #f97316;
        color: #ffffff;
      }
      #coach-drawer-scroll {
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        flex: 1;
      }
      .coach-card-box {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        padding: 14px;
      }
      .coach-routine-item {
        width: 100%;
        text-align: left;
        background: #fff7ed;
        border: 1px solid #fed7aa;
        border-radius: 14px;
        padding: 12px 14px;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        transition: transform 0.15s ease, background 0.15s ease;
      }
      .coach-routine-item:hover {
        background: #ffedd5;
      }
    `;
    document.head.appendChild(style);
  }

  function preloadAssets() {
    const list = [
      ASSETS.jacket,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.full,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    list.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  function buildDOM() {
    if (document.getElementById('coach-drawer-backdrop')) return;
    injectStyles();

    const backdrop = document.createElement('div');
    backdrop.id = 'coach-drawer-backdrop';
    backdrop.innerHTML = `
      <div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">
        <div id="coach-drawer-header">
          <div>
            <div style="font-size:17px;font-weight:800;line-height:1.2;">Wellness Coach</div>
            <div style="font-size:12px;opacity:0.92;">Guided Movement &amp; Gentle Check-Ins</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button id="coach-tv-btn" type="button" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;">TV View</button>
            <button id="coach-voice-toggle-btn" type="button" style="background:rgba(255,255,255,0.2);color:#fff;border:none;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;">Voice &amp; Key</button>
            <button id="coach-close-btn" type="button" aria-label="Close" style="background:rgba(255,255,255,0.22);color:#fff;border:none;border-radius:50%;width:30px;height:30px;font-size:16px;font-weight:700;cursor:pointer;">✕</button>
          </div>
        </div>

        <div id="coach-stage-wrap">
          <div id="coach-stage-status">
            <span class="coach-eq-bars"><span></span><span></span><span></span></span>
            <span id="coach-status-text">••• Coach Ready</span>
          </div>

          <img id="coach-photo-portrait" class="coach-layer-img breathing" src="${ASSETS.jacket}" alt="Wellness Coach" />
          <img id="coach-photo-full-base" class="coach-layer-img breathing" src="${ASSETS.full}" alt="Full Body Coach" />
          <img id="coach-photo-full-pose" class="coach-layer-img breathing" src="${ASSETS.full}" alt="Coach Exercise Pose" />
          <video id="coach-talk-video" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>

          <button id="coach-greet-pill" type="button">👋 Tap to Hear Greeting</button>

          <div id="coach-view-switcher" role="group" aria-label="Coach Camera View">
            <button type="button" class="coach-view-btn active" data-view="jacket">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>
        </div>

        <div id="coach-drawer-scroll">
          <div id="coach-voice-panel" class="coach-card-box" style="display:none;background:#f8fafc;">
            <div id="family-voice-picker-mount"></div>
          </div>

          <div id="coach-active-step-card" class="coach-card-box" style="display:none;background:#fff7ed;border-color:#fdba74;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span id="coach-step-title" style="font-weight:800;font-size:15px;color:#9a3412;">Step</span>
              <span id="coach-step-timer" style="font-weight:800;font-size:18px;color:#ea580c;">0:30</span>
            </div>
            <p id="coach-step-desc" style="margin:0 0 12px;font-size:13.5px;color:#431407;line-height:1.45;"></p>
            <div style="display:flex;gap:8px;">
              <button id="coach-step-pause" type="button" style="flex:1;padding:9px;border-radius:10px;border:1px solid #fb923c;background:#fff;color:#c2410c;font-weight:700;cursor:pointer;">Pause</button>
              <button id="coach-step-next" type="button" style="flex:1;padding:9px;border-radius:10px;border:none;background:#f97316;color:#fff;font-weight:700;cursor:pointer;">Next</button>
              <button id="coach-step-done" type="button" style="flex:1;padding:9px;border-radius:10px;border:none;background:#65a30d;color:#fff;font-weight:700;cursor:pointer;">Done</button>
            </div>
          </div>

          <div id="coach-chat-box" class="coach-card-box">
            <div style="font-weight:800;font-size:15px;color:#0f172a;margin-bottom:8px;">Ask Coach or Log by Voice</div>
            <div id="coach-chat-log" style="display:flex;flex-direction:column;gap:8px;max-height:170px;overflow-y:auto;margin-bottom:8px;"></div>
            <div style="display:flex;gap:8px;align-items:center;">
              <input id="coach-chat-input" type="text" placeholder="Ask about a stretch, energy, or check-in..." style="flex:1;padding:10px 12px;border:1px solid #cbd5e1;border-radius:12px;font-size:13.5px;" />
              <button id="coach-mic-btn" type="button" title="Speak" style="padding:10px 12px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;cursor:pointer;">🎤</button>
              <button id="coach-send-btn" type="button" style="padding:10px 16px;border:none;border-radius:12px;background:#f97316;color:#fff;font-weight:700;cursor:pointer;">Send</button>
            </div>
          </div>

          <div id="coach-routines-box" class="coach-card-box">
            <div style="font-weight:800;font-size:15px;color:#0f172a;margin-bottom:10px;">Guided Movement Routines</div>
            <div id="coach-routines-list" style="display:flex;flex-direction:column;gap:8px;"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    els = {
      backdrop,
      card: document.getElementById('coach-drawer-card'),
      stage: document.getElementById('coach-stage-wrap'),
      statusText: document.getElementById('coach-status-text'),
      portraitImg: document.getElementById('coach-photo-portrait'),
      fullBaseImg: document.getElementById('coach-photo-full-base'),
      fullPoseImg: document.getElementById('coach-photo-full-pose'),
      talkVideo: document.getElementById('coach-talk-video'),
      greetPill: document.getElementById('coach-greet-pill'),
      tvBtn: document.getElementById('coach-tv-btn'),
      voiceToggleBtn: document.getElementById('coach-voice-toggle-btn'),
      voicePanel: document.getElementById('coach-voice-panel'),
      closeBtn: document.getElementById('coach-close-btn'),
      chatInput: document.getElementById('coach-chat-input'),
      micBtn: document.getElementById('coach-mic-btn'),
      sendBtn: document.getElementById('coach-send-btn'),
      viewBtns: Array.from(backdrop.querySelectorAll('.coach-view-btn'))
    };

    if (els.talkVideo) {
      els.talkVideo.muted = true;
      els.talkVideo.playsInline = true;
      try { els.talkVideo.load(); } catch (_) {}
    }

    bindEvents();
  }

  function bindEvents() {
    els.closeBtn.addEventListener('click', () => api.close());
    els.backdrop.addEventListener('click', (e) => {
      if (e.target === els.backdrop) api.close();
    });

    els.tvBtn.addEventListener('click', () => api.setTvMode(!state.tvMode));

    els.voiceToggleBtn.addEventListener('click', () => {
      const isHidden = els.voicePanel.style.display === 'none';
      els.voicePanel.style.display = isHidden ? 'block' : 'none';
      if (isHidden && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        window.FamilyVoice.renderPicker('family-voice-picker-mount');
      }
    });

    els.viewBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        api.setViewMode(btn.getAttribute('data-view'));
      });
    });

    els.greetPill.addEventListener('click', () => {
      unlockAudioAndGreet();
    });

    els.chatInput.addEventListener('focus', () => {
      if (!state.speaking) api.setExpression('listen');
    });
    els.chatInput.addEventListener('blur', () => {
      if (!state.speaking && !state.activePose) api.setExpression('smile');
    });
    els.micBtn.addEventListener('click', () => {
      if (!state.speaking) api.setExpression('listen');
    });

    const firstGestureUnlock = () => {
      state.audioUnlocked = true;
      if (window.FamilyVoice && typeof window.FamilyVoice.resumeContext === 'function') {
        try { window.FamilyVoice.resumeContext(); } catch (_) {}
      }
      document.removeEventListener('pointerdown', firstGestureUnlock);
      document.removeEventListener('keydown', firstGestureUnlock);
    };
    document.addEventListener('pointerdown', firstGestureUnlock, { passive: true });
    document.addEventListener('keydown', firstGestureUnlock, { passive: true });
  }

  function unlockAudioAndGreet() {
    state.audioUnlocked = true;
    if (els.greetPill) els.greetPill.style.display = 'none';
    const greeting = 'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.';
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      api.setSpeaking(true);
      Promise.resolve(window.FamilyVoice.speak(greeting)).finally(() => {
        api.setSpeaking(false);
      });
    }
  }

  function applyStageVisuals() {
    if (!els.stage) return;
    const isFull = state.viewMode === 'full';
    const preset = VIEW_MODES[state.viewMode] || VIEW_MODES.jacket;

    els.stage.classList.toggle('full-view', isFull);
    els.stage.style.setProperty('--coach-scale', preset.scale);
    els.stage.style.setProperty('--coach-origin', preset.origin);

    els.viewBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-view') === state.viewMode);
    });

    // Portrait source based on expression
    let portraitSrc = ASSETS.jacket;
    if (state.expression === 'listen') portraitSrc = ASSETS.listen;
    else if (state.expression === 'calm') portraitSrc = ASSETS.calm;

    if (els.portraitImg.getAttribute('src') !== portraitSrc) {
      els.portraitImg.setAttribute('src', portraitSrc);
    }

    if (isFull) {
      els.portraitImg.style.opacity = '0';
      els.fullBaseImg.style.opacity = '1';
      if (state.activePose && ASSETS.poses[state.activePose]) {
        els.fullPoseImg.style.opacity = '1';
      } else {
        els.fullPoseImg.style.opacity = '0';
      }
    } else {
      els.portraitImg.style.opacity = '1';
      els.fullBaseImg.style.opacity = '0';
      els.fullPoseImg.style.opacity = '0';
    }

    updateTalkVideoVisibility();
  }

  function updateTalkVideoVisibility() {
    if (!els.talkVideo) return;
    const showVideo = state.speaking && state.viewMode !== 'full';

    if (showVideo) {
      els.talkVideo.muted = true;
      els.talkVideo.playsInline = true;
      els.talkVideo.classList.add('visible');
      if (els.talkVideo.paused) {
        const p = els.talkVideo.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } else {
      els.talkVideo.classList.remove('visible');
      if (!els.talkVideo.paused) {
        try {
          els.talkVideo.pause();
          els.talkVideo.currentTime = 0;
        } catch (_) {}
      }
    }
  }

  function hookFamilyVoice() {
    const attach = () => {
      const fv = window.FamilyVoice;
      if (!fv || fv.__coachUiHooked) return Boolean(fv);
      fv.__coachUiHooked = true;

      if (typeof fv.addLevelListener === 'function') {
        fv.addLevelListener((level) => {
          api.setAudioLevel(level);
        });
      }

      if (typeof fv.speak === 'function') {
        const origSpeak = fv.speak.bind(fv);
        fv.speak = function (...args) {
          if (els.greetPill) els.greetPill.style.display = 'none';
          api.setSpeaking(true);
          let res;
          try {
            res = origSpeak(...args);
          } catch (err) {
            api.setSpeaking(false);
            throw err;
          }
          if (res && typeof res.then === 'function') {
            return res.finally(() => {
              setTimeout(() => api.setSpeaking(false), 180);
            });
          }
          setTimeout(() => api.setSpeaking(false), 1800);
          return res;
        };
      }
      return true;
    };

    if (!attach()) {
      let tries = 0;
      const poll = setInterval(() => {
        tries += 1;
        if (attach() || tries > 30) clearInterval(poll);
      }, 250);
    }
  }

  function inferPoseFromStep(stepText) {
    const t = String(stepText || '').toLowerCase();
    if (/breath|inhale|exhale|calm|relax|chest|heart/.test(t)) return 'breathe';
    if (/squat|chair|knee|leg|calf|balance|stand|march|heel/.test(t)) return 'squat';
    if (/side|bend|twist|neck|tilt|waist|spine|torso/.test(t)) return 'sidebend';
    return 'arms';
  }

  const api = {
    init() {
      buildDOM();
      preloadAssets();
      hookFamilyVoice();
      applyStageVisuals();
      return api;
    },

    open() {
      buildDOM();
      state.isOpen = true;
      els.backdrop.classList.add('open');
      applyStageVisuals();
      return api;
    },

    openDrawer() {
      return api.open();
    },

    show() {
      return api.open();
    },

    close() {
      if (!els.backdrop) return api;
      state.isOpen = false;
      els.backdrop.classList.remove('open');
      api.setSpeaking(false);
      return api;
    },

    closeDrawer() {
      return api.close();
    },

    hide() {
      return api.close();
    },

    toggle() {
      return state.isOpen ? api.close() : api.open();
    },

    setViewMode(mode) {
      if (!VIEW_MODES[mode]) mode = 'jacket';
      state.viewMode = mode;
      applyStageVisuals();
      return api;
    },

    setExpression(expr) {
      state.expression = expr || 'smile';
      applyStageVisuals();
      return api;
    },

    setSpeaking(flag) {
      const next = Boolean(flag);
      state.speaking = next;
      if (els.stage) {
        els.stage.classList.toggle('is-speaking', next);
      }
      if (els.statusText) {
        if (next) {
          els.statusText.textContent = 'Coach Speaking...';
        } else if (state.activePoseLabel) {
          els.statusText.textContent = state.activePoseLabel;
        } else {
          els.statusText.textContent = '••• Coach Ready';
        }
      }
      updateTalkVideoVisibility();
      return api;
    },

    setAudioLevel(level) {
      const num = Number(level) || 0;
      if (num > 0.035) {
        clearTimeout(state.silenceTimer);
        if (!state.speaking) api.setSpeaking(true);
        state.silenceTimer = setTimeout(() => {
          const synthBusy = window.speechSynthesis && window.speechSynthesis.speaking;
          if (!synthBusy) api.setSpeaking(false);
        }, 380);
      }
      return api;
    },

    setListening(flag) {
      if (flag && !state.speaking) {
        api.setExpression('listen');
        if (els.statusText) els.statusText.textContent = 'Listening...';
      } else if (!state.speaking) {
        api.setExpression(state.activePose === 'breathe' ? 'calm' : 'smile');
        if (els.statusText) els.statusText.textContent = state.activePoseLabel || '••• Coach Ready';
      }
      return api;
    },

    setTvMode(flag) {
      state.tvMode = Boolean(flag);
      if (els.backdrop) els.backdrop.classList.toggle('tv-mode', state.tvMode);
      if (state.tvMode) api.setViewMode('full');
      return api;
    },

    onRoutineStep(stepInfo) {
      const title = (stepInfo && (stepInfo.name || stepInfo.title)) || 'Guided Stretch';
      const desc = (stepInfo && (stepInfo.desc || stepInfo.instruction || stepInfo.cue)) || '';
      const duration = Number(stepInfo && stepInfo.duration) || 30;
      const poseKey = inferPoseFromStep(title + ' ' + desc);

      clearTimeout(state.poseTimer);
      state.activePose = poseKey;
      state.activePoseLabel = 'Guiding: ' + title;
      state.viewMode = 'full';
      state.expression = poseKey === 'breathe' ? 'calm' : 'smile';

      if (els.fullPoseImg && ASSETS.poses[poseKey]) {
        els.fullPoseImg.style.transform = 'scale(1)';
        els.fullPoseImg.setAttribute('src', ASSETS.poses[poseKey]);
      }

      // Single gentle halfway side-mirror for two-sided stretches
      if (poseKey === 'sidebend') {
        state.poseTimer = setTimeout(() => {
          if (els.fullPoseImg && state.activePose === 'sidebend') {
            els.fullPoseImg.style.transform = 'scaleX(-1)';
          }
        }, Math.max(4000, Math.round((duration * 1000) / 2)));
      }

      applyStageVisuals();
      if (!state.speaking && els.statusText) {
        els.statusText.textContent = state.activePoseLabel;
      }
      return api;
    },

    onRoutinePause() {
      clearTimeout(state.poseTimer);
      if (els.statusText) els.statusText.textContent = 'Paused — Take Your Time';
      return api;
    },

    onRoutineComplete() {
      clearTimeout(state.poseTimer);
      state.activePose = null;
      state.activePoseLabel = '';
      state.expression = 'smile';
      if (els.fullPoseImg) els.fullPoseImg.style.transform = 'scale(1)';
      if (!state.tvMode) state.viewMode = 'jacket';
      applyStageVisuals();
      if (!state.speaking && els.statusText) {
        els.statusText.textContent = 'Wonderful Job! Routine Complete';
      }
      return api;
    },

    greetOnOpen() {
      api.open();
      if (state.audioUnlocked && !state.greetedOnce) {
        state.greetedOnce = true;
        unlockAudioAndGreet();
      }
      return api;
    }
  };

  window.CoachUI = api;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => api.init());
  } else {
    api.init();
  }
})();
