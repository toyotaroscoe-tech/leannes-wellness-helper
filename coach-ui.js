(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let isTvView = false;
  let is3dView = false;
  let stageMounted = false;
  let voiceHooked = false;
  let lastStepKey = '';

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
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
        max-height: 92dvh;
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
        max-height: 100vh;
        border-radius: 0;
      }
      .coach-topbar {
        background: #F37021;
        color: #FFFFFF;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 4px solid #78BE20;
      }
      .coach-topbar-title {
        font-weight: 800;
        font-size: 1.05rem;
      }
      .coach-topbar-actions {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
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
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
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
        height: clamp(240px, 40vh, 340px);
        background: radial-gradient(circle at 50% 35%, #FFFFFF 0%, #EAE6DC 100%);
        transition: box-shadow 0.25s ease, border-color 0.25s ease;
        border-radius: 18px;
        border: 1px solid #E0DDD4;
        overflow: hidden;
        margin-bottom: 12px;
      }
      #coach-drawer.tv-mode #coach-stage-wrap {
        height: calc(100vh - 95px);
        margin-bottom: 0;
      }
      html.coach-speaking #coach-stage-wrap {
        border-color: #78BE20;
        box-shadow: 0 0 0 3px rgba(120, 190, 32, 0.28), 0 6px 22px rgba(120, 190, 32, 0.22);
      }
      #coach-stage-hud {
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: 10px;
        z-index: 6;
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: rgba(31, 36, 33, 0.78);
        color: #FFFFFF;
        border-radius: 14px;
        padding: 8px 12px;
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        pointer-events: none;
      }
      #coach-stage-hud .hud-name {
        font-weight: 800;
        font-size: 0.86rem;
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      #coach-stage-hud .hud-step {
        font-size: 0.7rem;
        opacity: 0.8;
        font-weight: 600;
      }
      #coach-stage-hud .hud-time {
        font-weight: 800;
        font-size: 1.35rem;
        color: #A6E04F;
        font-variant-numeric: tabular-nums;
      }
      #coach-stage-hud .hud-bar {
        position: absolute;
        left: 12px;
        right: 12px;
        bottom: 3px;
        height: 3px;
        border-radius: 3px;
        background: rgba(255,255,255,0.18);
        overflow: hidden;
      }
      #coach-stage-hud .hud-bar i {
        display: block;
        height: 100%;
        width: 0;
        background: #78BE20;
        transition: width 0.9s linear;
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
        background: rgba(255, 255, 255, 0.82);
        padding: 4px 12px;
        border-radius: 999px;
        border: 1px solid #E0DDD4;
      }
      #coach-3d-canvas-host {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: none;
      }
      .coach-mode-strip {
        position: absolute;
        top: 10px;
        left: 10px;
        z-index: 5;
      }
      .coach-cam-strip {
        position: absolute;
        top: 10px;
        right: 10px;
        z-index: 5;
        display: none;
        gap: 6px;
      }
      .coach-cam-btn {
        background: rgba(31, 36, 33, 0.76);
        color: #FFFFFF;
        border: 1px solid rgba(255,255,255,0.3);
        border-radius: 999px;
        padding: 5px 11px;
        font-size: 0.74rem;
        font-weight: 700;
        cursor: pointer;
      }
      .coach-cam-btn.accent {
        background: #F37021;
        border-color: #FFFFFF;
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
    window.FamilyVoice.onAudioLevel(function (level) {
      const ring = document.getElementById('coach-2d-ring');
      const status = document.getElementById('coach-2d-status');
      if (!ring || is3dView) return;
      const clamped = Math.max(0, Math.min(1, Number(level) || 0));
      if (clamped > 0.02) {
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
          <input type="password" id="coach-drawer-apikey" value="${savedKey.replace(/"/g, '&quot;')}" placeholder="Paste AIza... Gemini key" style="flex:1; margin:0; padding:8px 10px; border-radius:10px; border:1px solid #DCD9D0; font-size:0.86rem;" />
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
        localStorage.setItem('family_app_use_gemini_voice', 'true');
        try {
          const raw = localStorage.getItem('leanne_wellness_data_v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            parsed.apiKey = val;
            localStorage.setItem('leanne_wellness_data_v1', JSON.stringify(parsed));
          }
        } catch (e) {}
        saveBtn.textContent = 'Saved!';
        setTimeout(() => { renderVoiceAndKeyPanel(wrap); }, 500);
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
      <div id="coach-drawer" role="dialog" aria-label="Wellness Coach">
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
          <div>
            <div id="coach-stage-wrap">
              <div class="coach-mode-strip">
                <button type="button" class="coach-cam-btn accent" id="coach-toggle-3d-btn">3D Demo View</button>
              </div>
              <div class="coach-cam-strip" id="coach-cam-strip">
                <button type="button" class="coach-cam-btn" id="coach-cam-full">Full Body</button>
                <button type="button" class="coach-cam-btn" id="coach-cam-meet">Close-Up</button>
              </div>
              <div id="coach-2d-stage">
                <div id="coach-2d-ring">
                  <img src="./coach-avatar.png" alt="Wellness Coach Portrait" />
                </div>
                <div id="coach-2d-status">2D Studio &bull; Ready</div>
              </div>
              <div id="coach-3d-canvas-host"></div>
              <div id="coach-stage-hud" aria-live="polite">
                <div style="min-width:0;">
                  <div class="hud-step" id="coach-hud-step"></div>
                  <div class="hud-name" id="coach-hud-name"></div>
                </div>
                <div class="hud-time" id="coach-hud-time">0:00</div>
                <div class="hud-bar"><i id="coach-hud-bar"></i></div>
              </div>
            </div>
            <div id="coach-voice-picker-wrap" style="display:none; margin-bottom:12px;"></div>
          </div>

          <div>
            <div class="coach-card" id="coach-active-card" style="display:none;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <strong id="coach-step-title" style="color:#F37021; font-size:1rem;">Step</strong>
                  <div id="coach-step-sub" style="font-size:0.84rem; color:#4E5450; margin-top:2px;"></div>
                </div>
                <div id="coach-timer-display" style="font-size:1.7rem; font-weight:800; color:#78BE20;">0:40</div>
              </div>
              <div class="coach-controls-row">
                <button type="button" class="coach-ctrl" id="coach-prev-btn">&larr; Prev</button>
                <button type="button" class="coach-ctrl primary" id="coach-playpause-btn">Pause</button>
                <button type="button" class="coach-ctrl" id="coach-next-btn">Next &rarr;</button>
                <button type="button" class="coach-ctrl" id="coach-stop-btn">Done</button>
              </div>
            </div>

            <div class="coach-card" id="coach-routines-card">
              <div style="font-weight:800; font-size:0.95rem; margin-bottom:8px; color:#1F2421;">Guided Movement Routines</div>
              <div id="coach-routine-list"></div>
            </div>

            <div class="coach-card">
              <div style="font-weight:800; font-size:0.9rem; margin-bottom:6px; color:#1F2421;">Ask Coach or Log by Voice</div>
              <div id="coach-chat-log">
                <div class="coach-msg coach">Hi! Pick a gentle routine above, or ask me a wellness question anytime.</div>
              </div>
              <div class="coach-input-row">
                <button type="button" class="coach-icon-btn" id="coach-mic-btn" title="Speak">&#127908;</button>
                <input type="text" id="coach-text-input" placeholder="e.g., Log my vitamins, or Next..." />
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
      return `<button type="button" class="coach-routine-btn" data-routine-id="${esc(r.id)}">
        <div>
          <div style="font-weight:700; font-size:0.92rem; color:#1F2421;">${esc(r.title)}</div>
          <div style="font-size:0.78rem; color:#666B68;">${esc(r.category)} &bull; ~${mins} min</div>
        </div>
        <span style="color:#F37021; font-weight:800;">Start &rarr;</span>
      </button>`;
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
          if (status) status.textContent = '2D Studio Ready';
        }
      });
      if (ok) {
        stageMounted = true;
        return true;
      }
    }
    if (status) status.textContent = '2D Studio Ready';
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
        return;
      }
      is3dView = true;
      if (window.Coach3D && window.Coach3D.resume) window.Coach3D.resume();
      if (stage2d) stage2d.style.display = 'none';
      if (camStrip) camStrip.style.display = 'flex';
      if (toggleBtn) toggleBtn.textContent = '2D Portrait';
      if (window.Coach3D && typeof window.Coach3D.resize === 'function') {
        setTimeout(() => window.Coach3D.resize(), 40);
      }
    } else {
      is3dView = false;
      if (host3d) host3d.style.display = 'none';
      if (stage2d) stage2d.style.display = 'flex';
      if (camStrip) camStrip.style.display = 'none';
      if (toggleBtn) toggleBtn.textContent = '3D Demo View';
      if (window.Coach3D && window.Coach3D.pause) window.Coach3D.pause();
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
      if (window.Coach3D && window.Coach3D.resume) window.Coach3D.resume();
    }
  }

  function closeDrawer() {
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
    isOpen = false;
    if (window.Coach3D && window.Coach3D.pause) window.Coach3D.pause();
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

  function updateSession(info) {
    const activeCard = document.getElementById('coach-active-card');
    const routinesCard = document.getElementById('coach-routines-card');
    const wakeBtn = document.getElementById('coach-wakeword-btn');
    const micBtn = document.getElementById('coach-mic-btn');

    if (wakeBtn) {
      wakeBtn.textContent = info.wakeWordEnabled ? 'Hey Coach: On' : 'Hey Coach: Off';
    }
    if (micBtn) {
      micBtn.style.background = info.isListening ? '#78BE20' : '#F37021';
    }

    const hud = document.getElementById('coach-stage-hud');
    if (hud) {
      if (info.routine && info.step) {
        const total = Number(info.step.duration) || 40;
        hud.style.display = 'flex';
        document.getElementById('coach-hud-step').textContent = `Step ${info.stepIndex + 1} of ${info.totalSteps}`;
        document.getElementById('coach-hud-name').textContent = info.step.name;
        document.getElementById('coach-hud-time').textContent =
          `${Math.floor(info.secondsLeft / 60)}:${String(info.secondsLeft % 60).padStart(2, '0')}`;
        const bar = document.getElementById('coach-hud-bar');
        if (bar) bar.style.width = `${Math.max(0, Math.min(100, ((total - info.secondsLeft) / total) * 100))}%`;
        const key = `${info.routine.id}:${info.stepIndex}`;
        if (key !== lastStepKey) {
          lastStepKey = key;
          try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
        }
      } else {
        hud.style.display = 'none';
        lastStepKey = '';
      }
    }

    if (!activeCard || !routinesCard) return;

    if (info.routine && info.step) {
      activeCard.style.display = 'block';
      routinesCard.style.display = 'none';
      document.getElementById('coach-step-title').textContent =
        `Step ${info.stepIndex + 1}/${info.totalSteps}: ${info.step.name}`;
      document.getElementById('coach-step-sub').textContent = info.step.cue || '';
      const mins = Math.floor(info.secondsLeft / 60);
      const secs = String(info.secondsLeft % 60).padStart(2, '0');
      document.getElementById('coach-timer-display').textContent = `${mins}:${secs}`;
      document.getElementById('coach-playpause-btn').textContent = info.isRunning ? 'Pause' : 'Resume';
    } else {
      activeCard.style.display = 'none';
      routinesCard.style.display = 'block';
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
