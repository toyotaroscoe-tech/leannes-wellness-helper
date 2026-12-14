(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let tvMode = false;
  let voiceOpen = false;
  let wakeWordActive = false;
  let levelListenerBound = false;
  let currentViewPreset = 'meet';
  let isTalkingNow = false;
  let stopTalkingTimer = null;
  let poseCycleTimer = null;
  let activePoseKey = 'idle';
  let activeStepRunning = false;
  let posePhase = 0;

  const VIEW_ORDER = ['meet', 'closeup', 'full'];

  const POSE_SOURCES = {
    idle: './coach-full.png',
    stretch: './coach-pose-arms.png',
    shoulder: './coach-pose-arms.png',
    wallpush: './coach-pose-arms.png',
    sidebend: './coach-pose-sidebend.png',
    twist: './coach-pose-sidebend.png',
    neck: './coach-pose-sidebend.png',
    squat: './coach-pose-squat.png',
    march: './coach-pose-squat.png',
    calfraise: './coach-pose-squat.png',
    hiprelease: './coach-pose-squat.png',
    breathe: './coach-pose-breathe.png',
    catcow: './coach-pose-breathe.png'
  };

  const POSE_LABELS = {
    idle: 'Ready Stance',
    stretch: 'Overhead Arm Reach',
    shoulder: 'Shoulder & Arm Reach',
    wallpush: 'Chest & Arm Opener',
    sidebend: 'Gentle Side Bend',
    twist: 'Spinal & Torso Twist',
    neck: 'Gentle Neck Tilt',
    squat: 'Low-Impact Squat',
    march: 'Knee Lift & Squat',
    calfraise: 'Heel & Toe Raise',
    hiprelease: 'Hip & Back Stretch',
    breathe: 'Deep Calming Breath',
    catcow: 'Spine & Breath Flow'
  };

  function preloadPoseImages() {
    const urls = [
      './coach-avatar-hd.png',
      './coach-full.png',
      './coach-pose-arms.png',
      './coach-pose-sidebend.png',
      './coach-pose-squat.png',
      './coach-pose-breathe.png'
    ];
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  function injectStyles() {
    if (document.getElementById('wellness-coach-styles')) return;
    const style = document.createElement('style');
    style.id = 'wellness-coach-styles';
    style.textContent = `
      #coach-fab-wrap {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 9990;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #coach-fab-btn {
        background: linear-gradient(135deg, #F37021, #FF8E47);
        color: #FFFFFF;
        border: none;
        border-radius: 999px;
        padding: 12px 18px;
        font-weight: 800;
        font-size: 0.95rem;
        box-shadow: 0 8px 22px rgba(243, 112, 33, 0.35);
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      #coach-fab-btn.listening {
        box-shadow: 0 0 0 6px rgba(120, 190, 32, 0.35);
      }
      #coach-drawer {
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: rgba(15, 23, 42, 0.65);
        backdrop-filter: blur(4px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 12px;
      }
      #coach-drawer.open { display: flex; }
      #coach-card {
        background: #FFFDFB;
        color: #1E293B;
        width: 100%;
        max-width: 560px;
        max-height: 92vh;
        border-radius: 24px;
        overflow-y: auto;
        box-shadow: 0 24px 60px rgba(0,0,0,0.28);
        border: 2px solid #FDBA74;
        display: flex;
        flex-direction: column;
      }
      #coach-drawer.tv-mode #coach-card {
        max-width: 960px;
        max-height: 96vh;
      }
      .coach-header {
        background: linear-gradient(135deg, #F37021, #FB923C);
        color: #FFFFFF;
        padding: 14px 18px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        position: sticky;
        top: 0;
        z-index: 30;
      }
      .coach-header h2 {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 800;
      }
      .coach-top-actions {
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .coach-pill-btn {
        background: rgba(255,255,255,0.22);
        color: #FFFFFF;
        border: 1px solid rgba(255,255,255,0.4);
        border-radius: 999px;
        padding: 6px 11px;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-pill-btn.active {
        background: #78BE20;
        border-color: #78BE20;
      }
      @keyframes coachBreath {
        0%, 100% { transform: scale(1) translateY(0px); }
        50% { transform: scale(1.012) translateY(-1.5px); }
      }
      @keyframes coachCloseupBreath {
        0%, 100% { transform: scale(1.58) translateY(15%); }
        50% { transform: scale(1.605) translateY(14.5%); }
      }
      @keyframes coachSmoothGlide {
        0%, 100% { transform: scale(1) translateY(0px); }
        50% { transform: scale(1.018) translateY(-3px); }
      }
      #coach-stage-wrap {
        position: sticky;
        top: 52px;
        z-index: 20;
        background: radial-gradient(circle at 50% 35%, #F8FAFC 0%, #CBD5E1 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 295px;
        height: 295px;
        transition: height 0.25s ease, min-height 0.25s ease, box-shadow 0.2s ease;
        border-bottom: 2px solid #E2E8F0;
        overflow: hidden;
        flex-shrink: 0;
      }
      #coach-drawer.workout-active #coach-stage-wrap,
      #coach-drawer.view-full #coach-stage-wrap {
        min-height: 395px;
        height: 395px;
      }
      #coach-drawer.tv-mode #coach-stage-wrap {
        min-height: 475px;
        height: 475px;
      }
      #coach-stage-wrap.coach-speaking {
        box-shadow: inset 0 0 0 3px #78BE20;
      }
      .coach-photo-layer {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center bottom;
        will-change: opacity, transform;
        transition: opacity 1.15s cubic-bezier(0.4, 0, 0.2, 1), transform 1.15s cubic-bezier(0.4, 0, 0.2, 1);
        pointer-events: none;
        user-select: none;
      }
      #coach-photo-jacket {
        opacity: 1;
        z-index: 2;
        animation: coachBreath 5.5s ease-in-out infinite;
      }
      #coach-stage-wrap.mode-closeup #coach-photo-jacket {
        opacity: 1;
        object-fit: cover;
        object-position: center 16%;
        animation: coachCloseupBreath 5.5s ease-in-out infinite;
      }
      #coach-stage-wrap.mode-full #coach-photo-jacket {
        opacity: 0;
      }
      #coach-talk-video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center bottom;
        z-index: 5;
        opacity: 0;
        transition: opacity 0.18s ease, transform 0.28s ease;
        pointer-events: none;
      }
      #coach-stage-wrap.mode-closeup #coach-talk-video {
        object-fit: cover;
        object-position: center 16%;
        transform: scale(1.58) translateY(15%);
      }
      #coach-stage-wrap.coach-speaking #coach-talk-video {
        opacity: 1;
      }
      #coach-photo-full-base {
        opacity: 0;
        z-index: 3;
        animation: coachBreath 5.5s ease-in-out infinite;
      }
      #coach-photo-full-pose {
        opacity: 0;
        z-index: 4;
        animation: coachSmoothGlide 4.6s ease-in-out infinite;
      }
      #coach-stage-wrap.mode-full #coach-photo-full-base {
        opacity: 1;
      }
      #coach-stage-wrap.mode-full.pose-active #coach-photo-full-pose {
        opacity: 1;
      }
      #coach-stage-wrap.mode-full.coach-speaking #coach-talk-video {
        width: 108px;
        height: 108px;
        inset: auto auto 46px 12px;
        border-radius: 50%;
        border: 3px solid #78BE20;
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.35);
        object-fit: cover;
        object-position: center 16%;
        transform: none;
        opacity: 1;
      }
      #coach-pose-pill {
        position: absolute;
        top: 10px;
        left: 12px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.78);
        color: #FFFFFF;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        display: none;
        align-items: center;
        gap: 6px;
        pointer-events: none;
      }
      #coach-stage-wrap.mode-full #coach-pose-pill.visible {
        display: inline-flex;
      }
      #coach-voice-bars {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 12px;
        margin-left: 2px;
      }
      #coach-voice-bars span {
        display: block;
        width: 3px;
        height: 4px;
        border-radius: 2px;
        background: #78BE20;
        transition: height 0.06s linear, background 0.12s ease;
      }
      #coach-mouth-badge {
        position: absolute;
        bottom: 10px;
        left: 12px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.80);
        color: #FFFFFF;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 0.76rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 6px;
        pointer-events: none;
      }
      #coach-cam-group {
        position: absolute;
        bottom: 10px;
        right: 12px;
        z-index: 7;
        display: flex;
        gap: 4px;
        background: rgba(15, 23, 42, 0.80);
        padding: 3px;
        border-radius: 999px;
        border: 1px solid rgba(255,255,255,0.25);
      }
      .coach-cam-pill {
        background: transparent;
        color: #E2E8F0;
        border: none;
        padding: 4px 9px;
        border-radius: 999px;
        font-size: 0.71rem;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-cam-pill.active {
        background: #F37021;
        color: #FFFFFF;
      }
      #coach-mouth-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #78BE20;
        transition: transform 0.06s linear;
      }
      .coach-body {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .coach-active-panel {
        background: #FFF7ED;
        border: 2px solid #FDBA74;
        border-radius: 18px;
        padding: 14px;
        display: none;
      }
      .coach-active-panel.visible { display: block; }
      .coach-timer-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-bottom: 8px;
      }
      .coach-timer-digits {
        font-size: 2.1rem;
        font-weight: 900;
        color: #F37021;
        font-variant-numeric: tabular-nums;
      }
      #coach-drawer.tv-mode .coach-timer-digits {
        font-size: 3.1rem;
      }
      .coach-step-title {
        font-size: 1.05rem;
        font-weight: 800;
        color: #1E293B;
        margin: 0 0 4px 0;
      }
      .coach-step-cue {
        font-size: 0.92rem;
        color: #475569;
        margin: 0 0 12px 0;
        line-height: 1.4;
      }
      .coach-controls {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .coach-btn {
        border: none;
        border-radius: 12px;
        padding: 10px 14px;
        font-weight: 700;
        font-size: 0.88rem;
        cursor: pointer;
        background: #E2E8F0;
        color: #1E293B;
      }
      .coach-btn-primary {
        background: #F37021;
        color: #FFFFFF;
      }
      .coach-btn-green {
        background: #78BE20;
        color: #FFFFFF;
      }
      .coach-routine-grid {
        display: grid;
        grid-template-columns: 1fr;
        gap: 8px;
      }
      .coach-routine-card {
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 14px;
        padding: 12px 14px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
      }
      .coach-routine-meta small {
        color: #64748B;
        font-weight: 700;
        text-transform: uppercase;
        font-size: 0.7rem;
      }
      .coach-routine-meta strong {
        display: block;
        font-size: 0.96rem;
        color: #0F172A;
      }
      .coach-chat-box {
        background: #F8FAFC;
        border: 1px solid #E2E8F0;
        border-radius: 16px;
        padding: 12px;
      }
      #coach-chat-log {
        max-height: 170px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 10px;
        font-size: 0.9rem;
      }
      .coach-msg {
        padding: 8px 12px;
        border-radius: 12px;
        line-height: 1.4;
      }
      .coach-msg.user {
        background: #F37021;
        color: #FFFFFF;
        align-self: flex-end;
      }
      .coach-msg.bot {
        background: #FFFFFF;
        border: 1px solid #E2E8F0;
        color: #1E293B;
        align-self: flex-start;
      }
      .coach-input-row {
        display: flex;
        gap: 8px;
      }
      #coach-text-input {
        flex: 1;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid #CBD5E1;
        font-size: 0.92rem;
      }
      #coach-voice-panel {
        display: none;
        background: #F1F5F9;
        border-radius: 16px;
        padding: 12px;
      }
      #coach-voice-panel.open { display: block; }
    `;
    document.head.appendChild(style);
  }

  function setSpeakingVisual(active) {
    const stage = document.getElementById('coach-stage-wrap');
    const vid = document.getElementById('coach-talk-video');
    if (!stage) return;

    if (active) {
      if (stopTalkingTimer) {
        clearTimeout(stopTalkingTimer);
        stopTalkingTimer = null;
      }
      if (!isTalkingNow) {
        isTalkingNow = true;
        stage.classList.add('coach-speaking');
        if (vid) {
          vid.play().catch(() => {});
        }
      }
    } else if (isTalkingNow && !stopTalkingTimer) {
      stopTalkingTimer = setTimeout(() => {
        isTalkingNow = false;
        stopTalkingTimer = null;
        stage.classList.remove('coach-speaking');
        if (vid) {
          try { vid.pause(); } catch (e) {}
        }
      }, 280);
    }
  }

  function startSpeechMonitor() {
    setInterval(() => {
      const synthSpeaking = ('speechSynthesis' in window) && window.speechSynthesis.speaking;
      if (synthSpeaking) {
        setSpeakingVisual(true);
      } else if (!window.FamilyVoice || !window.FamilyVoice.isSpeaking) {
        if (isTalkingNow && !stopTalkingTimer) {
          setSpeakingVisual(false);
        }
      }
    }, 150);
  }

  function updateExercisePose(animKey, isRunning) {
    const stage = document.getElementById('coach-stage-wrap');
    const poseImg = document.getElementById('coach-photo-full-pose');
    const posePill = document.getElementById('coach-pose-pill');
    const poseText = document.getElementById('coach-pose-text');
    if (!stage || !poseImg) return;

    const key = animKey && POSE_SOURCES[animKey] ? animKey : 'idle';
    const nextSrc = POSE_SOURCES[key] || './coach-full.png';
    const nextLabel = POSE_LABELS[key] || 'Guided Form';

    if (key === 'idle') {
      activePoseKey = 'idle';
      activeStepRunning = false;
      if (poseCycleTimer) {
        clearInterval(poseCycleTimer);
        poseCycleTimer = null;
      }
      stage.classList.remove('pose-active');
      if (posePill) posePill.classList.remove('visible');
      return;
    }

    if (activePoseKey !== key) {
      activePoseKey = key;
      posePhase = 1;
      stage.classList.remove('pose-active');
      const loader = new Image();
      loader.onload = () => {
        poseImg.src = nextSrc;
        requestAnimationFrame(() => {
          stage.classList.add('pose-active');
        });
      };
      loader.onerror = () => {
        poseImg.src = './coach-full.png';
        stage.classList.add('pose-active');
      };
      loader.src = nextSrc;
    }

    if (posePill && poseText) {
      posePill.classList.add('visible');
      poseText.textContent = isRunning ? `${nextLabel} (Follow Along)` : `${nextLabel} (Paused)`;
    }

    if (isRunning && !activeStepRunning) {
      activeStepRunning = true;
      if (poseCycleTimer) clearInterval(poseCycleTimer);
      poseCycleTimer = setInterval(() => {
        posePhase = posePhase === 1 ? 0 : 1;
        if (posePhase === 1) {
          stage.classList.add('pose-active');
        } else {
          stage.classList.remove('pose-active');
        }
      }, 4500);
    } else if (!isRunning && activeStepRunning) {
      activeStepRunning = false;
      if (poseCycleTimer) {
        clearInterval(poseCycleTimer);
        poseCycleTimer = null;
      }
      stage.classList.add('pose-active');
    }
  }

  function buildDOM() {
    if (document.getElementById('coach-drawer')) return;
    injectStyles();
    preloadPoseImages();

    const fabWrap = document.createElement('div');
    fabWrap.id = 'coach-fab-wrap';
    fabWrap.innerHTML = `
      <button id="coach-fab-btn" type="button" aria-label="Open Wellness Coach">
        <span>&#127939;&#8205;&#9792;&#65039;</span>
        <span>Wellness Coach</span>
      </button>
    `;
    document.body.appendChild(fabWrap);

    const drawer = document.createElement('div');
    drawer.id = 'coach-drawer';
    drawer.innerHTML = `
      <div id="coach-card">
        <div class="coach-header">
          <h2>Wellness Coach</h2>
          <div class="coach-top-actions">
            <button type="button" id="coach-wake-btn" class="coach-pill-btn">Hey Coach: Off</button>
            <button type="button" id="coach-tv-btn" class="coach-pill-btn">TV View</button>
            <button type="button" id="coach-voice-btn" class="coach-pill-btn">Voice &amp; Key</button>
            <button type="button" id="coach-close-btn" class="coach-pill-btn">&#10005;</button>
          </div>
        </div>

        <div id="coach-stage-wrap" class="mode-meet">
          <img id="coach-photo-jacket" class="coach-photo-layer" src="./coach-avatar-hd.png" alt="Wellness Coach" />
          <video id="coach-talk-video" src="./coach-talk.mp4" muted loop playsinline preload="auto" poster="./coach-avatar-hd.png"></video>
          <img id="coach-photo-full-base" class="coach-photo-layer" src="./coach-full.png" alt="Wellness Coach Full Body" />
          <img id="coach-photo-full-pose" class="coach-photo-layer" src="./coach-pose-arms.png" alt="Wellness Coach Exercise Demonstration" />
          <div id="coach-pose-pill">
            <span style="width:7px; height:7px; border-radius:50%; background:#F37021; display:inline-block;"></span>
            <span id="coach-pose-text">Follow Along</span>
          </div>
          <div id="coach-mouth-badge">
            <span id="coach-mouth-dot"></span>
            <span id="coach-status-label">Ready when you are</span>
            <span id="coach-voice-bars" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
            </span>
          </div>
          <div id="coach-cam-group" role="group" aria-label="Coach camera view">
            <button type="button" class="coach-cam-pill active" data-cam-preset="meet">Jacket</button>
            <button type="button" class="coach-cam-pill" data-cam-preset="closeup">Close-Up</button>
            <button type="button" class="coach-cam-pill" data-cam-preset="full">Full Body</button>
          </div>
        </div>

        <div class="coach-body">
          <div id="coach-voice-panel">
            <div style="margin-bottom:10px;">
              <label style="display:block; font-size:0.8rem; font-weight:700; margin-bottom:4px;">Optional AI Coach Key (Google AI Studio)</label>
              <div style="display:flex; gap:6px;">
                <input type="password" id="coach-gemini-key" placeholder="AIza..." style="flex:1; padding:8px 10px; border-radius:10px; border:1px solid #CBD5E1;" />
                <button type="button" id="coach-save-key-btn" class="coach-btn coach-btn-green">Save</button>
              </div>
              <small id="coach-key-feedback" style="display:block; margin-top:5px; font-size:0.78rem; font-weight:700; color:#475569;"></small>
            </div>
            <div id="family-voice-picker-mount"></div>
          </div>

          <div id="coach-active-panel" class="coach-active-panel">
            <div class="coach-timer-row">
              <div>
                <small id="coach-step-counter" style="font-weight:800; color:#F37021; text-transform:uppercase;">Step 1</small>
                <h3 id="coach-step-title" class="coach-step-title">Stretch</h3>
              </div>
              <div id="coach-timer-digits" class="coach-timer-digits">0:40</div>
            </div>
            <p id="coach-step-cue" class="coach-step-cue">Follow along at your own comfortable pace.</p>
            <div class="coach-controls">
              <button type="button" id="coach-pause-btn" class="coach-btn coach-btn-primary">Pause</button>
              <button type="button" id="coach-next-btn" class="coach-btn">Next</button>
              <button type="button" id="coach-stop-btn" class="coach-btn">Done</button>
            </div>
          </div>

          <div>
            <strong style="display:block; font-size:0.92rem; margin-bottom:8px;">Guided Movement Routines</strong>
            <div id="coach-routine-grid" class="coach-routine-grid"></div>
          </div>

          <div class="coach-chat-box">
            <strong style="display:block; font-size:0.88rem; margin-bottom:6px;">Ask Coach or Log by Voice</strong>
            <div id="coach-chat-log"></div>
            <div class="coach-input-row">
              <button type="button" id="coach-mic-btn" class="coach-btn coach-btn-green" title="Speak">&#127908;</button>
              <input type="text" id="coach-text-input" placeholder="Ask a question or say 'start morning routine'..." />
              <button type="button" id="coach-send-btn" class="coach-btn coach-btn-primary">Send</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(drawer);

    const jacketImg = document.getElementById('coach-photo-jacket');
    if (jacketImg) {
      jacketImg.addEventListener('error', () => {
        if (!jacketImg.src.endsWith('coach-avatar.png')) {
          jacketImg.src = './coach-avatar.png';
        }
      });
    }

    const fullBaseImg = document.getElementById('coach-photo-full-base');
    if (fullBaseImg) {
      fullBaseImg.addEventListener('error', () => {
        fullBaseImg.src = './coach-avatar.png';
      });
    }

    const fullPoseImg = document.getElementById('coach-photo-full-pose');
    if (fullPoseImg) {
      fullPoseImg.addEventListener('error', () => {
        fullPoseImg.src = './coach-full.png';
      });
    }

    bindEvents();
    bindGlobalLipSync();
    startSpeechMonitor();
  }

  function setCameraView(preset) {
    const nextPreset = VIEW_ORDER.includes(preset) ? preset : 'meet';
    currentViewPreset = nextPreset;
    const drawer = document.getElementById('coach-drawer');
    const stage = document.getElementById('coach-stage-wrap');
    if (drawer) {
      drawer.classList.toggle('view-full', nextPreset === 'full');
    }
    if (stage) {
      stage.classList.remove('mode-meet', 'mode-closeup', 'mode-full');
      stage.classList.add('mode-' + nextPreset);
    }
    document.querySelectorAll('#coach-cam-group [data-cam-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-cam-preset') === nextPreset);
    });
  }

  function playCoachAnimation(animKey) {
    updateExercisePose(animKey, true);
  }

  function bindGlobalLipSync() {
    if (levelListenerBound) return;
    const handleLevel = (lvl) => {
      const num = Math.max(0, Math.min(1, Number(lvl) || 0));
      const dot = document.getElementById('coach-mouth-dot');
      const bars = document.querySelectorAll('#coach-voice-bars span');

      setSpeakingVisual(num > 0.03);

      if (dot) {
        dot.style.transform = `scale(${1 + num * 1.45})`;
        dot.style.background = num > 0.05 ? '#F37021' : '#78BE20';
      }
      if (bars && bars.length) {
        const weights = [0.65, 1.0, 0.85, 0.55];
        bars.forEach((bar, idx) => {
          const h = 4 + Math.round(num * 10 * weights[idx % weights.length]);
          bar.style.height = `${h}px`;
          bar.style.background = num > 0.05 ? '#F37021' : '#78BE20';
        });
      }
    };

    if (window.FamilyVoice) {
      if (typeof window.FamilyVoice.addLevelListener === 'function') {
        window.FamilyVoice.addLevelListener(handleLevel);
        levelListenerBound = true;
      } else {
        window.FamilyVoice.onAudioLevel = handleLevel;
        levelListenerBound = true;
      }
    }
  }

  function updateKeyFeedback(msg, isOk) {
    const fb = document.getElementById('coach-key-feedback');
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = isOk ? '#15803D' : '#B91C1C';
  }

  function bindEvents() {
    document.getElementById('coach-fab-btn').addEventListener('click', () => openDrawer());
    document.getElementById('coach-close-btn').addEventListener('click', () => closeDrawer());
    document.getElementById('coach-drawer').addEventListener('click', (e) => {
      if (e.target.id === 'coach-drawer') closeDrawer();
    });

    document.getElementById('coach-tv-btn').addEventListener('click', (e) => {
      tvMode = !tvMode;
      document.getElementById('coach-drawer').classList.toggle('tv-mode', tvMode);
      e.target.classList.toggle('active', tvMode);
      setCameraView(tvMode ? 'full' : 'meet');
    });

    document.querySelectorAll('#coach-cam-group [data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setCameraView(btn.getAttribute('data-cam-preset'));
      });
    });

    document.getElementById('coach-voice-btn').addEventListener('click', (e) => {
      voiceOpen = !voiceOpen;
      const panel = document.getElementById('coach-voice-panel');
      panel.classList.toggle('open', voiceOpen);
      e.target.classList.toggle('active', voiceOpen);
      if (voiceOpen && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        window.FamilyVoice.renderPicker(document.getElementById('family-voice-picker-mount'));
        const keyInput = document.getElementById('coach-gemini-key');
        const currentKey = typeof window.FamilyVoice.getApiKey === 'function'
          ? window.FamilyVoice.getApiKey()
          : (localStorage.getItem('gemini_api_key') || '');
        keyInput.value = currentKey;
        if (typeof window.FamilyVoice.validateKey === 'function') {
          const check = window.FamilyVoice.validateKey(currentKey);
          updateKeyFeedback(check.reason, check.ok);
        }
      }
    });

    document.getElementById('coach-save-key-btn').addEventListener('click', () => {
      const rawVal = document.getElementById('coach-gemini-key').value;
      if (window.FamilyVoice && typeof window.FamilyVoice.setApiKey === 'function') {
        const res = window.FamilyVoice.setApiKey(rawVal);
        document.getElementById('coach-gemini-key').value = res.key;
        updateKeyFeedback(res.reason, res.ok);
        if (typeof window.FamilyVoice.renderPicker === 'function') {
          window.FamilyVoice.renderPicker(document.getElementById('family-voice-picker-mount'));
        }
      } else {
        const trimmed = String(rawVal || '').trim();
        localStorage.setItem('gemini_api_key', trimmed);
        updateKeyFeedback(trimmed ? 'Key saved.' : 'Key cleared.', !!trimmed);
      }
    });

    document.getElementById('coach-wake-btn').addEventListener('click', () => {
      if (coachApi && typeof coachApi.toggleWakeWord === 'function') {
        coachApi.toggleWakeWord();
      }
    });

    document.getElementById('coach-pause-btn').addEventListener('click', () => {
      if (!coachApi) return;
      const st = coachApi.getState();
      if (st.isRunning) coachApi.pauseRoutine();
      else coachApi.resumeRoutine();
    });

    document.getElementById('coach-next-btn').addEventListener('click', () => {
      if (coachApi) coachApi.nextStep();
    });

    document.getElementById('coach-stop-btn').addEventListener('click', () => {
      if (coachApi) coachApi.stopRoutine(true);
      document.getElementById('coach-drawer').classList.remove('workout-active');
      updateExercisePose('idle', false);
      setCameraView(tvMode ? 'full' : 'meet');
    });

    const submitText = () => {
      const input = document.getElementById('coach-text-input');
      const val = input.value.trim();
      if (!val || !coachApi) return;
      input.value = '';
      appendMessage('user', val);
      setCameraView('closeup');
      coachApi.handleVoiceTranscript(val);
    };

    document.getElementById('coach-send-btn').addEventListener('click', submitText);
    document.getElementById('coach-text-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitText();
    });

    document.getElementById('coach-mic-btn').addEventListener('click', () => {
      if (coachApi && typeof coachApi.startListening === 'function') {
        coachApi.startListening();
      }
    });
  }

  function renderRoutines() {
    const grid = document.getElementById('coach-routine-grid');
    if (!grid || !coachApi) return;
    const routines = coachApi.getAllRoutines();
    grid.innerHTML = routines.map((r) => {
      const mins = Math.max(1, Math.round(r.steps.reduce((acc, s) => acc + s.duration, 0) / 60));
      return `
        <div class="coach-routine-card">
          <div class="coach-routine-meta">
            <small>${r.category} &bull; ~${mins} min</small>
            <strong>${r.title}</strong>
          </div>
          <button type="button" class="coach-btn coach-btn-primary" data-start-id="${r.id}">Start</button>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-start-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        coachApi.startRoutine(btn.getAttribute('data-start-id'));
      });
    });
  }

  function appendMessage(role, text) {
    const log = document.getElementById('coach-chat-log');
    if (!log) return;
    const div = document.createElement('div');
    div.className = `coach-msg ${role}`;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function updateSession(info) {
    const activePanel = document.getElementById('coach-active-panel');
    const statusLabel = document.getElementById('coach-status-label');
    const wakeBtn = document.getElementById('coach-wake-btn');
    const fabBtn = document.getElementById('coach-fab-btn');
    const drawer = document.getElementById('coach-drawer');

    if (wakeBtn) {
      wakeWordActive = !!info.wakeWordEnabled;
      wakeBtn.textContent = `Hey Coach: ${wakeWordActive ? 'On' : 'Off'}`;
      wakeBtn.classList.toggle('active', wakeWordActive);
    }

    if (fabBtn) {
      fabBtn.classList.toggle('listening', !!info.isListening);
    }

    if (info.routine && info.step) {
      activePanel.classList.add('visible');
      if (drawer) drawer.classList.add('workout-active');
      document.getElementById('coach-step-counter').textContent = `${info.routine.title} • Step ${info.stepIndex + 1}/${info.totalSteps}`;
      document.getElementById('coach-step-title').textContent = info.step.name;
      document.getElementById('coach-step-cue').textContent = info.step.cue;
      document.getElementById('coach-timer-digits').textContent = formatTime(info.secondsLeft);
      document.getElementById('coach-pause-btn').textContent = info.isRunning ? 'Pause' : 'Resume';
      statusLabel.textContent = info.isRunning ? `Guiding: ${info.step.name}` : 'Paused';

      setCameraView('full');
      updateExercisePose(info.step.anim, info.isRunning);
    } else {
      activePanel.classList.remove('visible');
      if (drawer) drawer.classList.remove('workout-active');
      statusLabel.textContent = info.isListening ? 'Listening...' : 'Ready when you are';
      updateExercisePose('idle', false);
      if (!tvMode && currentViewPreset === 'full') setCameraView('meet');
    }
  }

  function openDrawer() {
    buildDOM();
    isOpen = true;
    document.getElementById('coach-drawer').classList.add('open');
    bindGlobalLipSync();
    renderRoutines();
  }

  function closeDrawer() {
    const d = document.getElementById('coach-drawer');
    if (d) d.classList.remove('open');
    setSpeakingVisual(false);
    isOpen = false;
  }

  function showCoachReply(text) {
    appendMessage('bot', text);
  }

  function init(api) {
    coachApi = api;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        buildDOM();
        renderRoutines();
      });
    } else {
      buildDOM();
      renderRoutines();
    }
  }

  window.CoachUI = {
    init,
    openDrawer,
    closeDrawer,
    updateSession,
    showCoachReply,
    renderRoutines,
    setCameraView,
    playCoachAnimation
  };
})();
