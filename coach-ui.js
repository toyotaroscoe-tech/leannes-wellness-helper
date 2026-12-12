(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let isTvView = false;
  let is3dView = false;
  let stageMounted = false;
  let voiceHooked = false;
  let lastStepKey = '';

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-styles')) return;
    const style = document.createElement('style');
    style.id = 'coach-ui-styles';
    style.textContent = `
      @keyframes coach-breathe {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.028); }
      }
      @keyframes coach-eq-bounce {
        0%, 100% { height: 6px; }
        50% { height: 18px; }
      }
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
        object-position: center 15%;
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
        max-height: 94vh;
        background: #F6F5F0;
        border-radius: 24px 24px 0 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        box-shadow: 0 -10px 35px rgba(0,0,0,0.25);
        padding-bottom: env(safe-area-inset-bottom, 0px);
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
        gap: 8px;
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
        padding: 14px 16px 24px;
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
        height: clamp(275px, 42vh, 360px);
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
        height: calc(100vh - 95px);
        margin-bottom: 0;
      }
      .coach-stage-toolbar {
        position: relative;
        z-index: 6;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 10px 0;
      }
      .coach-cam-strip {
        display: none;
        gap: 6px;
      }
      .coach-cam-btn {
        background: rgba(31, 36, 33, 0.78);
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
      #coach-2d-stage {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        z-index: 2;
        padding: 36px 14px 14px;
      }
      #coach-2d-ring {
        width: 176px;
        height: 176px;
        border-radius: 50%;
        padding: 5px;
        background: linear-gradient(135deg, #F37021, #78BE20);
        box-shadow: 0 10px 28px rgba(120, 190, 32, 0.28);
        animation: coach-breathe 4.2s ease-in-out infinite;
        transition: transform 0.08s ease-out, box-shadow 0.08s ease-out;
        will-change: transform;
      }
      #coach-2d-ring img {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        object-position: center 15%;
        background: #FFFFFF;
        display: block;
      }
      #coach-2d-status-row {
        margin-top: 10px;
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(255, 255, 255, 0.92);
        padding: 5px 14px;
        border-radius: 999px;
        border: 1px solid #E0DDD4;
      }
      #coach-2d-status {
        font-size: 0.82rem;
        color: #1F2421;
        font-weight: 700;
      }
      #coach-eq-bars {
        display: none;
        align-items: center;
        gap: 3px;
        height: 18px;
      }
      #coach-eq-bars.active {
        display: flex;
      }
      #coach-eq-bars span {
        width: 3px;
        height: 6px;
        border-radius: 2px;
        background: #F37021;
        animation: coach-eq-bounce 0.55s ease-in-out infinite;
      }
      #coach-eq-bars span:nth-child(2) { animation-delay: 0.12s; background: #78BE20; }
      #coach-eq-bars span:nth-child(3) { animation-delay: 0.24s; }
      #coach-eq-bars span:nth-child(4) { animation-delay: 0.36s; background: #78BE20; }
      #coach-3d-canvas-host {
        position: absolute;
        inset: 0;
        z-index: 1;
        display: none;
      }
      #coach-stage-hud {
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: 10px;
        z-index: 5;
        display: none;
        background: rgba(31, 36, 33, 0.86);
        color: #FFFFFF;
        border-radius: 14px;
        padding: 9px 12px;
        backdrop-filter: blur(4px);
      }
      .coach-hud-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.84rem;
        font-weight: 800;
      }
      .coach-hud-cue {
        font-size: 0.76rem;
        color: #E2E8F0;
        margin-top: 2px;
      }
      .coach-hud-bar {
        height: 5px;
        background: rgba(255,255,255,0.2);
        border-radius: 999px;
        overflow: hidden;
        margin-top: 6px;
      }
      .coach-hud-bar-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #78BE20, #F37021);
        transition: width 0.4s linear;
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

  function handleAudioLevel(level) {
    const ring = document.getElementById('coach-2d-ring');
    const status = document.getElementById('coach-2d-status');
    const eq = document.getElementById('coach-eq-bars');
    const stageWrap = document.getElementById('coach-stage-wrap');
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));

    if (stageWrap) stageWrap.classList.toggle('speaking', clamped > 0.03);
    if (!ring || is3dView) return;

    if (clamped > 0.03) {
      ring.style.animation = 'none';
      const scale = 1 + clamped * 0.11;
      const glow = Math.round(20 + clamped * 28);
      ring.style.transform = `scale(${scale.toFixed(3)})`;
      ring.style.boxShadow = `0 10px ${glow}px rgba(243, 112, 33, 0.55)`;
      if (status) status.textContent = 'Coach Speaking...';
      if (eq) eq.classList.add('active');
    } else {
      ring.style.transform = '';
      ring.style.animation = 'coach-breathe 4.2s ease-in-out infinite';
      ring.style.boxShadow = '0 10px 28px rgba(120, 190, 32, 0.28)';
      if (status) status.textContent = '2D Studio • Ready';
      if (eq) eq.classList.remove('active');
    }
  }

  function hookVoiceLevel() {
    if (voiceHooked || !window.FamilyVoice) return;
    voiceHooked = true;
    if (typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(handleAudioLevel);
    } else {
      const prev = window.FamilyVoice.onAudioLevel;
      window.FamilyVoice.onAudioLevel = function (lvl) {
        if (typeof prev === 'function') { try { prev(lvl); } catch (e) {} }
        handleAudioLevel(lvl);
      };
    }
  }

  function renderVoiceAndKeyPanel(wrap) {
    const savedKey = localStorage.getItem('gemini_api_key') || '';
    wrap.innerHTML = `
      <div class="coach-card" style="margin-bottom:0; border:1.5px solid #F37021;">
        <div style="font-weight:800; font-size:0.92rem; color:#D95B10; margin-bottom:6px;">Gemini API Key (Unlocks Warm AI Voice)</div>
        <div style="display:flex; gap:6px; margin-bottom:8px;">
          <input type="password" id="coach-drawer-apikey" value="${escapeHtml(savedKey)}" placeholder="Paste AIza... or AQ... Gemini key" autocomplete="off" spellcheck="false" style="flex:1; margin:0; padding:8px 10px; border-radius:10px; border:1px solid #DCD9D0; font-size:0.86rem;" />
          <button type="button" id="coach-drawer-savekey" class="coach-ctrl primary" style="flex:0 0 auto; padding:8px 14px;">Save</button>
        </div>
        <div id="coach-key-feedback" style="display:none; font-size:0.78rem; padding:7px 10px; border-radius:9px; margin-bottom:8px; line-height:1.35;"></div>
        <div id="coach-familyvoice-mount"></div>
      </div>
    `;

    const fvMount = document.getElementById('coach-familyvoice-mount');
    const feedbackEl = document.getElementById('coach-key-feedback');
    const saveBtn = document.getElementById('coach-drawer-savekey');

    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const raw = document.getElementById('coach-drawer-apikey')?.value || '';
        let result = { ok: false, key: raw.trim(), reason: 'Saved.' };
        if (window.FamilyVoice && typeof window.FamilyVoice.setApiKey === 'function') {
          result = window.FamilyVoice.setApiKey(raw);
          const inp = document.getElementById('coach-drawer-apikey');
          if (inp) {
            inp.value = result.key;
            inp.type = 'password';
          }
        } else {
          const clean = raw.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
          localStorage.setItem('gemini_api_key', clean);
          localStorage.setItem('family_app_use_gemini_voice', 'true');
          result = { ok: clean.length >= 15, key: clean, reason: 'Saved key.' };
        }

        if (feedbackEl) {
          feedbackEl.style.display = 'block';
          feedbackEl.style.background = result.ok ? '#EEF7E1' : '#FEF2F2';
          feedbackEl.style.border = `1px solid ${result.ok ? '#78BE20' : '#F87171'}`;
          feedbackEl.style.color = result.ok ? '#1F2421' : '#991B1B';
          feedbackEl.textContent = result.reason;
        }

        saveBtn.textContent = result.ok ? 'Saved!' : 'Check Key';
        setTimeout(() => { saveBtn.textContent = 'Save'; }, 1800);

        if (fvMount && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
          window.FamilyVoice.renderPicker(fvMount);
        }
      });
    }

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
              <button type="button" class="coach-cam-btn accent" id="coach-toggle-3d-btn">3D Reference</button>
              <div class="coach-cam-strip" id="coach-cam-strip">
                <button type="button" class="coach-cam-btn" id="coach-cam-full">Full Body</button>
                <button type="button" class="coach-cam-btn" id="coach-cam-meet">Close-Up</button>
              </div>
            </div>
            <div id="coach-2d-stage">
              <div id="coach-2d-ring">
                <img src="./coach-avatar.png" alt="Wellness Coach" onerror="this.style.display='none'"/>
              </div>
              <div id="coach-2d-status-row">
                <span id="coach-2d-status">2D Studio &bull; Ready</span>
                <div id="coach-eq-bars"><span></span><span></span><span></span><span></span></div>
              </div>
            </div>
            <div id="coach-3d-canvas-host"></div>
            <div id="coach-stage-hud">
              <div class="coach-hud-top">
                <span id="coach-hud-title">Step 1</span>
                <span id="coach-hud-timer" style="color:#78BE20;">0:40</span>
              </div>
              <div id="coach-hud-cue" class="coach-hud-cue"></div>
              <div class="coach-hud-bar"><div id="coach-hud-fill" class="coach-hud-bar-fill"></div></div>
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
      if (!showing) renderVoiceAndKeyPanel(wrap);
    });

    document.getElementById('coach-cam-full').addEventListener('click', () => {
      if (window.Coach3D?.setCameraPreset) window.Coach3D.setCameraPreset('full');
    });
    document.getElementById('coach-cam-meet').addEventListener('click', () => {
      if (window.Coach3D?.setCameraPreset) window.Coach3D.setCameraPreset('meet');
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
        <button type="button" class="coach-routine-btn" data-routine-id="${escapeHtml(r.id)}">
          <div>
            <div style="font-weight:700; font-size:0.92rem; color:#1F2421;">${escapeHtml(r.title)}</div>
            <div style="font-size:0.78rem; color:#666B68;">${escapeHtml(r.category)} &bull; ~${mins} min</div>
          </div>
          <span style="color:#F37021; font-weight:800;">Start &rarr;</span>
        </button>
      `;
    }).join('');

    listEl.querySelectorAll('.coach-routine-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-routine-id');
        if (coachApi) coachApi.startRoutine(id);
      });
    });
  }

  async function mount3DStage() {
    if (stageMounted) {
      if (window.Coach3D?.resize) window.Coach3D.resize();
      return true;
    }
    const host = document.getElementById('coach-3d-canvas-host');
    const status = document.getElementById('coach-2d-status');
    if (!host) return false;

    if (status) status.textContent = 'Loading 3D Reference...';
    if (window.Coach3D && typeof window.Coach3D.mount === 'function') {
      const ok = await window.Coach3D.mount(host, {
        tvMode: isTvView,
        preset: 'full',
        onFallback: () => {
          set3dMode(false);
          if (status) status.textContent = '2D Studio • Ready';
        }
      });
      if (ok) {
        stageMounted = true;
        return true;
      }
    }
    if (status) status.textContent = '2D Studio • Ready';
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
        if (toggleBtn) toggleBtn.textContent = '3D Reference';
        return;
      }
      is3dView = true;
      if (stage2d) stage2d.style.display = 'none';
      if (camStrip) camStrip.style.display = 'flex';
      if (toggleBtn) toggleBtn.textContent = '2D Portrait';
      if (window.Coach3D?.setActive) window.Coach3D.setActive(true);
      if (window.Coach3D?.resize) setTimeout(() => window.Coach3D.resize(), 40);
    } else {
      is3dView = false;
      if (host3d) host3d.style.display = 'none';
      if (stage2d) stage2d.style.display = 'flex';
      if (camStrip) camStrip.style.display = 'none';
      if (toggleBtn) toggleBtn.textContent = '3D Reference';
      if (window.Coach3D?.setActive) window.Coach3D.setActive(false);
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
    if (is3dView && window.Coach3D?.setActive) window.Coach3D.setActive(true);
  }

  function closeDrawer() {
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
    isOpen = false;
    if (window.Coach3D?.setActive) window.Coach3D.setActive(false);
  }

  function toggleTvView() {
    isTvView = !isTvView;
    const drawer = document.getElementById('coach-drawer');
    const btn = document.getElementById('coach-tv-btn');
    if (drawer) drawer.classList.toggle('tv-mode', isTvView);
    if (btn) btn.textContent = isTvView ? 'Phone View' : 'TV View';
    if (window.Coach3D?.setTvMode) window.Coach3D.setTvMode(isTvView);
    window.dispatchEvent(new Event('resize'));
  }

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
      const timeText = `${mins}:${secs}`;

      document.getElementById('coach-step-title').textContent = stepLabel;
      document.getElementById('coach-step-sub').textContent = info.step.cue || '';
      document.getElementById('coach-timer-display').textContent = timeText;
      document.getElementById('coach-playpause-btn').textContent = info.isRunning ? 'Pause' : 'Resume';

      if (hud) {
        hud.style.display = 'block';
        document.getElementById('coach-hud-title').textContent = stepLabel;
        document.getElementById('coach-hud-timer').textContent = timeText;
        document.getElementById('coach-hud-cue').textContent = info.step.cue || '';
        const totalDur = Math.max(1, Number(info.step.duration) || 40);
        const pct = Math.max(0, Math.min(100, Math.round((info.secondsLeft / totalDur) * 100)));
        document.getElementById('coach-hud-fill').style.width = `${pct}%`;
      }

      const stepKey = `${info.routine.id}:${info.stepIndex}`;
      if (stepKey !== lastStepKey) {
        lastStepKey = stepKey;
        if (navigator.vibrate) { try { navigator.vibrate(45); } catch (e) {} }
      }
    } else {
      lastStepKey = '';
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
