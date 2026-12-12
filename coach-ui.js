(function () {
  'use strict';

  let coachApi = null;
  let isOpen = false;
  let isTvView = false;
  let voiceHooked = false;
  let lastStepKey = '';
  let videoReady = false;
  let isCurrentlySpeaking = false;
  let smoothedLvl = 0;

  const POSE_GUIDES = [
    { match: /breath|inhale|exhale|center/i, icon: '&#129496;', tip: 'Sit tall, relax shoulders down, breathe slowly through your nose.' },
    { match: /neck|tilt|head/i, icon: '&#128582;', tip: 'Keep both shoulders level; drop ear gently toward shoulder without forcing.' },
    { match: /shoulder|roll|shrug/i, icon: '&#128170;', tip: 'Circle shoulders up toward ears, back, and down with smooth control.' },
    { match: /twist|spine|spinal/i, icon: '&#129495;', tip: 'Lengthen spine on inhale, rotate ribs gently on exhale; keep hips facing forward.' },
    { match: /reach|arm|overhead|side|bend/i, icon: '&#128588;', tip: 'Reach fingertips high, keep ribs lifted, and avoid leaning forward.' },
    { match: /cat|cow|back/i, icon: '&#128049;', tip: 'Hands on knees: arch chest forward on inhale, round upper back on exhale.' },
    { match: /ankle|calf|heel|foot|toe/i, icon: '&#129462;', tip: 'Hold chair back lightly for balance; lift heels slowly and lower with control.' },
    { match: /march|walk|step/i, icon: '&#128694;', tip: 'Lift knees to a comfortable height while keeping your core steady.' },
    { match: /squat|sit|stand|chair/i, icon: '&#129681;', tip: 'Hinge hips back first, keep weight in heels, and press smoothly to stand.' }
  ];

  function getPoseGuide(step) {
    const text = `${step?.name || ''} ${step?.cue || ''}`;
    for (const g of POSE_GUIDES) {
      if (g.match.test(text)) return g;
    }
    return { icon: '&#10024;', tip: step?.cue || 'Move at an easy, pain-free pace and breathe steadily.' };
  }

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
        50% { transform: scale(1.022); }
      }
      @keyframes coach-eq-bounce {
        0%, 100% { height: 6px; }
        50% { height: 18px; }
      }
      @keyframes coach-head-talk {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        25% { transform: translateY(-1.5px) rotate(-0.7deg); }
        50% { transform: translateY(1px) rotate(0.6deg); }
        75% { transform: translateY(-1px) rotate(0.3deg); }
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
        height: clamp(290px, 44vh, 380px);
        background: linear-gradient(160deg, #FFF7F0 0%, #F6F5F0 52%, #EEF7E1 100%);
        border-radius: 20px;
        border: 2px solid #E0DDD4;
        overflow: hidden;
        margin-bottom: 12px;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      #coach-stage-wrap.speaking {
        border-color: #78BE20;
        box-shadow: 0 0 0 4px rgba(120, 190, 32, 0.22);
      }
      #coach-drawer.tv-mode #coach-stage-wrap {
        height: calc(100vh - 95px);
        margin-bottom: 0;
      }
      #coach-2d-stage {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        z-index: 2;
        padding: 14px 14px 12px;
      }
      #coach-portrait-card {
        position: relative;
        width: 100%;
        max-width: 340px;
        height: 225px;
        border-radius: 18px;
        padding: 4px;
        background: linear-gradient(135deg, #F37021, #78BE20);
        box-shadow: 0 12px 28px rgba(31, 36, 33, 0.14);
        animation: coach-breathe 4.4s ease-in-out infinite;
        transition: transform 0.08s ease-out, box-shadow 0.08s ease-out;
        will-change: transform;
        overflow: hidden;
      }
      #coach-drawer.tv-mode #coach-portrait-card {
        max-width: 480px;
        height: 62%;
      }
      #coach-portrait-inner {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 14px;
        overflow: hidden;
        background: #FFFFFF;
        transform-origin: center 45%;
      }
      #coach-portrait-inner.speaking-motion {
        animation: coach-head-talk 1.5s ease-in-out infinite;
      }
      #coach-idle-img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 12%;
        display: block;
        z-index: 1;
      }
      #coach-mouth-cavity {
        position: absolute;
        left: 48.2%;
        top: 56.2%;
        width: 10.5%;
        height: 3.4%;
        transform: translate(-50%, -50%) scaleY(0);
        border-radius: 38% 38% 52% 52%;
        background: radial-gradient(ellipse at 50% 35%, #5c1d1a 0%, #360e0c 75%, #240807 100%);
        box-shadow: inset 0 1px 1.5px rgba(255, 248, 245, 0.65);
        opacity: 0;
        pointer-events: none;
        z-index: 2;
        will-change: transform, opacity;
      }
      #coach-jaw-slice {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 12%;
        display: block;
        z-index: 3;
        pointer-events: none;
        clip-path: polygon(39% 55.6%, 58% 55.6%, 56% 73%, 48.2% 76%, 41% 73%);
        -webkit-mask-image: radial-gradient(ellipse 10.5% 10% at 48.2% 64.5%, #000 56%, transparent 100%);
        mask-image: radial-gradient(ellipse 10.5% 10% at 48.2% 64.5%, #000 56%, transparent 100%);
        will-change: transform;
      }
      #coach-talk-video {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center 12%;
        opacity: 0;
        transition: opacity 0.18s ease;
        pointer-events: none;
        z-index: 4;
        display: block;
      }
      #coach-talk-video.visible {
        opacity: 1;
      }
      #coach-2d-status-row {
        position: absolute;
        left: 12px;
        bottom: 12px;
        z-index: 5;
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(31, 36, 33, 0.86);
        color: #FFFFFF;
        padding: 5px 12px;
        border-radius: 999px;
        backdrop-filter: blur(4px);
      }
      #coach-2d-status {
        font-size: 0.78rem;
        color: #FFFFFF;
        font-weight: 700;
      }
      #coach-eq-bars {
        display: none;
        align-items: center;
        gap: 3px;
        height: 16px;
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
      #coach-stage-hud {
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: 10px;
        z-index: 6;
        display: none;
        background: rgba(31, 36, 33, 0.90);
        color: #FFFFFF;
        border-radius: 14px;
        padding: 10px 12px;
        backdrop-filter: blur(6px);
      }
      .coach-hud-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.86rem;
        font-weight: 800;
      }
      .coach-hud-cue {
        font-size: 0.78rem;
        color: #E2E8F0;
        margin-top: 3px;
        line-height: 1.35;
      }
      .coach-hud-bar {
        height: 5px;
        background: rgba(255,255,255,0.2);
        border-radius: 999px;
        overflow: hidden;
        margin-top: 7px;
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

  function setTalkingVideoState(speaking) {
    const vid = document.getElementById('coach-talk-video');
    if (!vid || !videoReady) return;

    if (speaking && !isCurrentlySpeaking) {
      isCurrentlySpeaking = true;
      vid.classList.add('visible');
      try {
        const p = vid.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (e) {}
    } else if (!speaking && isCurrentlySpeaking) {
      isCurrentlySpeaking = false;
      vid.classList.remove('visible');
      try { vid.pause(); } catch (e) {}
    }
  }

  function handleAudioLevel(level) {
    const card = document.getElementById('coach-portrait-card');
    const inner = document.getElementById('coach-portrait-inner');
    const jaw = document.getElementById('coach-jaw-slice');
    const cavity = document.getElementById('coach-mouth-cavity');
    const status = document.getElementById('coach-2d-status');
    const eq = document.getElementById('coach-eq-bars');
    const stageWrap = document.getElementById('coach-stage-wrap');

    const raw = Math.max(0, Math.min(1, Number(level) || 0));
    smoothedLvl += (raw - smoothedLvl) * 0.45;
    const clamped = smoothedLvl;
    const speaking = raw > 0.025 || clamped > 0.025;

    if (stageWrap) stageWrap.classList.toggle('speaking', speaking);
    setTalkingVideoState(speaking);

    if (inner) inner.classList.toggle('speaking-motion', speaking && !videoReady);

    if (jaw && cavity) {
      if (speaking && !videoReady) {
        const dropPx = Math.min(4.8, clamped * 8.2);
        const squeezeX = 1 - Math.min(0.025, clamped * 0.035);
        jaw.style.transform = `translateY(${dropPx.toFixed(2)}px) scaleX(${squeezeX.toFixed(3)})`;
        cavity.style.opacity = Math.min(0.88, clamped * 1.45).toFixed(2);
        cavity.style.transform = `translate(-50%, -50%) scaleY(${Math.min(1.15, clamped * 1.75).toFixed(2)})`;
      } else {
        jaw.style.transform = 'translateY(0px) scaleX(1)';
        cavity.style.opacity = '0';
        cavity.style.transform = 'translate(-50%, -50%) scaleY(0)';
      }
    }

    if (!card) return;

    if (speaking) {
      card.style.animation = 'none';
      const scale = 1 + clamped * 0.032;
      const glow = Math.round(18 + clamped * 26);
      card.style.transform = `scale(${scale.toFixed(3)})`;
      card.style.boxShadow = `0 12px ${glow}px rgba(243, 112, 33, 0.45)`;
      if (status) status.textContent = 'Coach Speaking...';
      if (eq) eq.classList.add('active');
    } else {
      card.style.transform = '';
      card.style.animation = 'coach-breathe 4.4s ease-in-out infinite';
      card.style.boxShadow = '0 12px 28px rgba(31, 36, 33, 0.14)';
      if (status) status.textContent = 'Studio Coach • Ready';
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
        <div style="font-weight:800; font-size:0.92rem; color:#D95B10; margin-bottom:6px;">Gemini API Key (Optional AI Voice Boost)</div>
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
            <div id="coach-2d-stage">
              <div id="coach-portrait-card">
                <div id="coach-portrait-inner">
                  <img id="coach-idle-img" src="./coach-avatar.png" alt="Wellness Coach" onerror="this.style.display='none'"/>
                  <div id="coach-mouth-cavity"></div>
                  <img id="coach-jaw-slice" src="./coach-avatar.png" alt="" aria-hidden="true" onerror="this.style.display='none'"/>
                  <video id="coach-talk-video" src="./coach-talk.mp4" poster="./coach-avatar.png" muted loop playsinline preload="auto"></video>
                  <div id="coach-2d-status-row">
                    <span id="coach-2d-status">Studio Coach &bull; Ready</span>
                    <div id="coach-eq-bars"><span></span><span></span><span></span><span></span></div>
                  </div>
                </div>
              </div>
            </div>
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

    const talkVid = document.getElementById('coach-talk-video');
    if (talkVid) {
      talkVid.addEventListener('loadeddata', () => { videoReady = true; });
      talkVid.addEventListener('error', () => { videoReady = false; });
    }

    document.getElementById('coach-close-btn').addEventListener('click', closeDrawer);
    document.getElementById('coach-tv-btn').addEventListener('click', toggleTvView);

    document.getElementById('coach-voice-settings-btn').addEventListener('click', () => {
      const wrap = document.getElementById('coach-voice-picker-wrap');
      if (!wrap) return;
      const showing = wrap.style.display !== 'none';
      wrap.style.display = showing ? 'none' : 'block';
      if (!showing) renderVoiceAndKeyPanel(wrap);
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
  }

  function closeDrawer() {
    setTalkingVideoState(false);
    const backdrop = document.getElementById('coach-drawer-backdrop');
    if (backdrop) backdrop.classList.remove('open');
    isOpen = false;
  }

  function toggleTvView() {
    isTvView = !isTvView;
    const drawer = document.getElementById('coach-drawer');
    const btn = document.getElementById('coach-tv-btn');
    if (drawer) drawer.classList.toggle('tv-mode', isTvView);
    if (btn) btn.textContent = isTvView ? 'Phone View' : 'TV View';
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
      const guide = getPoseGuide(info.step);
      const stepLabel = `Step ${info.stepIndex + 1}/${info.totalSteps}: ${info.step.name}`;
      const mins = Math.floor(info.secondsLeft / 60);
      const secs = String(info.secondsLeft % 60).padStart(2, '0');
      const timeText = `${mins}:${secs}`;

      document.getElementById('coach-step-title').textContent = stepLabel;
      document.getElementById('coach-step-sub').textContent = guide.tip;
      document.getElementById('coach-timer-display').textContent = timeText;
      document.getElementById('coach-playpause-btn').textContent = info.isRunning ? 'Pause' : 'Resume';

      if (hud) {
        hud.style.display = 'block';
        document.getElementById('coach-hud-title').innerHTML = `${guide.icon} ${escapeHtml(stepLabel)}`;
        document.getElementById('coach-hud-timer').textContent = timeText;
        document.getElementById('coach-hud-cue').textContent = guide.tip;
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
