(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let tvMode = false;
  let voiceOpen = false;
  let wakeWordActive = false;
  let coach3dMounted = false;
  let levelListenerBound = false;
  let lastAnimName = '';

  const ANIM_MAP = {
    shoulder: 'stretch',
    twist: 'stretch',
    sidebend: 'stretch',
    neck: 'nod',
    wallpush: 'stretch',
    catcow: 'stretch',
    march: 'squat',
    calfraise: 'squat',
    hiprelease: 'stretch',
    breathe: 'nod',
    clap: 'clap',
    talk: 'talk',
    nod: 'nod',
    stretch: 'stretch',
    squat: 'squat'
  };

  function resolveAnimName(animKey) {
    if (!animKey) return 'talk';
    const k = String(animKey).toLowerCase().trim();
    return ANIM_MAP[k] || k;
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
      #coach-stage-wrap {
        position: sticky;
        top: 52px;
        z-index: 20;
        background: linear-gradient(180deg, #E2E8F0 0%, #F1F5F9 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 290px;
        height: 290px;
        transition: height 0.25s ease, min-height 0.25s ease, box-shadow 0.2s ease;
        border-bottom: 2px solid #E2E8F0;
        overflow: hidden;
        flex-shrink: 0;
      }
      #coach-drawer.workout-active #coach-stage-wrap {
        min-height: 360px;
        height: 360px;
      }
      #coach-drawer.tv-mode #coach-stage-wrap {
        min-height: 440px;
        height: 440px;
      }
      #coach-stage-wrap.coach-speaking {
        box-shadow: inset 0 0 0 3px #78BE20;
      }
      #coach-3d-host {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 2;
      }
      #coach-avatar-img, #coach-talk-video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: top center;
        display: block;
      }
      #coach-talk-video { display: none; }
      #coach-mouth-badge {
        position: absolute;
        bottom: 10px;
        left: 12px;
        z-index: 5;
        background: rgba(15, 23, 42, 0.78);
        color: #FFFFFF;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 0.78rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 6px;
        pointer-events: none;
      }
      #coach-cam-toggle {
        position: absolute;
        bottom: 10px;
        right: 12px;
        z-index: 6;
        background: rgba(15, 23, 42, 0.78);
        color: #FFFFFF;
        border: 1px solid rgba(255,255,255,0.28);
        padding: 5px 10px;
        border-radius: 999px;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;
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

  function buildDOM() {
    if (document.getElementById('coach-drawer')) return;
    injectStyles();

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

        <div id="coach-stage-wrap">
          <div id="coach-3d-host"></div>
          <img id="coach-avatar-img" src="./coach-avatar.png" alt="Wellness Coach" />
          <video id="coach-talk-video" src="./coach-talk.mp4" loop muted playsinline></video>
          <div id="coach-mouth-badge">
            <span id="coach-mouth-dot"></span>
            <span id="coach-status-label">Ready when you are</span>
          </div>
          <button type="button" id="coach-cam-toggle" title="Switch between Full Body and Portrait view">Full Body</button>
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
    bindEvents();
    bindGlobalLipSync();
    mount3DCoach();
  }

  function mount3DCoach() {
    if (coach3dMounted) return;
    const host = document.getElementById('coach-3d-host');
    if (!host || !window.Coach3D || typeof window.Coach3D.init !== 'function') return;

    try {
      const ok = window.Coach3D.init(host);
      if (ok !== false) {
        coach3dMounted = true;
        const img = document.getElementById('coach-avatar-img');
        if (img) img.style.display = 'none';
        if (typeof window.Coach3D.setCameraPreset === 'function') {
          window.Coach3D.setCameraPreset('meet');
        }
        if (typeof window.Coach3D.playAnimation === 'function') {
          window.Coach3D.playAnimation('talk');
        }
      }
    } catch (e) {
      coach3dMounted = false;
    }
  }

  function setCameraView(preset) {
    mount3DCoach();
    const camBtn = document.getElementById('coach-cam-toggle');
    if (window.Coach3D && typeof window.Coach3D.setCameraPreset === 'function') {
      window.Coach3D.setCameraPreset(preset);
    }
    if (camBtn) {
      camBtn.textContent = preset === 'full' ? 'Portrait View' : 'Full Body';
    }
  }

  function playCoachAnimation(animName) {
    mount3DCoach();
    const resolved = resolveAnimName(animName);
    if (resolved === lastAnimName) return;
    lastAnimName = resolved;
    if (window.Coach3D && typeof window.Coach3D.playAnimation === 'function') {
      window.Coach3D.playAnimation(resolved);
    }
  }

  function bindGlobalLipSync() {
    if (levelListenerBound) return;
    const handleLevel = (lvl) => {
      const num = Math.max(0, Math.min(1, Number(lvl) || 0));
      const dot = document.getElementById('coach-mouth-dot');
      const stage = document.getElementById('coach-stage-wrap');
      const vid = document.getElementById('coach-talk-video');
      const img = document.getElementById('coach-avatar-img');

      if (dot) {
        dot.style.transform = `scale(${1 + num * 1.45})`;
        dot.style.background = num > 0.05 ? '#F37021' : '#78BE20';
      }
      if (stage) {
        if (num > 0.04) stage.classList.add('coach-speaking');
        else stage.classList.remove('coach-speaking');
      }

      if (window.Coach3D) {
        if (typeof window.Coach3D.setSpeaking === 'function') {
          window.Coach3D.setSpeaking(num > 0.04);
        }
        if (typeof window.Coach3D.setAudioLevel === 'function') {
          window.Coach3D.setAudioLevel(num);
        }
      }

      if (!coach3dMounted && vid && vid.readyState >= 2) {
        if (num > 0.06) {
          if (img) img.style.display = 'none';
          vid.style.display = 'block';
          if (vid.paused) vid.play().catch(() => {});
        } else {
          vid.pause();
          vid.style.display = 'none';
          if (img) img.style.display = 'block';
        }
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

    document.getElementById('coach-cam-toggle').addEventListener('click', () => {
      const btn = document.getElementById('coach-cam-toggle');
      const goingFull = btn && btn.textContent.includes('Full Body');
      setCameraView(goingFull ? 'full' : 'meet');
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
      setCameraView(tvMode ? 'full' : 'meet');
      playCoachAnimation('clap');
      setTimeout(() => {
        if (!coachApi || !coachApi.getState().activeRoutine) {
          playCoachAnimation('talk');
        }
      }, 3200);
    });

    const submitText = () => {
      const input = document.getElementById('coach-text-input');
      const val = input.value.trim();
      if (!val || !coachApi) return;
      input.value = '';
      appendMessage('user', val);
      setCameraView('meet');
      playCoachAnimation('talk');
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
      playCoachAnimation(info.isRunning ? info.step.anim : 'nod');
    } else {
      activePanel.classList.remove('visible');
      if (drawer) drawer.classList.remove('workout-active');
      statusLabel.textContent = info.isListening ? 'Listening...' : 'Ready when you are';
      if (!tvMode) setCameraView('meet');
    }
  }

  function openDrawer() {
    buildDOM();
    isOpen = true;
    document.getElementById('coach-drawer').classList.add('open');
    mount3DCoach();
    bindGlobalLipSync();
    renderRoutines();
  }

  function closeDrawer() {
    const d = document.getElementById('coach-drawer');
    if (d) d.classList.remove('open');
    isOpen = false;
  }

  function showCoachReply(text) {
    appendMessage('bot', text);
    if (!coachApi || !coachApi.getState().activeRoutine) {
      playCoachAnimation('talk');
    }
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
