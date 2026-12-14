// coach-ui.js — Photorealistic 3-View Stage, Preloaded Instant Lip-Sync, & Unhurried Guided Poses
(function () {
  const CSS = `
    #coach-overlay {
      position: fixed;
      inset: 0;
      z-index: 9000;
      background: rgba(15, 23, 42, 0.56);
      backdrop-filter: blur(4px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 14px;
      box-sizing: border-box;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    }
    #coach-overlay.open {
      display: flex;
    }
    #coach-card {
      width: 100%;
      max-width: 600px;
      max-height: 92vh;
      background: #ffffff;
      border-radius: 20px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.34);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid rgba(243, 112, 33, 0.25);
    }
    #coach-header {
      background: linear-gradient(135deg, #f37021 0%, #e05a0c 100%);
      color: #ffffff;
      padding: 12px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-shrink: 0;
      z-index: 10;
    }
    #coach-header-title {
      display: flex;
      flex-direction: column;
    }
    #coach-header-title strong {
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.2px;
    }
    #coach-header-title span {
      font-size: 11.5px;
      opacity: 0.92;
    }
    #coach-header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .coach-hdr-btn {
      background: rgba(255, 255, 255, 0.2);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.35);
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.18s ease;
    }
    .coach-hdr-btn:hover {
      background: rgba(255, 255, 255, 0.32);
    }
    .coach-hdr-btn.active {
      background: #78be20;
      border-color: #78be20;
      color: #ffffff;
    }
    #coach-close-btn {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: none;
      background: rgba(255, 255, 255, 0.22);
      color: #fff;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    #coach-stage-wrap {
      position: relative;
      width: 100%;
      height: 280px;
      background: radial-gradient(circle at 50% 35%, #f8fafc 0%, #e2e8f0 100%);
      overflow: hidden;
      flex-shrink: 0;
      border-bottom: 3px solid transparent;
      transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, box-shadow 0.25s ease;
    }
    #coach-stage-wrap.view-full {
      height: 370px;
    }
    #coach-stage-wrap.is-speaking {
      border-bottom-color: #78be20;
      box-shadow: inset 0 -10px 24px rgba(120, 190, 32, 0.14);
    }
    @keyframes coachBreath {
      0%, 100% { transform: scale(1) translateY(0px); }
      50% { transform: scale(1.016) translateY(-2px); }
    }
    @keyframes coachSpeakSway {
      0%, 100% { transform: scale(1.01) translateY(0px) rotate(0deg); }
      35% { transform: scale(1.02) translateY(-1.5px) rotate(0.35deg); }
      70% { transform: scale(1.015) translateY(-0.5px) rotate(-0.3deg); }
    }
    .coach-media-layer {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: center center;
      pointer-events: none;
      user-select: none;
      transition: opacity 0.35s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      animation: coachBreath 6s ease-in-out infinite;
    }
    #coach-stage-wrap.is-speaking .coach-media-layer {
      animation: coachSpeakSway 3.2s ease-in-out infinite;
    }
    #coach-stage-wrap.view-closeup #coach-portrait-img,
    #coach-stage-wrap.view-closeup #coach-talk-video {
      object-fit: cover;
      object-position: center 18%;
    }
    #coach-talk-video {
      opacity: 0;
      z-index: 3;
      transition: opacity 0.22s ease;
    }
    #coach-talk-video.visible {
      opacity: 1;
    }
    #coach-pose-layer {
      opacity: 0;
      z-index: 4;
      transition: opacity 1.6s cubic-bezier(0.22, 1, 0.36, 1), transform 1.6s cubic-bezier(0.22, 1, 0.36, 1);
    }
    #coach-pose-layer.visible {
      opacity: 1;
    }
    #coach-pose-layer.mirrored {
      transform: scaleX(-1);
    }
    #coach-status-pill {
      position: absolute;
      top: 10px;
      left: 12px;
      z-index: 6;
      background: rgba(15, 23, 42, 0.72);
      color: #ffffff;
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      backdrop-filter: blur(4px);
    }
    .coach-eq {
      display: inline-flex;
      align-items: flex-end;
      gap: 2px;
      height: 11px;
    }
    .coach-eq i {
      display: block;
      width: 2.5px;
      height: 4px;
      background: #78be20;
      border-radius: 2px;
      transition: height 0.08s ease;
    }
    #coach-view-switcher {
      position: absolute;
      bottom: 10px;
      right: 12px;
      z-index: 6;
      display: inline-flex;
      background: rgba(15, 23, 42, 0.72);
      padding: 3px;
      border-radius: 999px;
      gap: 2px;
      backdrop-filter: blur(4px);
    }
    .coach-view-btn {
      border: none;
      background: transparent;
      color: rgba(255, 255, 255, 0.85);
      font-size: 11px;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .coach-view-btn.active {
      background: #f37021;
      color: #ffffff;
    }
    #coach-body {
      padding: 14px 16px 18px;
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
      font-size: 12.5px;
      font-weight: 700;
      color: #334155;
      margin: 0 0 8px 0;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    #coach-chat-log {
      max-height: 140px;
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
    #coach-chat-form {
      display: flex;
      gap: 6px;
    }
    #coach-chat-input {
      flex: 1;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 8px 11px;
      font-size: 13.5px;
      outline: none;
    }
    #coach-chat-input:focus {
      border-color: #f37021;
    }
    .coach-btn-primary {
      background: #f37021;
      color: #fff;
      border: none;
      border-radius: 10px;
      padding: 8px 13px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .coach-btn-secondary {
      background: #e2e8f0;
      color: #1e293b;
      border: none;
      border-radius: 10px;
      padding: 8px 11px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    #coach-routines-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 8px;
    }
    .coach-routine-item {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .coach-routine-item strong {
      display: block;
      font-size: 13.5px;
      color: #0f172a;
    }
    .coach-routine-item small {
      font-size: 11.5px;
      color: #64748b;
    }
    #coach-active-step-card {
      display: none;
      background: #fff7ed;
      border: 1.5px solid #fdba74;
      border-radius: 14px;
      padding: 12px;
    }
    #coach-active-step-card.active {
      display: block;
    }
    #coach-step-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    #coach-step-timer {
      font-size: 18px;
      font-weight: 800;
      color: #ea580c;
    }
    #coach-step-controls {
      display: flex;
      gap: 8px;
      margin-top: 10px;
    }
    #family-voice-picker-mount {
      display: none;
      margin-top: 8px;
    }
    #family-voice-picker-mount.open {
      display: block;
    }
    #coach-overlay.tv-mode #coach-card {
      max-width: 96vw;
      height: 94vh;
      max-height: 94vh;
    }
    #coach-overlay.tv-mode #coach-stage-wrap {
      height: 58vh;
    }
  `;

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

  let overlayEl = null;
  let stageEl = null;
  let portraitImgEl = null;
  let talkVideoEl = null;
  let poseImgEl = null;
  let statusTextEl = null;
  let eqBars = [];
  let currentView = 'jacket';
  let currentExpression = 'smile';
  let isSpeaking = false;
  let isListening = false;
  let halfSwitchTimer = null;
  let videoWatchdogTimer = null;
  let preloadedVideo = null;

  function injectStyles() {
    if (document.getElementById('coach-ui-styles')) return;
    const style = document.createElement('style');
    style.id = 'coach-ui-styles';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function preloadAssets() {
    const imgs = [
      ASSETS.jacket,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.full,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    imgs.forEach((src) => {
      const im = new Image();
      im.src = src;
    });

    if (!preloadedVideo) {
      preloadedVideo = document.createElement('video');
      preloadedVideo.src = ASSETS.talkVideo;
      preloadedVideo.muted = true;
      preloadedVideo.defaultMuted = true;
      preloadedVideo.playsInline = true;
      preloadedVideo.loop = true;
      preloadedVideo.preload = 'auto';
      try { preloadedVideo.load(); } catch (_) {}
    }
  }

  function getPortraitSrc() {
    if (currentView === 'full') return ASSETS.full;
    if (currentExpression === 'calm') return ASSETS.calm;
    if (currentExpression === 'listen' || isListening) return ASSETS.listen;
    return ASSETS.jacket;
  }

  function refreshPortrait() {
    if (!portraitImgEl) return;
    const target = getPortraitSrc();
    if (!portraitImgEl.src.endsWith(target)) {
      portraitImgEl.src = target;
    }
  }

  function ensureTalkVideoPlaying() {
    if (!talkVideoEl) return;
    talkVideoEl.muted = true;
    talkVideoEl.defaultMuted = true;
    talkVideoEl.playsInline = true;
    talkVideoEl.setAttribute('muted', '');
    talkVideoEl.setAttribute('playsinline', '');
    if (currentView !== 'full') {
      talkVideoEl.classList.add('visible');
    }
    if (talkVideoEl.paused) {
      const p = talkVideoEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    }
  }

  function stopTalkVideo() {
    if (!talkVideoEl) return;
    talkVideoEl.classList.remove('visible');
    try {
      talkVideoEl.pause();
    } catch (_) {}
  }

  function setSpeaking(active) {
    const next = Boolean(active);
    isSpeaking = next;
    if (stageEl) {
      stageEl.classList.toggle('is-speaking', next);
    }
    if (statusTextEl) {
      statusTextEl.textContent = next
        ? 'Coach Speaking...'
        : isListening
          ? 'Listening...'
          : 'Coach Ready';
    }
    if (next) {
      ensureTalkVideoPlaying();
      if (!videoWatchdogTimer) {
        videoWatchdogTimer = setInterval(() => {
          if (isSpeaking) ensureTalkVideoPlaying();
        }, 250);
      }
    } else {
      if (videoWatchdogTimer) {
        clearInterval(videoWatchdogTimer);
        videoWatchdogTimer = null;
      }
      stopTalkVideo();
      eqBars.forEach((b) => { b.style.height = '4px'; });
    }
  }

  function setAudioLevel(level) {
    const num = Math.max(0, Math.min(1, Number(level) || 0));
    if (num > 0.035 && !isSpeaking) {
      setSpeaking(true);
    }
    if (isSpeaking) {
      ensureTalkVideoPlaying();
      if (eqBars.length === 4) {
        const scales = [0.65, 1.0, 0.85, 0.55];
        eqBars.forEach((bar, idx) => {
          const h = Math.max(4, Math.round(4 + num * 11 * scales[idx]));
          bar.style.height = h + 'px';
        });
      }
    }
  }

  function setViewMode(mode) {
    const normalized = mode === 'meet' ? 'jacket' : mode;
    if (!['jacket', 'closeup', 'full'].includes(normalized)) return;
    currentView = normalized;
    if (stageEl) {
      stageEl.classList.remove('view-jacket', 'view-closeup', 'view-full');
      stageEl.classList.add('view-' + normalized);
    }
    document.querySelectorAll('.coach-view-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === normalized);
    });
    if (normalized === 'full') {
      stopTalkVideo();
    } else if (isSpeaking) {
      ensureTalkVideoPlaying();
    }
    refreshPortrait();
  }

  function setExpression(expr) {
    currentExpression = expr || 'smile';
    refreshPortrait();
  }

  function setListening(active) {
    isListening = Boolean(active);
    if (!isSpeaking && statusTextEl) {
      statusTextEl.textContent = isListening ? 'Listening...' : 'Coach Ready';
    }
    refreshPortrait();
  }

  function resolvePoseKey(stepText) {
    const t = String(stepText || '').toLowerCase();
    if (t.includes('squat') || t.includes('chair') || t.includes('knee') || t.includes('balance') || t.includes('calf')) {
      return 'squat';
    }
    if (t.includes('side') || t.includes('twist') || t.includes('neck') || t.includes('tilt')) {
      return 'sidebend';
    }
    if (t.includes('breath') || t.includes('inhale') || t.includes('exhale') || t.includes('calm') || t.includes('relax')) {
      return 'breathe';
    }
    return 'arms';
  }

  function onRoutineStep(stepObj) {
    if (halfSwitchTimer) {
      clearTimeout(halfSwitchTimer);
      halfSwitchTimer = null;
    }
    setViewMode('full');
    const title = (stepObj && (stepObj.title || stepObj.name || stepObj.cue || stepObj.text)) || '';
    const poseKey = resolvePoseKey(title);
    if (poseImgEl) {
      poseImgEl.classList.remove('mirrored');
      poseImgEl.src = ASSETS.poses[poseKey] || ASSETS.poses.arms;
      requestAnimationFrame(() => {
        poseImgEl.classList.add('visible');
      });
    }
    if (statusTextEl && title) {
      statusTextEl.textContent = 'Guiding: ' + title;
    }
    const durSec = Number(stepObj && (stepObj.duration || stepObj.seconds)) || 30;
    if (poseKey === 'sidebend' && durSec >= 12) {
      halfSwitchTimer = setTimeout(() => {
        if (poseImgEl && poseImgEl.classList.contains('visible')) {
          poseImgEl.classList.add('mirrored');
        }
      }, Math.round((durSec * 1000) / 2));
    }
  }

  function onRoutinePause() {
    if (statusTextEl) statusTextEl.textContent = 'Routine Paused';
  }

  function onRoutineComplete() {
    if (halfSwitchTimer) {
      clearTimeout(halfSwitchTimer);
      halfSwitchTimer = null;
    }
    if (poseImgEl) {
      poseImgEl.classList.remove('visible', 'mirrored');
    }
    setExpression('smile');
    setViewMode('jacket');
    if (statusTextEl) statusTextEl.textContent = 'Routine Complete!';
  }

  function setTvMode(enabled) {
    if (!overlayEl) return;
    const on = Boolean(enabled);
    overlayEl.classList.toggle('tv-mode', on);
    const tvBtn = document.getElementById('coach-tv-btn');
    if (tvBtn) tvBtn.classList.toggle('active', on);
    if (on) setViewMode('full');
  }

  function openDrawer() {
    init();
    if (overlayEl) overlayEl.classList.add('open');
    if (talkVideoEl) {
      try { talkVideoEl.load(); } catch (_) {}
    }
    refreshPortrait();
  }

  function closeDrawer() {
    if (overlayEl) overlayEl.classList.remove('open');
    stopTalkVideo();
  }

  function toggleDrawer() {
    if (!overlayEl || !overlayEl.classList.contains('open')) {
      openDrawer();
    } else {
      closeDrawer();
    }
  }

  function bindVoiceEvents() {
    if (window._coachUiVoiceBound) return;
    const bind = () => {
      if (!window.FamilyVoice) return false;
      window._coachUiVoiceBound = true;
      if (typeof window.FamilyVoice.addLevelListener === 'function') {
        window.FamilyVoice.addLevelListener((lvl) => setAudioLevel(lvl));
      }
      if (typeof window.FamilyVoice.addStateListener === 'function') {
        window.FamilyVoice.addStateListener((state) => {
          setSpeaking(state === 'speaking');
        });
      }
      return true;
    };
    if (!bind()) {
      const iv = setInterval(() => {
        if (bind()) clearInterval(iv);
      }, 250);
    }
  }

  function init() {
    if (overlayEl) return;
    injectStyles();
    preloadAssets();

    overlayEl = document.createElement('div');
    overlayEl.id = 'coach-overlay';
    overlayEl.innerHTML = `
      <div id="coach-card" role="dialog" aria-label="Wellness Coach">
        <div id="coach-header">
          <div id="coach-header-title">
            <strong>Wellness Coach</strong>
            <span>Guided Movement &amp; Gentle Check-Ins</span>
          </div>
          <div id="coach-header-actions">
            <button type="button" id="coach-tv-btn" class="coach-hdr-btn">TV View</button>
            <button type="button" id="coach-voice-toggle-btn" class="coach-hdr-btn">Voice &amp; Key</button>
            <button type="button" id="coach-close-btn" aria-label="Close">&times;</button>
          </div>
        </div>

        <div id="coach-stage-wrap" class="view-jacket">
          <div id="coach-status-pill">
            <span class="coach-eq"><i></i><i></i><i></i><i></i></span>
            <span id="coach-status-text">Coach Ready</span>
          </div>
          <img id="coach-portrait-img" class="coach-media-layer" src="${ASSETS.jacket}" alt="Wellness Coach" />
          <video id="coach-talk-video" class="coach-media-layer" src="${ASSETS.talkVideo}" muted playsinline loop preload="auto"></video>
          <img id="coach-pose-layer" class="coach-media-layer" src="${ASSETS.poses.arms}" alt="Exercise Pose" />
          <div id="coach-view-switcher">
            <button type="button" class="coach-view-btn active" data-view="jacket">Jacket</button>
            <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>
            <button type="button" class="coach-view-btn" data-view="full">Full Body</button>
          </div>
        </div>

        <div id="coach-body">
          <div id="family-voice-picker-mount"></div>

          <div id="coach-active-step-card">
            <div id="coach-step-header">
              <strong id="coach-step-title">Gentle Stretch</strong>
              <span id="coach-step-timer">0:30</span>
            </div>
            <p id="coach-step-desc" style="margin:0;font-size:13px;color:#475569;"></p>
            <div id="coach-step-controls">
              <button type="button" id="coach-step-pause" class="coach-btn-secondary">Pause</button>
              <button type="button" id="coach-step-next" class="coach-btn-secondary">Next</button>
              <button type="button" id="coach-step-done" class="coach-btn-primary">Done</button>
            </div>
          </div>

          <div class="coach-section-card">
            <h4 class="coach-section-title">Ask Coach or Log by Voice</h4>
            <div id="coach-chat-log"></div>
            <form id="coach-chat-form">
              <input type="text" id="coach-chat-input" placeholder="Ask a gentle wellness question..." />
              <button type="button" id="coach-mic-btn" class="coach-btn-secondary" title="Speak">🎤</button>
              <button type="submit" id="coach-send-btn" class="coach-btn-primary">Send</button>
            </form>
          </div>

          <div class="coach-section-card">
            <h4 class="coach-section-title">Guided Movement Routines</h4>
            <div id="coach-routines-grid"></div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlayEl);

    stageEl = document.getElementById('coach-stage-wrap');
    portraitImgEl = document.getElementById('coach-portrait-img');
    talkVideoEl = document.getElementById('coach-talk-video');
    poseImgEl = document.getElementById('coach-pose-layer');
    statusTextEl = document.getElementById('coach-status-text');
    eqBars = Array.from(overlayEl.querySelectorAll('.coach-eq i'));

    // Ensure video element properties are locked for immediate muted autoplay
    if (talkVideoEl) {
      talkVideoEl.muted = true;
      talkVideoEl.defaultMuted = true;
      talkVideoEl.playsInline = true;
      talkVideoEl.load();
    }

    document.getElementById('coach-close-btn').addEventListener('click', closeDrawer);
    overlayEl.addEventListener('click', (e) => {
      if (e.target === overlayEl) closeDrawer();
    });

    document.getElementById('coach-tv-btn').addEventListener('click', () => {
      setTvMode(!overlayEl.classList.contains('tv-mode'));
    });

    document.getElementById('coach-voice-toggle-btn').addEventListener('click', () => {
      const mount = document.getElementById('family-voice-picker-mount');
      if (!mount) return;
      mount.classList.toggle('open');
      if (mount.classList.contains('open') && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        window.FamilyVoice.renderPicker(mount);
      }
    });

    overlayEl.querySelectorAll('.coach-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => setViewMode(btn.dataset.view));
    });

    bindVoiceEvents();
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
    setSpeaking,
    setAudioLevel,
    setListening,
    setExpression,
    onRoutineStep,
    onRoutinePause,
    onRoutineComplete,
    setTvMode,
    greetOnOpen: () => {}
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      preloadAssets();
      init();
    });
  } else {
    preloadAssets();
    init();
  }
})();
