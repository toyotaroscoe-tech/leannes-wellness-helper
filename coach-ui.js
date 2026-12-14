(function () {
  if (window.__CoachUIMounted) return;
  window.__CoachUIMounted = true;

  var GREETING_TEXT = "Hi Leanne! It's good to see you. How are you feeling today?";

  var POSE_IMAGES = {
    idle: 'coach-full.png',
    arms: 'coach-pose-arms.png',
    sidebend: 'coach-pose-sidebend.png',
    squat: 'coach-pose-squat.png',
    breathe: 'coach-pose-breathe.png'
  };

  var POSE_VIDEOS = {
    idle: 'coach-idle.mp4',
    arms: 'coach-arms.mp4',
    squat: 'coach-squat.mp4',
    breathe: 'coach-breathe.mp4'
  };

  var EXPR_IMAGES = {
    smile: 'coach-avatar-hd.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png'
  };

  var state = {
    isOpen: false,
    viewMode: 'meet',
    tvMode: false,
    speaking: false,
    audioLevel: 0,
    audioStarted: false,
    expression: 'smile',
    poseKey: 'idle',
    isStaticHold: false,
    holdPaused: false,
    routineActive: false,
    routinePaused: false,
    stepTitle: '',
    totalSec: 30,
    remSec: 30,
    availableVideos: {},
    greetedOnce: false
  };

  var els = {};
  var silenceTimer = null;
  var holdWatchdog = null;

  function probeVideoAvailability() {
    Object.keys(POSE_VIDEOS).forEach(function (key) {
      var url = POSE_VIDEOS[key];
      fetch(url, { method: 'HEAD' }).then(function (res) {
        if (res.ok) {
          state.availableVideos[key] = true;
          if (state.viewMode === 'full' && state.poseKey === key) {
            applyStageVisuals();
          }
        }
      }).catch(function () {});
    });
  }

  function classifyExercise(stepTitle) {
    var t = String(stepTitle || '').toLowerCase();
    var poseKey = 'idle';
    var isStaticHold = false;

    if (/squat|chair|knee|calf|heel|balance|march|leg/.test(t)) {
      poseKey = 'squat';
      isStaticHold = false;
    } else if (/roll|circle/.test(t)) {
      poseKey = 'arms';
      isStaticHold = false;
    } else if (/breathe|breath|calm|chest|unwind|relax/.test(t)) {
      poseKey = 'breathe';
      isStaticHold = false;
    } else if (/side|bend|twist|torso/.test(t)) {
      poseKey = 'arms';
      isStaticHold = true;
    } else if (/neck|tilt/.test(t)) {
      poseKey = 'breathe';
      isStaticHold = true;
    } else if (/arm|reach|overhead|stretch|shoulder/.test(t)) {
      poseKey = 'arms';
      isStaticHold = true;
    }

    return { poseKey: poseKey, isStaticHold: isStaticHold };
  }

  function injectStyles() {
    if (document.getElementById('coach-ui-styles')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-styles';
    style.textContent = [
      '#coach-drawer-overlay{position:fixed;inset:0;background:rgba(15,23,42,.52);backdrop-filter:blur(4px);z-index:9998;display:none;align-items:center;justify-content:center;padding:12px;}',
      '#coach-drawer-overlay.open{display:flex;}',
      '#coach-drawer-card{width:100%;max-width:580px;max-height:92vh;background:#fffaf5;border-radius:24px;box-shadow:0 24px 60px rgba(15,23,42,.28);display:flex;flex-direction:column;overflow:hidden;border:1px solid #fed7aa;font-family:system-ui,-apple-system,sans-serif;}',
      '#coach-drawer-card.tv-mode{max-width:960px;max-height:96vh;}',
      '.coach-header{background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;}',
      '.coach-header-title{font-weight:800;font-size:1.08rem;line-height:1.2;}',
      '.coach-header-sub{font-size:.8rem;opacity:.92;}',
      '.coach-header-actions{display:flex;align-items:center;gap:8px;}',
      '.coach-tv-btn{background:rgba(255,255,255,.2);color:#fff;border:1px solid rgba(255,255,255,.45);border-radius:999px;padding:6px 13px;font-size:.82rem;font-weight:700;cursor:pointer;transition:all .18s ease;}',
      '.coach-tv-btn.active{background:#fff;color:#ea580c;border-color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.15);}',
      '.coach-close-btn{background:rgba(255,255,255,.22);color:#fff;border:none;width:32px;height:32px;border-radius:50%;font-size:1rem;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;}',
      '.coach-stage-wrap{position:relative;width:100%;height:260px;background:radial-gradient(circle at 50% 42%,#f5f2ed 0%,#e5dfd6 68%,#d6cfc4 100%);overflow:hidden;border-bottom:1px solid #fed7aa;flex-shrink:0;}',
      '#coach-drawer-card.tv-mode .coach-stage-wrap{height:430px;}',
      '.coach-media-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:opacity .45s ease,transform .55s cubic-bezier(.22,1,.36,1);pointer-events:none;}',
      '.coach-full-video{transform:scale(1.07);transform-origin:center 44%;}',
      '.coach-stage-hud-top{position:absolute;top:10px;left:10px;right:10px;display:flex;align-items:center;justify-content:space-between;gap:8px;z-index:6;pointer-events:none;}',
      '.coach-live-pill{background:rgba(15,23,42,.72);color:#fff;backdrop-filter:blur(6px);border-radius:999px;padding:5px 11px;font-size:.76rem;font-weight:700;display:inline-flex;align-items:center;gap:6px;}',
      '.coach-live-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.28);}',
      '.coach-eq{display:inline-flex;align-items:flex-end;gap:2px;height:11px;margin-left:2px;}',
      '.coach-eq span{width:2.5px;height:3px;background:#86efac;border-radius:2px;transition:height .09s ease;}',
      '.coach-timer-hud{background:rgba(15,23,42,.78);color:#fff;backdrop-filter:blur(6px);border-radius:999px;padding:5px 12px;font-size:.82rem;font-weight:800;display:none;align-items:center;gap:6px;letter-spacing:.02em;}',
      '.coach-timer-hud.visible{display:inline-flex;}',
      '.coach-timer-badge{background:#f97316;color:#fff;font-size:.68rem;padding:2px 7px;border-radius:999px;text-transform:uppercase;}',
      '#coach-greet-pill{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:8;background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;border:2px solid #fff;border-radius:999px;padding:11px 20px;font-size:.94rem;font-weight:800;box-shadow:0 10px 26px rgba(234,88,12,.38);cursor:pointer;display:inline-flex;align-items:center;gap:8px;}',
      '#coach-greet-pill.hidden{display:none;}',
      '.coach-view-bar{position:absolute;bottom:12px;left:50%;transform:translateX(-50%);z-index:7;display:inline-flex;background:rgba(255,255,255,.92);backdrop-filter:blur(6px);padding:4px;border-radius:999px;box-shadow:0 4px 14px rgba(15,23,42,.14);border:1px solid rgba(251,146,60,.35);gap:4px;}',
      '.coach-view-btn{border:none;background:transparent;color:#475569;font-size:.78rem;font-weight:700;padding:5px 12px;border-radius:999px;cursor:pointer;transition:all .16s ease;}',
      '.coach-view-btn.active{background:#ea580c;color:#fff;box-shadow:0 2px 6px rgba(234,88,12,.3);}',
      '.coach-progress-track{position:absolute;left:0;right:0;bottom:0;height:4px;background:rgba(15,23,42,.15);z-index:7;display:none;}',
      '.coach-progress-track.visible{display:block;}',
      '.coach-progress-fill{height:100%;width:100%;background:linear-gradient(90deg,#22c55e,#f97316);transition:width .35s linear;}',
      '.coach-body{padding:16px 18px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;}',
      '.coach-section-label{font-size:.76rem;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#9a3412;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;}',
      '.coach-ask-row{display:flex;gap:8px;align-items:center;}',
      '#coach-ask-input{flex:1;padding:10px 13px;border-radius:12px;border:1.5px solid #fed7aa;font-size:.92rem;background:#fff;outline:none;}',
      '#coach-ask-input:focus{border-color:#f97316;}',
      '.coach-btn{border:none;border-radius:12px;padding:10px 14px;font-weight:700;font-size:.86rem;cursor:pointer;transition:transform .1s ease;}',
      '.coach-btn:active{transform:scale(.97);}',
      '.coach-btn-primary{background:#ea580c;color:#fff;}',
      '.coach-btn-soft{background:#ffedd5;color:#9a3412;}',
      '#coach-reply-box{background:#fff;border:1px solid #fed7aa;border-radius:14px;padding:11px 14px;font-size:.9rem;line-height:1.45;color:#1e293b;display:none;}',
      '#coach-reply-box.visible{display:block;}',
      '#coach-active-step-card{background:linear-gradient(135deg,#fff7ed,#ffedd5);border:1.5px solid #fb923c;border-radius:16px;padding:13px 15px;display:none;flex-direction:column;gap:8px;}',
      '#coach-active-step-card.visible{display:flex;}',
      '.coach-step-controls{display:flex;gap:8px;flex-wrap:wrap;}',
      '#coach-routines-list{display:grid;grid-template-columns:1fr;gap:8px;}',
      '.coach-voice-toggle{background:#fff;border:1px solid #fed7aa;border-radius:14px;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:700;font-size:.86rem;color:#9a3412;}',
      '#coach-voice-panel{display:none;flex-direction:column;gap:10px;background:#fff;border:1px solid #fed7aa;border-radius:14px;padding:12px 14px;}',
      '#coach-voice-panel.open{display:flex;}'
    ].join('');
    document.head.appendChild(style);
  }

  function buildDrawer() {
    if (document.getElementById('coach-drawer-overlay')) return;
    injectStyles();

    var overlay = document.createElement('div');
    overlay.id = 'coach-drawer-overlay';
    overlay.innerHTML = [
      '<div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">',
      '  <div class="coach-header">',
      '    <div>',
      '      <div class="coach-header-title">Leanne’s Wellness Coach</div>',
      '      <div class="coach-header-sub">Gentle Movement &amp; Everyday Support</div>',
      '    </div>',
      '    <div class="coach-header-actions">',
      '      <button type="button" id="coach-tv-btn" class="coach-tv-btn">TV View</button>',
      '      <button type="button" id="coach-close-btn" class="coach-close-btn" aria-label="Close">✕</button>',
      '    </div>',
      '  </div>',
      '  <div class="coach-stage-wrap" id="coach-stage-wrap">',
      '    <img id="coach-portrait-img" class="coach-media-layer" src="coach-avatar-hd.png" alt="Wellness Coach" />',
      '    <video id="coach-talk-video" class="coach-media-layer" src="coach-talk.mp4" muted playsinline loop preload="auto" style="opacity:0;"></video>',
      '    <img id="coach-full-img" class="coach-media-layer" src="coach-full.png" alt="Full Body Coach" style="opacity:0;" />',
      '    <video id="coach-full-video" class="coach-media-layer coach-full-video" muted playsinline preload="auto" style="opacity:0;"></video>',
      '    <div class="coach-stage-hud-top">',
      '      <div class="coach-live-pill">',
      '        <span class="coach-live-dot"></span>',
      '        <span id="coach-status-text">LIVE • Coach Ready</span>',
      '        <span class="coach-eq" id="coach-eq"><span></span><span></span><span></span><span></span></span>',
      '      </div>',
      '      <div class="coach-timer-hud" id="coach-timer-hud">',
      '        <span id="coach-hud-sec">35s</span>',
      '        <span class="coach-timer-badge" id="coach-hud-mode">Hold Stretch</span>',
      '      </div>',
      '    </div>',
      '    <button type="button" id="coach-greet-pill">👋 Tap to Hear Greeting</button>',
      '    <div class="coach-view-bar">',
      '      <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '    </div>',
      '    <div class="coach-progress-track" id="coach-progress-track">',
      '      <div class="coach-progress-fill" id="coach-progress-fill"></div>',
      '    </div>',
      '  </div>',
      '  <div class="coach-body" id="coach-body">',
      '    <div>',
      '      <div class="coach-section-label"><span>Ask Coach or Log by Voice</span><span id="coach-ai-badge" style="font-size:.7rem;color:#64748b;">Offline + AI Ready</span></div>',
      '      <div class="coach-ask-row">',
      '        <input type="text" id="coach-ask-input" placeholder="Ask about energy, gentle stretches, sleep..." />',
      '        <button type="button" id="coach-ask-mic" class="coach-btn coach-btn-soft" title="Speak">🎤</button>',
      '        <button type="button" id="coach-ask-send" class="coach-btn coach-btn-primary">Send</button>',
      '      </div>',
      '      <div id="coach-reply-box" style="margin-top:8px;"></div>',
      '    </div>',
      '    <div id="coach-active-step-card">',
      '      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">',
      '        <strong id="coach-step-title" style="color:#9a3412;font-size:.95rem;">Step 1</strong>',
      '        <span id="coach-step-timer" style="background:#ea580c;color:#fff;font-weight:800;font-size:.82rem;padding:3px 10px;border-radius:999px;">35s</span>',
      '      </div>',
      '      <div id="coach-step-desc" style="font-size:.88rem;color:#334155;line-height:1.4;"></div>',
      '      <div class="coach-step-controls">',
      '        <button type="button" id="coach-step-pause" class="coach-btn coach-btn-soft">Pause</button>',
      '        <button type="button" id="coach-step-next" class="coach-btn coach-btn-soft">Next Step</button>',
      '        <button type="button" id="coach-step-done" class="coach-btn coach-btn-primary">Done</button>',
      '      </div>',
      '    </div>',
      '    <div>',
      '      <div class="coach-section-label"><span>Guided Movement Routines</span></div>',
      '      <div id="coach-routines-list"></div>',
      '    </div>',
      '    <div>',
      '      <button type="button" id="coach-voice-toggle" class="coach-voice-toggle">',
      '        <span>🎙️ Voice &amp; AI Key Setup</span>',
      '        <span id="coach-voice-arrow">Show ▼</span>',
      '      </button>',
      '      <div id="coach-voice-panel" style="margin-top:8px;">',
      '        <div id="family-voice-picker-mount"></div>',
      '        <div id="family-voice-picker"></div>',
      '        <div id="coach-fallback-keys"></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');

    document.body.appendChild(overlay);

    els.overlay = overlay;
    els.card = document.getElementById('coach-drawer-card');
    els.tvBtn = document.getElementById('coach-tv-btn');
    els.closeBtn = document.getElementById('coach-close-btn');
    els.portraitImg = document.getElementById('coach-portrait-img');
    els.talkVideo = document.getElementById('coach-talk-video');
    els.fullImg = document.getElementById('coach-full-img');
    els.fullVideo = document.getElementById('coach-full-video');
    els.statusText = document.getElementById('coach-status-text');
    els.eqBars = document.querySelectorAll('#coach-eq span');
    els.timerHud = document.getElementById('coach-timer-hud');
    els.hudSec = document.getElementById('coach-hud-sec');
    els.hudMode = document.getElementById('coach-hud-mode');
    els.greetPill = document.getElementById('coach-greet-pill');
    els.viewBtns = document.querySelectorAll('.coach-view-btn');
    els.progressTrack = document.getElementById('coach-progress-track');
    els.progressFill = document.getElementById('coach-progress-fill');
    els.voiceToggle = document.getElementById('coach-voice-toggle');
    els.voicePanel = document.getElementById('coach-voice-panel');
    els.voiceArrow = document.getElementById('coach-voice-arrow');

    els.card.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    overlay.addEventListener('click', function () {
      closeDrawer();
    });

    els.closeBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeDrawer();
    });

    els.tvBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setTvMode(!state.tvMode);
    });

    els.viewBtns.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setViewMode(btn.getAttribute('data-view') || 'meet');
      });
    });

    els.greetPill.addEventListener('click', function (e) {
      e.stopPropagation();
      els.greetPill.classList.add('hidden');
      state.greetedOnce = true;
      if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
        setSpeaking(true);
        Promise.resolve(window.FamilyVoice.speak(GREETING_TEXT)).finally(function () {
          setSpeaking(false);
        });
      }
    });

    els.voiceToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = els.voicePanel.classList.toggle('open');
      els.voiceArrow.textContent = open ? 'Hide ▲' : 'Show ▼';
      if (open && window.FamilyVoice && typeof window.FamilyVoice.mountPicker === 'function') {
        var mount = document.getElementById('family-voice-picker-mount');
        if (mount && !mount.hasChildNodes()) {
          window.FamilyVoice.mountPicker(mount);
        }
      }
    });

    if (els.talkVideo) {
      els.talkVideo.muted = true;
      els.talkVideo.playsInline = true;
    }
    if (els.fullVideo) {
      els.fullVideo.muted = true;
      els.fullVideo.playsInline = true;
    }

    startHoldWatchdog();
    startTimerSyncObserver();
    applyStageVisuals();
  }

  function startHoldWatchdog() {
    if (holdWatchdog) clearInterval(holdWatchdog);
    holdWatchdog = setInterval(function () {
      if (!els.fullVideo || state.viewMode !== 'full') return;
      if (!state.availableVideos[state.poseKey]) return;

      if (state.routinePaused) {
        if (!els.fullVideo.paused) els.fullVideo.pause();
        return;
      }

      if (state.routineActive && state.isStaticHold) {
        var dur = els.fullVideo.duration || 5;
        var holdTarget = Math.min(2.25, dur * 0.45);
        if (!state.holdPaused && els.fullVideo.currentTime >= holdTarget) {
          els.fullVideo.pause();
          state.holdPaused = true;
        }
      }
    }, 80);
  }

  function startTimerSyncObserver() {
    setInterval(function () {
      var stepTimerEl = document.getElementById('coach-step-timer');
      var stepCardEl = document.getElementById('coach-active-step-card');
      if (!stepTimerEl || !stepCardEl) return;

      var isVisible = stepCardEl.classList.contains('visible') || stepCardEl.style.display === 'flex' || stepCardEl.style.display === 'block';
      if (!isVisible) {
        if (state.routineActive) {
          onRoutineComplete();
        }
        return;
      }

      var match = String(stepTimerEl.textContent || '').match(/(\d+)/);
      if (match) {
        var sec = parseInt(match[1], 10);
        if (!isNaN(sec)) {
          if (sec > state.totalSec) state.totalSec = sec;
          state.remSec = sec;
          updateTimerHud();
        }
      }
    }, 300);
  }

  function updateTimerHud() {
    if (!els.timerHud) return;
    if (!state.routineActive) {
      els.timerHud.classList.remove('visible');
      els.progressTrack.classList.remove('visible');
      return;
    }
    els.timerHud.classList.add('visible');
    els.progressTrack.classList.add('visible');
    els.hudSec.textContent = state.remSec + 's';
    els.hudMode.textContent = state.routinePaused ? 'Paused' : (state.isStaticHold ? 'Hold Stretch' : 'Follow Pace');

    var pct = state.totalSec > 0 ? Math.max(0, Math.min(100, (state.remSec / state.totalSec) * 100)) : 100;
    els.progressFill.style.width = pct + '%';
  }

  function applyStageVisuals() {
    if (!els.portraitImg) return;

    els.viewBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-view') === state.viewMode);
    });

    var exprSrc = EXPR_IMAGES[state.expression] || EXPR_IMAGES.smile;
    if (els.portraitImg.getAttribute('src') !== exprSrc) {
      els.portraitImg.setAttribute('src', exprSrc);
    }

    var zoomTransform = state.viewMode === 'closeup' ? 'scale(1.66) translateY(14%)' : 'scale(1) translateY(0)';
    els.portraitImg.style.transform = zoomTransform;
    els.talkVideo.style.transform = zoomTransform;

    if (state.viewMode === 'full') {
      els.portraitImg.style.opacity = '0';
      els.talkVideo.style.opacity = '0';
      if (!els.talkVideo.paused) els.talkVideo.pause();

      var hasVideo = !!state.availableVideos[state.poseKey];
      var videoSrc = POSE_VIDEOS[state.poseKey] || POSE_VIDEOS.idle;
      var imgSrc = POSE_IMAGES[state.poseKey] || POSE_IMAGES.idle;

      if (hasVideo) {
        els.fullImg.style.opacity = '0';
        els.fullVideo.style.opacity = '1';
        if (els.fullVideo.getAttribute('src') !== videoSrc) {
          els.fullVideo.setAttribute('src', videoSrc);
          els.fullVideo.currentTime = 0;
          state.holdPaused = false;
        }
        els.fullVideo.loop = !state.isStaticHold;
        els.fullVideo.playbackRate = state.isStaticHold ? 0.92 : 0.82;

        if (state.routinePaused || (state.isStaticHold && state.holdPaused)) {
          if (!els.fullVideo.paused) els.fullVideo.pause();
        } else {
          els.fullVideo.play().catch(function () {});
        }
      } else {
        els.fullVideo.style.opacity = '0';
        if (!els.fullVideo.paused) els.fullVideo.pause();
        if (els.fullImg.getAttribute('src') !== imgSrc) {
          els.fullImg.setAttribute('src', imgSrc);
        }
        els.fullImg.style.opacity = '1';
      }
    } else {
      els.fullImg.style.opacity = '0';
      els.fullVideo.style.opacity = '0';
      if (!els.fullVideo.paused) els.fullVideo.pause();

      if (state.speaking) {
        els.portraitImg.style.opacity = '0';
        els.talkVideo.style.opacity = '1';
        els.talkVideo.playbackRate = 1.0;
        els.talkVideo.play().catch(function () {});
      } else {
        els.talkVideo.style.opacity = '0';
        if (!els.talkVideo.paused) {
          els.talkVideo.pause();
          els.talkVideo.currentTime = 0;
        }
        els.portraitImg.style.opacity = '1';
      }
    }

    if (state.speaking) {
      els.statusText.textContent = 'LIVE • Coach Speaking...';
    } else if (state.routineActive) {
      els.statusText.textContent = state.routinePaused
        ? 'LIVE • Routine Paused'
        : 'LIVE • ' + (state.stepTitle || 'Guided Movement');
    } else {
      els.statusText.textContent = 'LIVE • Coach Ready';
    }

    updateTimerHud();
  }

  function setViewMode(mode) {
    if (mode !== 'meet' && mode !== 'closeup' && mode !== 'full') mode = 'meet';
    state.viewMode = mode;
    applyStageVisuals();
  }

  function setTvMode(enabled) {
    state.tvMode = !!enabled;
    if (els.card) els.card.classList.toggle('tv-mode', state.tvMode);
    if (els.tvBtn) els.tvBtn.classList.toggle('active', state.tvMode);
    if (state.tvMode && state.viewMode !== 'full') {
      setViewMode('full');
    }
  }

  function setSpeaking(isSpeaking) {
    state.speaking = !!isSpeaking;
    if (!state.speaking) {
      state.audioStarted = false;
      updateEqBars(0);
    }
    applyStageVisuals();
  }

  function updateEqBars(level) {
    if (!els.eqBars) return;
    var lv = Math.max(0, Math.min(1, Number(level) || 0));
    els.eqBars.forEach(function (bar, i) {
      var h = lv > 0.03 ? Math.round(4 + lv * (8 + (i % 3) * 4)) : 3;
      bar.style.height = h + 'px';
    });
  }

  function setAudioLevel(level) {
    var lv = Number(level) || 0;
    state.audioLevel = lv;
    updateEqBars(lv);

    if (lv > 0.035) {
      state.audioStarted = true;
      if (!state.speaking) {
        state.speaking = true;
        applyStageVisuals();
      }
      if (silenceTimer) clearTimeout(silenceTimer);
      silenceTimer = setTimeout(function () {
        if (state.speaking) {
          setSpeaking(false);
        }
      }, 360);
    }
  }

  function setExpression(expr) {
    if (!EXPR_IMAGES[expr]) expr = 'smile';
    state.expression = expr;
    applyStageVisuals();
  }

  function setListening(isListening) {
    setExpression(isListening ? 'listen' : 'smile');
  }

  function onRoutineStep(stepOrTitle, durationSec) {
    var title = typeof stepOrTitle === 'object' && stepOrTitle !== null
      ? (stepOrTitle.title || stepOrTitle.name || '')
      : String(stepOrTitle || '');
    var sec = typeof stepOrTitle === 'object' && stepOrTitle !== null
      ? Number(stepOrTitle.duration || stepOrTitle.seconds || durationSec || 35)
      : Number(durationSec || 35);

    var info = classifyExercise(title);
    state.routineActive = true;
    state.routinePaused = false;
    state.stepTitle = title;
    state.poseKey = info.poseKey;
    state.isStaticHold = info.isStaticHold;
    state.holdPaused = false;
    state.totalSec = sec > 0 ? sec : 35;
    state.remSec = state.totalSec;
    state.expression = info.poseKey === 'breathe' ? 'calm' : 'smile';

    if (els.fullVideo) {
      els.fullVideo.currentTime = 0;
    }

    setViewMode('full');
  }

  function onRoutinePause(paused) {
    state.routinePaused = !!paused;
    applyStageVisuals();
  }

  function onRoutineComplete() {
    state.routineActive = false;
    state.routinePaused = false;
    state.poseKey = 'idle';
    state.isStaticHold = false;
    state.holdPaused = false;
    state.expression = 'smile';
    applyStageVisuals();
  }

  function openDrawer() {
    buildDrawer();
    state.isOpen = true;
    if (els.overlay) els.overlay.classList.add('open');
    if (els.greetPill && !state.greetedOnce) {
      els.greetPill.classList.remove('hidden');
    }
    applyStageVisuals();
  }

  function closeDrawer() {
    state.isOpen = false;
    if (els.overlay) els.overlay.classList.remove('open');
    setSpeaking(false);
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  function bindHostButtons() {
    document.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || (els.overlay && els.overlay.contains(target))) return;
      var btn = target.closest('button, a, [role="button"], .coach-fab, #coach-status-pill');
      if (!btn) return;
      var txt = String(btn.textContent || btn.getAttribute('aria-label') || '').toLowerCase();
      if (btn.id === 'coach-open-btn' || btn.id === 'coach-status-pill' || /coach ready|3d wellness coach|wellness coach/.test(txt)) {
        e.preventDefault();
        openDrawer();
      }
    }, true);
  }

  function attachVoiceListeners() {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
        clearInterval(timer);
        window.FamilyVoice.addLevelListener(function (lv) {
          setAudioLevel(lv);
        });
      } else if (tries > 40) {
        clearInterval(timer);
      }
    }, 250);
  }

  function init() {
    buildDrawer();
    probeVideoAvailability();
    bindHostButtons();
    attachVoiceListeners();
  }

  window.CoachUI = {
    init: init,
    open: openDrawer,
    openDrawer: openDrawer,
    show: openDrawer,
    close: closeDrawer,
    closeDrawer: closeDrawer,
    hide: closeDrawer,
    toggle: toggleDrawer,
    setViewMode: setViewMode,
    setTvMode: setTvMode,
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    setListening: setListening,
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    greetOnOpen: function () {
      openDrawer();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
