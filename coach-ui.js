(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let isTvView = false;
  let is3dView = false;
  let stageMounted = false;
  let voiceHooked = false;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-styles')) return;
    const style = document.createElement('style');
    style.id = 'coach-ui-styles';
    style.textContent = `
      #coach-fab {
        position: fixed;
        right: 18px;
        bottom: calc(18px + env(safe-area-inset-bottom, 0px));
        z-index: 9000;
        display: flex;
        align-items: center;
        gap: 10px;
        background: linear-gradient(135deg, #F37021, #D95B10);
        color: #FFFFFF;
        border: 3px solid #FFFFFF;
        border-radius: 999px;
        padding: 10px 18px 10px 12px;
        font-family: inherit;
        font-weight: 800;
        font-size: 0.95rem;
        box-shadow: 0 8px 24px rgba(217, 91, 16, 0.38);
        cursor: pointer;
      }
      #coach-fab img {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid #78BE20;
        background: #FFF;
      }
      #coach-drawer-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(20, 24, 22, 0.58);
        z-index: 9500;
        display: none;
        align-items: flex-end;
        justify-content: center;
      }
      #coach-drawer-backdrop.open {
        display: flex;
      }
      #coach-drawer {
        width: 100%;
        max-width: 540px;
        max-height: 92vh;
        background: #F6F5F0;
        border-radius: 24px 24px 0 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 -10px 35px rgba(0,0,0,0.25);
      }
      #coach-drawer.tv-mode {
        max-width: 100vw;
        width: 100vw;
        height: 100vh;
        height: 100dvh;
        max-height: 100dvh;
        border-radius: 0;
      }
      .coach-topbar {
        background: #F37021;
        color: #FFFFFF;
        padding: calc(12px + env(safe-area-inset-top, 0px)) 16px 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 4px solid #78BE20;
        gap: 8px;
      }
      .coach-topbar-title {
        font-weight: 800;
        font-size: 1.05rem;
        white-space: nowrap;
      }
      .coach-topbar-actions {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .coach-pill-btn {
        background: rgba(255,255,255,0.2);
        color: #FFFFFF;
        border: 1px solid rgba(255,255,255,0.45);
        border-radius: 999px;
        padding: 6px 11px;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-body {
        padding: 14px 16px calc(24px + env(safe-area-inset-bottom, 0px));
        overflow-y: auto;
        flex: 1;
      }
      #coach-drawer.tv-mode .coach-body {
        display: grid;
        grid-template-columns: 1.35fr 1fr;
        gap: 18px;
        align-items: start;
      }
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: clamp(270px, 44vh, 370px);
        background: radial-gradient(circle at 50% 35%, #FFFFFF 0%, #EAE6DC 100%);
        border-radius: 18px;
        border: 2px solid #E0DDD4;
        overflow: hidden;
        margin-bottom: 12px;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      #coach-stage-wrap.speaking {
        border-color: #78BE20;
        box-shadow: 0 0 0 3px rgba(120, 190, 32, 0.22);
      }
      #coach-drawer.tv-mode #coach-stage-wrap {
        height: calc(100dvh - 104px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
        margin-bottom: 0;
      }
      #coach-2d-stage {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        z-index: 2;
        transition: opacity 0.2s ease;
      }
      #coach-2d-ring {
        width: 152px;
        height: 152px;
        border-radius: 50%;
        padding: 4px;
        background: linear-gradient(135deg, #F37021, #78BE20);
        box-shadow: 0 8px 24px rgba(120, 190, 32, 0.25);
        transition: transform 0.08s ease-out, box-shadow 0.08s ease-out;
        will-change: transform;
      }
      #coach-2d-ring img {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        background: #FFFFFF;
        display: block;
      }
      #coach-2d-status {
        margin-top: 10px;
        font-size: 0.82rem;
        color: #4E5450;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.88);
        padding: 4px 12px;
        border-radius: 999px;
        border: 1px solid #E0DDD4;
        max-width: 88%;
        text-align: center;
      }
      #coach-3d-canvas-host {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: none;
      }
      .coach-stage-toolbar {
        position: absolute;
        top: 10px;
        left: 10px;
        right: 10px;
        z-index: 5;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 6px;
        flex-wrap: wrap;
        pointer-events: none;
      }
      .coach-stage-toolbar > * {
        pointer-events: auto;
      }
      .coach-cam-strip {
        display: none;
        gap: 6px;
        flex-wrap: wrap;
      }
      .coach-cam-btn {
        background: rgba(31, 36, 33, 0.78);
        color: #FFFFFF;
        border: 1px solid rgba(255,255,255,0.3);
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 0.72rem;
        font-weight: 700;
        cursor: pointer;
        white-space: nowrap;
      }
      .coach-cam-btn.accent {
        background: #F37021;
        border-color: #FFFFFF;
      }
      #coach-stage-hud {
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: 10px;
        z-index: 5;
        display: none;
        background: rgba(24, 28, 25, 0.84);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: #FFFFFF;
        border-radius: 12px;
        padding: 8px 12px;
      }
      .coach-hud-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 8px;
        font-size: 0.82rem;
        font-weight: 700;
      }
      #coach-hud-timer {
        font-variant-numeric: tabular-nums;
        font-weight: 800;
        color: #9EE640;
      }
      .coach-hud-track {
        height: 4px;
        background: rgba(255, 255, 255, 0.2);
        border-radius: 999px;
        overflow: hidden;
        margin-top: 6px;
      }
      #coach-hud-fill {
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #F37021, #78BE20);
        transition: width 0.25s ease;
      }
      .coach-card {
        background: #FFFFFF;
        border: 1px solid #E5E3DC;
        border-radius: 16px;
        padding: 12px 14px;
        margin-bottom: 12px;
      }
      .coach-routine-btn {
        width: 100%;
        text-align: left;
        background: #FAF9F6;
        border: 1px solid #E5E3DC;
        border-radius: 12px;
        padding: 10px 12px;
        margin-bottom: 8px;
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: inherit;
      }
      .coach-routine-btn:hover {
        background: #FFF4EC;
        border-color: #F37021;
      }
      .coach-controls-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 10px;
      }
      .coach-ctrl {
        flex: 1;
        min-width: 72px;
        padding: 9px 10px;
        border-radius: 10px;
        border: 1px solid #DCD9D0;
        background: #FFFFFF;
        font-weight: 700;
        font-size: 0.85rem;
        cursor: pointer;
      }
      .coach-ctrl.primary {
        background: #78BE20;
        color: #FFFFFF;
        border-color: #78BE20;
      }
      #coach-chat-log {
        max-height: 150px;
        overflow-y: auto;
        font-size: 0.86rem;
        margin-bottom: 8px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .coach-msg {
        padding: 8px 11px;
        border-radius: 12px;
        line-height: 1.4;
      }
      .coach-msg.coach {
        background: #EEF7E1;
        color: #1F2421;
        align-self: flex-start;
      }
      .coach-msg.user {
        background: #FFF0E6;
        color: #1F2421;
        align-self: flex-end;
      }
      .coach-input-row {
        display: flex;
        gap: 6px;
      }
      .coach-input-row input {
        flex: 1;
        min-width: 0;
        margin: 0;
        padding: 9px 11px;
        border-radius: 10px;
        border: 1px solid #DCD9D0;
        font-size: 0.9rem;
      }
      .coach-icon-btn {
        padding: 9px 12px;
        border-radius: 10px;
        border: none;
        background: #F37021;
        color: #FFFFFF;
        font-weight: 700;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function hookVoiceLevel() {
    if (voiceHooked || !window.FamilyVoice || typeof window.FamilyVoice.onAudioLevel !== 'function') return;
    voiceHooked = true;
    window.FamilyVoice.onAudioLevel((level) => {
      const clamped = Math.max(0, Math.min(1, Number(level) || 0));
      const speaking = clamped > 0.02;

      const wrap = document.getElementById('coach-stage-wrap');
      if (wrap) wrap.classList.toggle('speaking', speaking);

      const ring = document.getElementById('coach-2d-ring');
      const status = document.getElementById('coach-2d-status');
      if (!ring || is3dView) return;

      if (speaking) {
        const scale = 1 + clamped * 0.12;
        const glow = Math.round(18 + clamped * 28);
        ring.style.transform = `scale(${scale.toFixed(3)})`;
        ring.style.boxShadow = `0 8px ${glow}px rgba(243, 112, 33, 0.55)`;
        if (status) status.textContent = 'Coach Speaking...';
      } else {
        ring.style.transform = 'scale(1)';
        ring.style.boxShadow = '0 8px 24px rgba(120, 190, 32, 0.25)';
        if (status) status.textContent = '2D Studio • Ready';
      }
    });
  }

  function renderVoiceAndKeyPanel(wrap) {
    const savedKey = localStorage.getItem('gemini_api_key') || '';
    wrap.innerHTML = `
      <div class="coach-card" style="margin-bottom:0; border:1.5px solid #F37021;">
        <div style="font-weight:800; font-size:0.92rem; color:#D95B10; margin-bottom:6px;">Gemini API Key (Unlocks Warm AI Voice)</div>
        <div style="display:flex; gap:6px; margin-bottom:10px;">
          <input type="password" id="coach-drawer-apikey" value="${esc(savedKey)}" placeholder="Paste AIza... Gemini key" style="flex:1; min-width:0; margin:0; padding:8px 10px; border-radius:10px; border:1px solid #DCD9D0; font-size:0.86rem;" />
          <button type="button" id="coach-drawer-savekey" class="coach-ctrl primary" style="flex:0 0 auto; padding:8px 14px;">Save</button>
        </div>
        <div id="coach-familyvoice-mount"></div>
      </div>
    `;

    const saveBtn = document.getElementById('coach-drawer-savekey');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const val = (document.getElementById('coach-drawer-apikey')?.value || '').trim();
        localStorage.setItem('gemini_api_key', val);
        if (val) {
          localStorage.setItem('family_app_use_gemini_voice', 'true');
        }
        try {
          const raw = localStorage.getItem('leanne_wellness_data_v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            parsed.apiKey = val;
            localStorage.setItem('leanne_wellness_data_v1', JSON.stringify(parsed));
          }
        } catch (e) {}
        saveBtn.textContent = 'Saved!';
        setTimeout(() => {
          if (document.body.contains(wrap)) renderVoiceAndKeyPanel(wrap);
        }, 700);
      });
    }

    const fvMount = document.getElementById('coach-familyvoice-mount');
    if (fvMount && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
      window.FamilyVoice.renderPicker(fvMount);
    }
  }

  function buildDOM() {
    if (document.getElementById('coach-fab')) return;

    const fab = document.createElement('button');
    fab.id = 'coach-fab';
    fab.type = 'button';
    fab.innerHTML = `<img src="./coach-avatar.png" alt="Coach" onerror="this.style.display='none'"/><span>Wellness Coach</span>`;
    fab.addEventListener('click', openDrawer);
    document.body.appendChild(fab);

    const backdrop = document.createElement('div');
    backdrop.id = 'coach-drawer-backdrop';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeDrawer();
    });

    backdrop.innerHTML = `
      <div id="coach-drawer">
        <div class="coach-topbar">
          <div class="coach-topbar-title">Wellness Coach</div>
          <div class="coach-topbar-actions">
            <button type="button" class="coach-pill-btn" id="coach-voice-settings-btn">Voice &amp; Key</button>
            <button type="button" class="coach-pill-btn" id="coach-tv-btn">TV View</button>
            <button type="button" class="coach-pill-btn" id="coach-wakeword-btn">Hey Coach: Off</button>
            <button type="button" class="coach-pill-btn" id="coach-close-btn">Close</button>
          </div>
        </div>
        <div class="coach-body">
          <div id="coach-stage-wrap">
            <div class="coach-stage-toolbar">
              <button type="button" class="coach-cam-btn accent" id="coach-toggle-3d-btn">3D Demo View</button>
              <div class="coach-cam-strip" id="coach-cam-strip">
                <button type="button" class="coach-cam-btn" id="coach-cam-full">Full Body</button>
                <button type="button" class="coach-cam-btn" id="coach-cam-meet">Close-Up</button>
              </div>
            </div>
            <div id="coach-2d-stage">
              <div id="coach-2d-ring">
                <img src="./coach-avatar.png" alt="Wellness Coach" onerror="this.style.display='none'"/>
              </div>
              <div id="coach-2d-status">2D Studio &bull; Ready</div>
            </div>
            <div id="coach-3d-canvas-host"></div>
            <div id="coach-stage-hud">
              <div class="coach-hud-row">
                <span id="coach-hud-step">Step</span>
                <span id="coach-hud-timer">0:40</span>
              </div>
              <div class="coach-hud-track"><div id="coach-hud-fill"></div></div>
            </div>
          </div>

          <div id="coach-side-panel">
            <div id="coach-voice-picker-wrap" style="display:none; margin-bottom:12px;"></div>

            <div id="coach-active-card" class="coach-card" style="display:none;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong id="coach-step-title" style="color:#D95B10; font-size:1rem;">Step</strong>
                <span id="coach-timer-display" style="font-weight:800; font-size:1.15rem; color:#78BE20;">0:40</span>
              </div>
              <div id="coach-step-sub" style="font-size:0.84rem; color:#666B68; margin-top:4px;"></div>
              <div class="coach-controls-row">
                <button type="button" class="coach-ctrl" id="coach-prev-btn">&larr; Prev</button>
                <button type="button" class="coach-ctrl primary" id="coach-playpause-btn">Pause</button>
                <button type="button" class="coach-ctrl" id="coach-next-btn">Next &rarr;</button>
                <button type="button" class="coach-ctrl" id="coach-stop-btn">Done</button>
              </div>
            </div>

            <div id="coach-routines-card" class="coach-card">
              <div style="font-weight:800; font-size:0.95rem; margin-bottom:8px;">Guided Movement Routines</div>
              <div id="coach-routine-list"></div>
            </div>

            <div class="coach-card" style="margin-bottom:0;">
              <div style="font-weight:800; font-size:0.92rem; margin-bottom:6px;">Ask Coach or Log by Voice</div>
              <div id="coach-chat-log">
                <div class="coach-msg coach">Hi! Pick a gentle routine above, or ask me a wellness question anytime.</div>
              </div>
              <div class="coach-input-row">
                <button type="button" class="coach-icon-btn" id="coach-mic-btn" title="Speak">&#127908;</button>
                <input type="text" id="coach-text-input" placeholder="Ask a question or say 'log water'..." />
                <button type="button" class="coach-icon-btn" id="coach-send-btn">Send</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    document.getElementById('coach-close-btn').addEventListener('click', closeDrawer);
    document.getElementById('coach-tv-btn').addEventListener('click', toggleTvView);
    document.getElementById('coach-toggle-3d-btn').addEventListener('click', () => {
      set3dMode(!is3dView);
    });

    document.getElementById('coach-voice-settings-btn').addEventListener('click', () => {
      const wrap = document.getElementById('coach-voice-picker-wrap');
      if (!wrap) return;
      const showing = wrap.style.display !== 'none';
      wrap.style.display = showing ? 'none' : 'block';
      if (!showing) {
        renderVoiceAndKeyPanel(wrap);
      }
    });

    document.getElementById('coach-cam-full').addEventListener('click', () => {
      if (window.Coach3D && typeof window.Coach3D.setCameraPreset === 'function') {
        window.Coach3D.setCameraPreset('full');
      }
    });

    document.getElementById('coach-cam-meet').addEventListener('click', () => {
      if (window.Coach3D && typeof window.Coach3D.setCameraPreset === 'function') {
        window.Coach3D.setCameraPreset('meet');
      }
    });

    document.getElementById('coach-wakeword-btn').addEventListener('click', () => {
      if (coachApi) coachApi.toggleWakeWord();
    });
    document.getElementById('coach-prev-btn').addEventListener('click', () => {
      if (coachApi) coachApi.prevStep();
    });
    document.getElementById('coach-next-btn').addEventListener('click', () => {
      if (coachApi) coachApi.nextStep();
    });
    document.getElementById('coach-stop-btn').addEventListener('click', () => {
      if (coachApi) coachApi.completeRoutine();
    });
    document.getElementById('coach-playpause-btn').addEventListener('click', () => {
      if (!coachApi) return;
      const st = coachApi.getState();
      if (st.isRunning) coachApi.pauseTimer();
      else coachApi.resumeTimer();
    });
    document.getElementById('coach-mic-btn').addEventListener('click', () => {
      if (coachApi) coachApi.startListeningOnce();
    });

    const sendInput = () => {
      const inp = document.getElementById('coach-text-input');
      const val = inp.value.trim();
      if (!val || !coachApi) return;
      inp.value = '';
      coachApi.handleVoiceTranscript(val);
    };
    document.getElementById('coach-send-btn').addEventListener('click', sendInput);
    document.getElementById('coach-text-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendInput();
    });
  }

  function renderRoutineButtons() {
    const listEl = document.getElementById('coach-routine-list');
    if (!listEl || !coachApi) return;
    const routines = coachApi.getAllRoutines();
    listEl.innerHTML = routines.map((r) => {
      const mins = Math.max(1, Math.round(r.steps.reduce((s, x) => s + (Number(x.duration) || 40), 0) / 60));
      return `
        <button type="button" class="coach-routine-btn" data-routine-id="${esc(r.id)}">
          <div>
            <div style="font-weight:700; font-size:0.92rem; color:#1F2421;">${esc(r.title)}</div>
            <div style="font-size:0.78rem; color:#666B68;">${esc(r.category)} &bull; ~${mins} min</div>
          </div>
          <span style="color:#F37021; font-weight:800;">Start &rarr;</span>
        </button>
      `;
    }).join('');

    listEl.querySelectorAll('.coach-routine-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-routine-id');
        set3dMode(true);
        if (coachApi) coachApi.startRoutine(id);
      });
    });
  }

  async function mount3DStage() {
    if (stageMounted) {
      if (window.Coach3D && typeof window.Coach3D.resize === 'function') {
        window.Coach3D.resize();
      }
      return true;
    }
    const host = document.getElementById('coach-3d-canvas-host');
    const status = document.getElementById('coach-2d-status');
    if (!host) return false;

    if (status) status.textContent = 'Loading 3D Demo...';

    if (window.Coach3D && typeof window.Coach3D.mount === 'function') {
      const ok = await window.Coach3D.mount(host, {
        tvMode: isTvView,
        preset: 'full',
        onFallback: () => {
          set3dMode(false);
        }
      });
      if (ok) {
        stageMounted = true;
        return true;
      }
    }
    return false;
  }

  async function set3dMode(enable) {
    const stage2d = document.getElementById('coach-2d-stage');
    const host3d = document.getElementById('coach-3d-canvas-host');
    const camStrip = document.getElementById('coach-cam-strip');
    const toggleBtn = document.getElementById('coach-toggle-3d-btn');

    if (enable) {
      if (host3d) host3d.style.display = 'block';
      const ok = await mount3DStage();
      if (!ok) {
        is3dView = false;
        if (host3d) host3d.style.display = 'none';
        if (stage2d) stage2d.style.display = 'flex';
        if (camStrip) camStrip.style.display = 'none';
        if (toggleBtn) toggleBtn.textContent = '3D Demo View';
        if (window.Coach3D && typeof window.Coach3D.setStageVisible === 'function') {
          window.Coach3D.setStageVisible(false);
        }
        return;
      }
      is3dView = true;
      if (stage2d) stage2d.style.display = 'none';
      if (camStrip) camStrip.style.display = 'flex';
      if (toggleBtn) toggleBtn.textContent = '2D Portrait';
      if (window.Coach3D && typeof window.Coach3D.setStageVisible === 'function') {
        window.Coach3D.setStageVisible(isOpen);
      }
    } else {
      is3dView = false;
      if (host3d) host3d.style.display = 'none';
      if (stage2d) stage2d.style.display = 'flex';
      if (camStrip) camStrip.style.display = 'none';
      if (toggleBtn) toggleBtn.textContent = '3D Demo View';
      if (window.Coach3D && typeof window.Coach3D.setStageVisible === 'function') {
        window.Coach3D.setStageVisible(false);
      }
    }
  }

  function openDrawer() {
    injectStyles();
    buildDOM();
    hookVoiceLevel();
    renderRoutineButtons();
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.add('open');
    isOpen = true;
    if (is3dView) {
      setTimeout(() => set3dMode(true), 60);
    }
  }

  function closeDrawer() {
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
    isOpen = false;
    if (window.Coach3D && typeof window.Coach3D.setStageVisible === 'function') {
      window.Coach3D.setStageVisible(false);
    }
  }

  function toggleTvView() {
    isTvView = !isTvView;
    const drawer = document.getElementById('coach-drawer');
    const btn = document.getElementById('coach-tv-btn');
    if (drawer) drawer.classList.toggle('tv-mode', isTvView);
    if (btn) btn.textContent = isTvView ? 'Phone View' : 'TV View';
    if (window.Coach3D && typeof window.Coach3D.setTvMode === 'function') {
      window.Coach3D.setTvMode(isTvView);
    }
    window.dispatchEvent(new Event('resize'));
  }

  let lastHapticKey = '';

  function updateSession(info) {
    const activeCard = document.getElementById('coach-active-card');
    const routinesCard = document.getElementById('coach-routines-card');
    const wakeBtn = document.getElementById('coach-wakeword-btn');
    const micBtn = document.getElementById('coach-mic-btn');
    const hud = document.getElementById('coach-stage-hud');

    if (wakeBtn) {
      wakeBtn.textContent = info.wakeWordEnabled ? 'Hey Coach: On' : 'Hey Coach: Off';
    }
    if (micBtn) {
      micBtn.style.background = info.isListening ? '#78BE20' : '#F37021';
    }

    if (!activeCard || !routinesCard) return;

    if (info.routine && info.step) {
      activeCard.style.display = 'block';
      routinesCard.style.display = 'none';
      const stepLabel = `Step ${info.stepIndex + 1}/${info.totalSteps}: ${info.step.name}`;
      const mins = Math.floor(info.secondsLeft / 60);
      const secs = String(info.secondsLeft % 60).padStart(2, '0');
      const clockText = `${mins}:${secs}`;

      document.getElementById('coach-step-title').textContent = stepLabel;
      document.getElementById('coach-step-sub').textContent = info.step.cue || '';
      document.getElementById('coach-timer-display').textContent = clockText;
      document.getElementById('coach-playpause-btn').textContent = info.isRunning ? 'Pause' : 'Resume';

      if (hud) {
        hud.style.display = 'block';
        document.getElementById('coach-hud-step').textContent = stepLabel;
        document.getElementById('coach-hud-timer').textContent = clockText;
        const dur = Math.max(1, Number(info.step.duration) || 40);
        const pct = Math.max(0, Math.min(100, ((dur - info.secondsLeft) / dur) * 100));
        document.getElementById('coach-hud-fill').style.width = pct.toFixed(1) + '%';
      }

      const key = `${info.routine.id}:${info.stepIndex}`;
      if (key !== lastHapticKey) {
        lastHapticKey = key;
        if (navigator.vibrate) {
          try { navigator.vibrate(25); } catch (e) {}
        }
      }
    } else {
      lastHapticKey = '';
      activeCard.style.display = 'none';
      routinesCard.style.display = 'block';
      if (hud) hud.style.display = 'none';
    }
  }

  function appendMessage(role, text) {
    const log = document.getElementById('coach-chat-log');
    if (!log) return;
    const div = document.createElement('div');
    div.className = `coach-msg ${role === 'user' ? 'user' : 'coach'}`;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  function init(api) {
    coachApi = api;
    injectStyles();
    buildDOM();
    hookVoiceLevel();
    renderRoutineButtons();
  }

  window.CoachUI = {
    init,
    openDrawer,
    closeDrawer,
    updateSession,
    appendMessage
  };
})();
