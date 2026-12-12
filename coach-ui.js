(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let isTvView = false;
  let voiceHooked = false;
  let isSpeaking = false;
  let silenceTimer = null;
  let watchdogTimer = null;

  const POSE_GUIDES = [
    { match: /breath|inhale|exhale|sigh|belly/i, badge: 'Slow Breathing', tip: 'Inhale gently through your nose, soften your shoulders on the exhale.' },
    { match: /neck|ear|chin|tilt/i, badge: 'Gentle Neck Release', tip: 'Keep your jaw relaxed and move slowly without forcing the stretch.' },
    { match: /shoulder|roll|shrug|chest|opener|cactus/i, badge: 'Posture & Chest', tip: 'Draw shoulder blades down and back to open up your upper chest.' },
    { match: /twist|spine|seated/i, badge: 'Seated Spinal Mobility', tip: 'Sit tall through the crown of your head before turning gently.' },
    { match: /reach|overhead|side|bend/i, badge: 'Side Body Length', tip: 'Reach comfortably upward and breathe into your ribcage.' },
    { match: /cat|cow|back|arch/i, badge: 'Spine Flow', tip: 'Coordinate each small curve of your spine with a smooth breath.' },
    { match: /ankle|calf|heel|march|balance|foot/i, badge: 'Lower-Body Circulation', tip: 'Hold a sturdy chair or wall lightly if you want extra balance.' },
    { match: /squat|stand|chair/i, badge: 'Strength & Stability', tip: 'Press evenly through both heels and move at your own comfortable pace.' }
  ];

  function getPoseGuide(stepName) {
    const name = String(stepName || '');
    for (const g of POSE_GUIDES) {
      if (g.match.test(name)) return g;
    }
    return { badge: 'Guided Movement', tip: 'Move gently within a pain-free range and breathe steadily.' };
  }

  function escapeHtml(str) {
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
      @keyframes coachIdleBreath {
        0%, 100% { transform: scale(1) translateY(0px); }
        50% { transform: scale(1.018) translateY(-2px); }
      }
      @keyframes coachEqBounce {
        0%, 100% { height: 5px; }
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
        max-height: 92vh;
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
        background: rgba(255,255,255,0.22);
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
        grid-template-columns: 1.2fr 1fr;
        gap: 18px;
        align-items: start;
      }
      #coach-stage-wrap {
        position: relative;
        width: 100%;
        height: clamp(275px, 43vh, 365px);
        background: radial-gradient(circle at 50% 25%, #FFFFFF 0%, #EFECE3 62%, #E2DDD0 100%);
        border-radius: 20px;
        border: 2px solid #E0DDD4;
        overflow: hidden;
        margin-bottom: 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      #coach-stage-wrap.speaking {
        border-color: #78BE20;
        box-shadow: 0 0 0 3px rgba(120, 190, 32, 0.28), 0 10px 26px rgba(243, 112, 33, 0.18);
      }
      #coach-drawer.tv-mode #coach-stage-wrap {
        height: calc(100vh - 95px);
        margin-bottom: 0;
      }
      #coach-portrait-card {
        position: relative;
        width: 224px;
        height: 244px;
        border-radius: 24px;
        padding: 4px;
        background: linear-gradient(145deg, #F37021, #78BE20);
        box-shadow: 0 12px 28px rgba(31, 36, 33, 0.16);
        transition: transform 0.12s ease-out, box-shadow 0.12s ease-out;
        will-change: transform;
      }
      #coach-portrait-inner {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 20px;
        overflow: hidden;
        background: #F6F5F0;
        animation: coachIdleBreath 5.2s ease-in-out infinite;
      }
      #coach-portrait-inner img,
      #coach-portrait-inner video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 16%;
        display: block;
      }
      #coach-talk-video {
        opacity: 0;
        transition: opacity 0.12s ease-in-out;
        pointer-events: none;
        z-index: 2;
      }
      #coach-talk-video.active {
        opacity: 1;
      }
      #coach-stage-footer {
        position: absolute;
        bottom: 10px;
        left: 12px;
        right: 12px;
        z-index: 6;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        pointer-events: none;
      }
      #coach-2d-status {
        font-size: 0.78rem;
        color: #1F2421;
        font-weight: 800;
        background: rgba(255, 255, 255, 0.92);
        padding: 5px 12px;
        border-radius: 999px;
        border: 1px solid #DCD9D0;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.06);
      }
      #coach-eq-bars {
        display: inline-flex;
        align-items: flex-end;
        gap: 2.5px;
        height: 16px;
      }
      #coach-eq-bars span {
        display: block;
        width: 3px;
        height: 5px;
        border-radius: 2px;
        background: #78BE20;
        transition: height 0.08s ease;
      }
      #coach-stage-wrap.speaking #coach-eq-bars span:nth-child(1) { animation: coachEqBounce 0.55s ease-in-out infinite; }
      #coach-stage-wrap.speaking #coach-eq-bars span:nth-child(2) { animation: coachEqBounce 0.42s ease-in-out 0.12s infinite; background: #F37021; }
      #coach-stage-wrap.speaking #coach-eq-bars span:nth-child(3) { animation: coachEqBounce 0.5s ease-in-out 0.24s infinite; }
      #coach-stage-wrap.speaking #coach-eq-bars span:nth-child(4) { animation: coachEqBounce 0.38s ease-in-out 0.08s infinite; background: #F37021; }

      #coach-pose-pill {
        font-size: 0.75rem;
        font-weight: 800;
        color: #FFFFFF;
        background: #F37021;
        padding: 5px 11px;
        border-radius: 999px;
        box-shadow: 0 2px 8px rgba(243, 112, 33, 0.3);
        display: none;
      }
      #coach-stage-hud {
        position: absolute;
        top: 10px;
        left: 10px;
        right: 10px;
        z-index: 6;
        display: none;
        flex-direction: column;
        gap: 5px;
        background: rgba(255, 255, 255, 0.94);
        backdrop-filter: blur(6px);
        border: 1.5px solid #78BE20;
        border-radius: 14px;
        padding: 8px 12px;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
      }
      #coach-stage-hud.active {
        display: flex;
      }
      .coach-hud-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }
      #coach-hud-title {
        font-weight: 800;
        font-size: 0.88rem;
        color: #D95B10;
      }
      #coach-hud-timer {
        font-weight: 800;
        font-size: 0.98rem;
        color: #4D880E;
        font-variant-numeric: tabular-nums;
      }
      #coach-hud-bar-bg {
        width: 100%;
        height: 6px;
        background: #E5E3DC;
        border-radius: 999px;
        overflow: hidden;
      }
      #coach-hud-bar-fill {
        height: 100%;
        width: 100%;
        background: linear-gradient(90deg, #78BE20, #F37021);
        border-radius: 999px;
        transition: width 0.35s linear;
      }
      .coach-card {
        background: #FFFFFF;
        border: 1px solid #E5E3DC;
        border-radius: 16px;
        padding: 12px 14px;
        margin-bottom: 12px;
      }
      .coach-form-tip {
        margin-top: 8px;
        padding: 8px 10px;
        border-radius: 10px;
        background: #F4FAEB;
        border-left: 3.5px solid #78BE20;
        font-size: 0.82rem;
        color: #2C3528;
        line-height: 1.35;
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

  function clearTimers() {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
    if (watchdogTimer) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  }

  function setSpeakingVisuals(active, level) {
    const wrap = document.getElementById('coach-stage-wrap');
    const card = document.getElementById('coach-portrait-card');
    const statusText = document.getElementById('coach-status-text');
    const video = document.getElementById('coach-talk-video');
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));

    if (active) {
      if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
      }
      if (!isSpeaking) {
        isSpeaking = true;
        if (wrap) wrap.classList.add('speaking');
        if (statusText) statusText.textContent = 'Coach Speaking...';
        if (video) {
          video.classList.add('active');
        }
      }
      if (video) {
        if (clamped > 0.045) {
          const rate = 0.7 + Math.min(0.65, clamped * 1.15);
          try { video.playbackRate = Number(rate.toFixed(2)); } catch (e) {}
          if (video.paused) {
            video.play().catch(() => {
              video.muted = true;
              video.play().catch(() => {});
            });
          }
        } else if (!video.paused) {
          try { video.pause(); } catch (e) {}
        }
      }
      if (card) {
        const scale = 1 + clamped * 0.04;
        const glow = Math.round(18 + clamped * 22);
        card.style.transform = `scale(${scale.toFixed(3)})`;
        card.style.boxShadow = `0 12px ${glow}px rgba(243, 112, 33, 0.42)`;
      }
    } else {
      clearTimers();
      isSpeaking = false;
      if (wrap) wrap.classList.remove('speaking');
      if (statusText) statusText.textContent = 'Studio Coach • Ready';
      if (card) {
        card.style.transform = 'scale(1)';
        card.style.boxShadow = '0 12px 28px rgba(31, 36, 33, 0.16)';
      }
      if (video) {
        video.classList.remove('active');
        try {
          video.pause();
          video.currentTime = 0;
        } catch (e) {}
      }
    }
  }

  function hookVoiceLevel() {
    if (voiceHooked || !window.FamilyVoice) return;
    voiceHooked = true;

    const handleLevel = (level) => {
      const num = Number(level) || 0;
      if (num > 0.03) {
        setSpeakingVisuals(true, num);
        if (silenceTimer) clearTimeout(silenceTimer);
        silenceTimer = setTimeout(() => {
          setSpeakingVisuals(false, 0);
        }, 260);
      } else if (isSpeaking) {
        const video = document.getElementById('coach-talk-video');
        if (video && !video.paused) {
          try { video.pause(); } catch (e) {}
        }
        if (!silenceTimer) {
          silenceTimer = setTimeout(() => {
            setSpeakingVisuals(false, 0);
          }, 260);
        }
      }
    };

    if (typeof window.FamilyVoice.onAudioLevel === 'function') {
      window.FamilyVoice.onAudioLevel(handleLevel);
    }

    if (typeof window.FamilyVoice.speak === 'function' && !window.FamilyVoice._videoWrapped) {
      const origSpeak = window.FamilyVoice.speak.bind(window.FamilyVoice);
      window.FamilyVoice.speak = function (text, opts) {
        const safeOpts = Object.assign({}, opts || {});
        const origEnd = safeOpts.onEnd;
        const wordCount = String(text || '').trim().split(/\s+/).filter(Boolean).length;
        const maxMs = Math.min(25000, Math.max(2200, wordCount * 520 + 1200));

        setSpeakingVisuals(true, 0.25);
        if (watchdogTimer) clearTimeout(watchdogTimer);
        watchdogTimer = setTimeout(() => {
          setSpeakingVisuals(false, 0);
        }, maxMs);

        safeOpts.onEnd = function () {
          setSpeakingVisuals(false, 0);
          if (typeof origEnd === 'function') origEnd();
        };
        return origSpeak(text, safeOpts);
      };
      window.FamilyVoice._videoWrapped = true;
    }

    if (typeof window.FamilyVoice.stop === 'function' && !window.FamilyVoice._stopWrapped) {
      const origStop = window.FamilyVoice.stop.bind(window.FamilyVoice);
      window.FamilyVoice.stop = function () {
        setSpeakingVisuals(false, 0);
        return origStop();
      };
      window.FamilyVoice._stopWrapped = true;
    }
  }

  function renderVoiceAndKeyPanel(wrap) {
    const savedKey = (localStorage.getItem('gemini_api_key') || '').trim();
    wrap.innerHTML = `
      <div class="coach-card" style="margin-bottom:0; border:1.5px solid #F37021;">
        <div style="font-weight:800; font-size:0.92rem; color:#D95B10; margin-bottom:4px;">Gemini API Key (Unlocks Warm AI Voice)</div>
        <div style="font-size:0.76rem; color:#555B57; margin-bottom:6px;">Paste your Google AI Studio key (starts with <b>AIza...</b> or <b>AQ...</b>) and tap Save.</div>
        <div style="display:flex; gap:6px; margin-bottom:6px;">
          <input type="password" id="coach-drawer-apikey" autocomplete="off" spellcheck="false" value="${escapeHtml(savedKey)}" placeholder="Paste AIza... or AQ... Gemini key" style="flex:1; margin:0; padding:8px 10px; border-radius:10px; border:1px solid #DCD9D0; font-size:0.84rem;" />
          <button type="button" id="coach-drawer-savekey" class="coach-ctrl primary" style="flex:0 0 auto; padding:8px 14px;">Save</button>
        </div>
        <div id="coach-key-feedback" style="font-size:0.76rem; margin-bottom:8px; font-weight:700; color:${savedKey.length >= 20 ? '#3E7A0A' : '#666B68'};">
          ${savedKey.length >= 20 ? `Saved ${savedKey.length}-character Gemini key (${escapeHtml(savedKey.slice(0, 6))}...${escapeHtml(savedKey.slice(-4))})` : 'No key saved yet.'}
        </div>
        <div id="coach-familyvoice-mount"></div>
      </div>
    `;

    const saveBtn = document.getElementById('coach-drawer-savekey');
    const feedbackEl = document.getElementById('coach-key-feedback');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const rawInput = document.getElementById('coach-drawer-apikey')?.value || '';
        const cleaned = rawInput.trim().replace(/^['"]+|['"]+$/g, '').replace(/\s+/g, '');

        localStorage.setItem('gemini_api_key', cleaned);
        if (cleaned.length >= 20) {
          localStorage.setItem('family_app_use_gemini_voice', 'true');
        }
        try {
          const raw = localStorage.getItem('leanne_wellness_data_v1');
          if (raw) {
            const parsed = JSON.parse(raw);
            parsed.apiKey = cleaned;
            localStorage.setItem('leanne_wellness_data_v1', JSON.stringify(parsed));
          }
        } catch (e) {}

        if (feedbackEl) {
          if (cleaned.length >= 20) {
            feedbackEl.style.color = '#3E7A0A';
            feedbackEl.textContent = `Saved ${cleaned.length}-character Gemini key (${cleaned.slice(0, 6)}...${cleaned.slice(-4)})!`;
          } else {
            feedbackEl.style.color = '#B42318';
            feedbackEl.textContent = `Key looks too short (${cleaned.length} chars). Make sure you copied the full key.`;
          }
        }

        const fvMount = document.getElementById('coach-familyvoice-mount');
        if (fvMount && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
          window.FamilyVoice.renderPicker(fvMount);
        }

        saveBtn.textContent = 'Saved!';
        setTimeout(() => { saveBtn.textContent = 'Save'; }, 1500);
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
            <div id="coach-stage-hud">
              <div class="coach-hud-row">
                <span id="coach-hud-title">Step 1</span>
                <span id="coach-hud-timer">0:40</span>
              </div>
              <div id="coach-hud-bar-bg">
                <div id="coach-hud-bar-fill"></div>
              </div>
            </div>

            <div id="coach-portrait-card">
              <div id="coach-portrait-inner">
                <img src="./coach-avatar.png" alt="Wellness Coach" onerror="this.style.display='none'"/>
                <video id="coach-talk-video" src="./coach-talk.mp4" muted loop playsinline webkit-playsinline preload="auto"></video>
              </div>
            </div>

            <div id="coach-stage-footer">
              <div id="coach-2d-status">
                <span id="coach-status-text">Studio Coach &bull; Ready</span>
                <span id="coach-eq-bars"><span></span><span></span><span></span><span></span></span>
              </div>
              <span id="coach-pose-pill">Guided Movement</span>
            </div>
          </div>

          <div id="coach-side-panel">
            <div id="coach-voice-picker-wrap" style="display:none; margin-bottom:12px;"></div>

            <div id="coach-active-card" class="coach-card" style="display:none;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong id="coach-step-title" style="color:#D95B10; font-size:1rem;">Step</strong>
                <span id="coach-timer-display" style="font-weight:800; font-size:1.15rem; color:#78BE20;">0:40</span>
              </div>
              <div id="coach-step-sub" style="font-size:0.86rem; color:#4A504C; margin-top:4px; line-height:1.4;"></div>
              <div id="coach-form-tip" class="coach-form-tip"></div>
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

    const video = document.getElementById('coach-talk-video');
    if (video) {
      video.defaultMuted = true;
      video.muted = true;
      video.addEventListener('error', () => {
        video.classList.remove('active');
      });
    }

    document.getElementById('coach-close-btn').addEventListener('click', closeDrawer);
    document.getElementById('coach-tv-btn').addEventListener('click', toggleTvView);

    document.getElementById('coach-voice-settings-btn').addEventListener('click', () => {
      const wrap = document.getElementById('coach-voice-picker-wrap');
      if (!wrap) return;
      const showing = wrap.style.display !== 'none';
      wrap.style.display = showing ? 'none' : 'block';
      if (!showing) {
        renderVoiceAndKeyPanel(wrap);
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

  function openDrawer() {
    injectStyles();
    buildDOM();
    hookVoiceLevel();
    renderRoutineButtons();
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.add('open');
    isOpen = true;

    const video = document.getElementById('coach-talk-video');
    if (video) {
      try { video.load(); } catch (e) {}
    }
  }

  function closeDrawer() {
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
    setSpeakingVisuals(false, 0);
    isOpen = false;
  }

  function toggleTvView() {
    isTvView = !isTvView;
    const drawer = document.getElementById('coach-drawer');
    const btn = document.getElementById('coach-tv-btn');
    if (drawer) drawer.classList.toggle('tv-mode', isTvView);
    if (btn) btn.textContent = isTvView ? 'Phone View' : 'TV View';
  }

  let lastHapticStep = -1;

  function updateSession(info) {
    const activeCard = document.getElementById('coach-active-card');
    const routinesCard = document.getElementById('coach-routines-card');
    const wakeBtn = document.getElementById('coach-wakeword-btn');
    const micBtn = document.getElementById('coach-mic-btn');
    const hud = document.getElementById('coach-stage-hud');
    const posePill = document.getElementById('coach-pose-pill');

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
      const titleStr = `Step ${info.stepIndex + 1}/${info.totalSteps}: ${info.step.name}`;
      const mins = Math.floor(info.secondsLeft / 60);
      const secs = String(info.secondsLeft % 60).padStart(2, '0');
      const timeStr = `${mins}:${secs}`;
      const totalDur = Math.max(1, Number(info.step.duration) || 40);
      const pct = Math.max(0, Math.min(100, (info.secondsLeft / totalDur) * 100));
      const guide = getPoseGuide(info.step.name);

      document.getElementById('coach-step-title').textContent = titleStr;
      document.getElementById('coach-step-sub').textContent = info.step.cue || '';
      document.getElementById('coach-timer-display').textContent = timeStr;
      document.getElementById('coach-playpause-btn').textContent = info.isRunning ? 'Pause' : 'Resume';

      const formTip = document.getElementById('coach-form-tip');
      if (formTip) formTip.textContent = guide.tip;

      if (posePill) {
        posePill.textContent = guide.badge;
        posePill.style.display = 'inline-block';
      }

      if (hud) {
        hud.classList.add('active');
        const hudTitle = document.getElementById('coach-hud-title');
        const hudTimer = document.getElementById('coach-hud-timer');
        const hudFill = document.getElementById('coach-hud-bar-fill');
        if (hudTitle) hudTitle.textContent = titleStr;
        if (hudTimer) hudTimer.textContent = timeStr;
        if (hudFill) hudFill.style.width = `${pct.toFixed(1)}%`;
      }

      if (lastHapticStep !== info.stepIndex) {
        lastHapticStep = info.stepIndex;
        if (navigator.vibrate) {
          try { navigator.vibrate(40); } catch (e) {}
        }
      }
    } else {
      activeCard.style.display = 'none';
      routinesCard.style.display = 'block';
      lastHapticStep = -1;
      if (posePill) posePill.style.display = 'none';
      if (hud) hud.classList.remove('active');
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
