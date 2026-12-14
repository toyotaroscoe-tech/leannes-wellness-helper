(function () {
  if (window.__COACH_UI_PATCHED_V75) return;
  window.__COACH_UI_PATCHED_V75 = true;

  var ASSETS = {
    jacket: 'coach-avatar-hd.png',
    fallbackPortrait: 'coach-avatar.png',
    full: 'coach-full.png',
    listen: 'coach-listen.png',
    calm: 'coach-calm.png',
    talkVideo: 'coach-talk.mp4',
    poses: {
      arms: 'coach-pose-arms.png',
      sidebend: 'coach-pose-sidebend.png',
      squat: 'coach-pose-squat.png',
      breathe: 'coach-pose-breathe.png'
    }
  };

  var VIEW_LABELS = {
    meet: 'Jacket',
    closeup: 'Close-Up',
    full: 'Full Body'
  };

  var state = {
    initialized: false,
    isOpen: false,
    viewMode: 'meet',
    prevViewBeforeRoutine: null,
    isSpeaking: false,
    isListening: false,
    expression: 'smile',
    audioLevel: 0,
    tvMode: false,
    inRoutine: false,
    isPaused: false,
    activePoseKey: null,
    poseMirrored: false,
    halfwayTimer: null,
    silenceTimer: null,
    talkWatchdog: null,
    greetedThisSession: false
  };

  var dom = {
    backdrop: null,
    drawer: null,
    stageWrap: null,
    portraitImg: null,
    fullBaseImg: null,
    fullPoseImg: null,
    talkVideo: null,
    statusPill: null,
    statusText: null,
    formBadge: null,
    viewBtns: {},
    bodyScroll: null
  };

  function injectStyles() {
    if (document.getElementById('coach-ui-styles-v75')) return;
    var style = document.createElement('style');
    style.id = 'coach-ui-styles-v75';
    style.textContent = [
      '@keyframes coachCalmBreathe {',
      '  0%, 100% { transform: scale(var(--coach-scale, 1)) translateY(0px); }',
      '  50% { transform: scale(calc(var(--coach-scale, 1) * 1.012)) translateY(-2px); }',
      '}',
      '@keyframes coachSpeakingPulse {',
      '  0%, 100% { transform: scale(var(--coach-scale, 1)) translateY(0px); }',
      '  50% { transform: scale(calc(var(--coach-scale, 1) * 1.016)) translateY(-2.5px); }',
      '}',
      '@keyframes coachEqBar {',
      '  0%, 100% { height: 4px; }',
      '  50% { height: 13px; }',
      '}',
      '#coach-drawer-backdrop {',
      '  position: fixed; inset: 0; background: rgba(15, 23, 42, 0.42);',
      '  backdrop-filter: blur(2px); z-index: 9998; display: none;',
      '  align-items: center; justify-content: center; padding: 12px;',
      '}',
      '#coach-drawer-backdrop.open { display: flex; }',
      '#coach-drawer-card {',
      '  width: 100%; max-width: 580px; max-height: 92vh; background: #ffffff;',
      '  border-radius: 20px; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.28);',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  border: 1px solid rgba(243, 112, 33, 0.25);',
      '}',
      '#coach-drawer-card.tv-mode {',
      '  max-width: 960px; max-height: 96vh;',
      '}',
      '#coach-drawer-header {',
      '  background: linear-gradient(135deg, #f37021 0%, #ea580c 100%);',
      '  color: #fff; padding: 12px 16px; display: flex; align-items: center;',
      '  justify-content: space-between; gap: 10px; flex-shrink: 0;',
      '}',
      '#coach-stage-wrap {',
      '  position: relative; width: 100%; height: 248px; flex-shrink: 0;',
      '  background: linear-gradient(180deg, #f8fafc 0%, #eef2f6 100%);',
      '  border-bottom: 1px solid #e2e8f0; overflow: hidden;',
      '  transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;',
      '}',
      '#coach-stage-wrap.view-full { height: 340px; }',
      '#coach-drawer-card.tv-mode #coach-stage-wrap.view-full { height: 460px; }',
      '#coach-stage-wrap.speaking {',
      '  box-shadow: inset 0 0 0 3px #65a30d;',
      '}',
      '.coach-stage-layer {',
      '  position: absolute; inset: 0; width: 100%; height: 100%;',
      '  object-fit: contain; object-position: center top;',
      '  transition: opacity 0.22s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);',
      '  pointer-events: none; will-change: transform, opacity;',
      '}',
      '#coach-avatar-img {',
      '  --coach-scale: 1;',
      '  animation: coachCalmBreathe 6.5s ease-in-out infinite;',
      '}',
      '#coach-avatar-img.zoom-closeup {',
      '  --coach-scale: 1.48;',
      '  transform-origin: 50% 18%;',
      '}',
      '#coach-talk-video {',
      '  opacity: 0; z-index: 3; object-fit: contain; object-position: center top;',
      '  transition: opacity 0.14s ease-out, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#coach-talk-video.visible {',
      '  opacity: 1;',
      '}',
      '#coach-talk-video.zoom-closeup {',
      '  transform: scale(1.48);',
      '  transform-origin: 50% 18%;',
      '}',
      '#coach-photo-full-base, #coach-photo-full-pose {',
      '  opacity: 0; z-index: 2;',
      '  transition: opacity 1.1s cubic-bezier(0.4, 0, 0.2, 1), transform 1.2s ease-in-out;',
      '}',
      '#coach-photo-full-base.visible, #coach-photo-full-pose.visible {',
      '  opacity: 1;',
      '}',
      '#coach-photo-full-pose.mirrored {',
      '  transform: scaleX(-1);',
      '}',
      '#coach-stage-pill {',
      '  position: absolute; top: 10px; left: 12px; z-index: 6;',
      '  background: rgba(15, 23, 42, 0.78); color: #fff;',
      '  padding: 5px 11px; border-radius: 999px; font-size: 12px;',
      '  font-weight: 600; display: flex; align-items: center; gap: 7px;',
      '  backdrop-filter: blur(4px);',
      '}',
      '#coach-stage-pill .eq-bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 13px; }',
      '#coach-stage-pill .eq-bars span {',
      '  width: 3px; height: 4px; background: #84cc16; border-radius: 2px;',
      '}',
      '#coach-stage-wrap.speaking #coach-stage-pill .eq-bars span {',
      '  animation: coachEqBar 0.42s ease-in-out infinite;',
      '}',
      '#coach-stage-wrap.speaking #coach-stage-pill .eq-bars span:nth-child(2) { animation-delay: 0.12s; }',
      '#coach-stage-wrap.speaking #coach-stage-pill .eq-bars span:nth-child(3) { animation-delay: 0.24s; }',
      '#coach-form-badge {',
      '  position: absolute; bottom: 10px; left: 12px; z-index: 6;',
      '  background: rgba(101, 163, 13, 0.92); color: #fff;',
      '  padding: 4px 10px; border-radius: 8px; font-size: 11.5px;',
      '  font-weight: 600; display: none;',
      '}',
      '#coach-view-switcher {',
      '  position: absolute; bottom: 10px; right: 12px; z-index: 6;',
      '  display: inline-flex; background: rgba(15, 23, 42, 0.82);',
      '  padding: 3px; border-radius: 999px; gap: 2px;',
      '}',
      '.coach-view-btn {',
      '  border: none; background: transparent; color: #e2e8f0;',
      '  font-size: 11.5px; font-weight: 600; padding: 4px 10px;',
      '  border-radius: 999px; cursor: pointer; transition: all 0.18s ease;',
      '}',
      '.coach-view-btn.active {',
      '  background: #f37021; color: #ffffff;',
      '}',
      '#coach-body {',
      '  flex: 1 1 auto; overflow-y: auto; padding: 14px 16px 20px;',
      '  display: flex; flex-direction: column; gap: 14px;',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function preloadAssets() {
    var urls = [
      ASSETS.jacket,
      ASSETS.full,
      ASSETS.listen,
      ASSETS.calm,
      ASSETS.poses.arms,
      ASSETS.poses.sidebend,
      ASSETS.poses.squat,
      ASSETS.poses.breathe
    ];
    urls.forEach(function (src) {
      var img = new Image();
      img.src = src;
    });
  }

  function buildDrawerDOM() {
    if (document.getElementById('coach-drawer-backdrop')) {
      dom.backdrop = document.getElementById('coach-drawer-backdrop');
      dom.drawer = document.getElementById('coach-drawer-card');
      dom.stageWrap = document.getElementById('coach-stage-wrap');
      dom.portraitImg = document.getElementById('coach-avatar-img');
      dom.fullBaseImg = document.getElementById('coach-photo-full-base');
      dom.fullPoseImg = document.getElementById('coach-photo-full-pose');
      dom.talkVideo = document.getElementById('coach-talk-video');
      dom.statusText = document.getElementById('coach-status-text');
      dom.formBadge = document.getElementById('coach-form-badge');
      dom.bodyScroll = document.getElementById('coach-body');
      return;
    }

    var backdrop = document.createElement('div');
    backdrop.id = 'coach-drawer-backdrop';
    backdrop.innerHTML = [
      '<div id="coach-drawer-card" role="dialog" aria-label="Wellness Coach">',
      '  <div id="coach-drawer-header">',
      '    <div>',
      '      <div style="font-weight:700;font-size:16px;line-height:1.2;">Wellness Coach</div>',
      '      <div style="font-size:12px;opacity:0.92;">Guided Movement &amp; Gentle Check-Ins</div>',
      '    </div>',
      '    <div style="display:flex;align-items:center;gap:8px;">',
      '      <button type="button" id="coach-tv-btn" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.45);color:#fff;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;cursor:pointer;">TV View</button>',
      '      <button type="button" id="coach-voice-key-toggle" style="background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.45);color:#fff;border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;cursor:pointer;">Voice &amp; Key</button>',
      '      <button type="button" id="coach-close-btn" aria-label="Close" style="background:rgba(255,255,255,0.22);border:none;color:#fff;width:30px;height:30px;border-radius:50%;font-size:16px;font-weight:700;cursor:pointer;">✕</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-stage-wrap">',
      '    <img id="coach-avatar-img" class="coach-stage-layer" src="' + ASSETS.jacket + '" alt="Wellness Coach" />',
      '    <img id="coach-photo-full-base" class="coach-stage-layer" src="' + ASSETS.full + '" alt="Wellness Coach Full Body" />',
      '    <img id="coach-photo-full-pose" class="coach-stage-layer" src="' + ASSETS.poses.arms + '" alt="Exercise Demonstration" />',
      '    <video id="coach-talk-video" class="coach-stage-layer" src="' + ASSETS.talkVideo + '" muted playsinline loop preload="auto"></video>',
      '    <div id="coach-stage-pill">',
      '      <span class="eq-bars"><span></span><span></span><span></span></span>',
      '      <span id="coach-status-text">Coach Ready</span>',
      '    </div>',
      '    <div id="coach-form-badge"></div>',
      '    <div id="coach-view-switcher">',
      '      <button type="button" class="coach-view-btn active" data-view="meet">Jacket</button>',
      '      <button type="button" class="coach-view-btn" data-view="closeup">Close-Up</button>',
      '      <button type="button" class="coach-view-btn" data-view="full">Full Body</button>',
      '    </div>',
      '  </div>',
      '  <div id="coach-body">',
      '    <div id="coach-voice-key-drawer" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:12px;">',
      '      <div id="family-voice-picker-mount"></div>',
      '    </div>',
      '    <div id="coach-active-routine-mount"></div>',
      '    <div id="coach-routines-mount"></div>',
      '    <div id="coach-chat-mount"></div>',
      '  </div>',
      '</div>'
    ].join('\n');

    document.body.appendChild(backdrop);

    dom.backdrop = backdrop;
    dom.drawer = document.getElementById('coach-drawer-card');
    dom.stageWrap = document.getElementById('coach-stage-wrap');
    dom.portraitImg = document.getElementById('coach-avatar-img');
    dom.fullBaseImg = document.getElementById('coach-photo-full-base');
    dom.fullPoseImg = document.getElementById('coach-photo-full-pose');
    dom.talkVideo = document.getElementById('coach-talk-video');
    dom.statusPill = document.getElementById('coach-stage-pill');
    dom.statusText = document.getElementById('coach-status-text');
    dom.formBadge = document.getElementById('coach-form-badge');
    dom.bodyScroll = document.getElementById('coach-body');

    dom.portraitImg.onerror = function () {
      if (dom.portraitImg.src.indexOf(ASSETS.fallbackPortrait) === -1) {
        dom.portraitImg.src = ASSETS.fallbackPortrait;
      }
    };

    if (dom.talkVideo) {
      dom.talkVideo.muted = true;
      dom.talkVideo.playsInline = true;
      dom.talkVideo.setAttribute('muted', '');
      dom.talkVideo.setAttribute('playsinline', '');
      try { dom.talkVideo.load(); } catch (e) {}
    }

    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeDrawer();
    });

    document.getElementById('coach-close-btn').addEventListener('click', closeDrawer);

    document.getElementById('coach-tv-btn').addEventListener('click', function () {
      setTvMode(!state.tvMode);
    });

    document.getElementById('coach-voice-key-toggle').addEventListener('click', function () {
      var panel = document.getElementById('coach-voice-key-drawer');
      if (!panel) return;
      var willShow = panel.style.display === 'none';
      panel.style.display = willShow ? 'block' : 'none';
      if (willShow && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
        var mount = document.getElementById('family-voice-picker-mount');
        if (mount && !mount.innerHTML.trim()) {
          window.FamilyVoice.renderPicker(mount);
        }
      }
    });

    var btns = backdrop.querySelectorAll('.coach-view-btn');
    btns.forEach(function (btn) {
      var mode = btn.getAttribute('data-view');
      dom.viewBtns[mode] = btn;
      btn.addEventListener('click', function () {
        setViewMode(mode);
      });
    });
  }

  function syncTalkVideoPlayback() {
    if (!dom.talkVideo) return;
    var shouldPlayVideo = state.isSpeaking && (state.viewMode === 'meet' || state.viewMode === 'closeup');

    if (shouldPlayVideo) {
      dom.talkVideo.muted = true;
      dom.talkVideo.playsInline = true;
      if (state.viewMode === 'closeup') {
        dom.talkVideo.classList.add('zoom-closeup');
      } else {
        dom.talkVideo.classList.remove('zoom-closeup');
      }
      if (dom.talkVideo.paused) {
        try {
          if (dom.talkVideo.ended || dom.talkVideo.currentTime > 7.5) {
            dom.talkVideo.currentTime = 0;
          }
          var p = dom.talkVideo.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (e) {}
      }
      dom.talkVideo.classList.add('visible');
    } else {
      dom.talkVideo.classList.remove('visible');
      if (!dom.talkVideo.paused) {
        try {
          dom.talkVideo.pause();
          dom.talkVideo.currentTime = 0;
        } catch (e) {}
      }
    }
  }

  function renderStageVisuals() {
    if (!dom.stageWrap) return;

    Object.keys(dom.viewBtns).forEach(function (k) {
      if (dom.viewBtns[k]) {
        dom.viewBtns[k].classList.toggle('active', k === state.viewMode);
      }
    });

    if (state.viewMode === 'full') {
      dom.stageWrap.classList.add('view-full');
      dom.portraitImg.style.opacity = '0';
      dom.fullBaseImg.classList.add('visible');

      if (state.activePoseKey && ASSETS.poses[state.activePoseKey]) {
        var targetSrc = ASSETS.poses[state.activePoseKey];
        if (dom.fullPoseImg.getAttribute('src') !== targetSrc) {
          dom.fullPoseImg.setAttribute('src', targetSrc);
        }
        dom.fullPoseImg.classList.toggle('mirrored', !!state.poseMirrored);
        dom.fullPoseImg.classList.add('visible');
      } else {
        dom.fullPoseImg.classList.remove('visible');
      }
    } else {
      dom.stageWrap.classList.remove('view-full');
      dom.fullBaseImg.classList.remove('visible');
      dom.fullPoseImg.classList.remove('visible');
      dom.portraitImg.style.opacity = '1';

      var desiredPortrait = ASSETS.jacket;
      if (state.expression === 'listen') desiredPortrait = ASSETS.listen;
      else if (state.expression === 'calm') desiredPortrait = ASSETS.calm;

      if (dom.portraitImg.getAttribute('src') !== desiredPortrait) {
        dom.portraitImg.setAttribute('src', desiredPortrait);
      }

      dom.portraitImg.classList.toggle('zoom-closeup', state.viewMode === 'closeup');
    }

    dom.stageWrap.classList.toggle('speaking', !!state.isSpeaking);
    if (dom.statusText) {
      if (state.isSpeaking) {
        dom.statusText.textContent = 'Coach Speaking...';
      } else if (state.isListening) {
        dom.statusText.textContent = 'Listening...';
      } else if (state.inRoutine) {
        dom.statusText.textContent = state.isPaused ? 'Routine Paused' : 'Guiding Movement';
      } else {
        dom.statusText.textContent = 'Coach Ready (' + (VIEW_LABELS[state.viewMode] || 'Jacket') + ')';
      }
    }

    syncTalkVideoPlayback();
  }

  function setSpeaking(flag) {
    var next = !!flag;
    if (state.silenceTimer) {
      clearTimeout(state.silenceTimer);
      state.silenceTimer = null;
    }

    if (next) {
      state.isSpeaking = true;
      state.expression = 'smile';
      // Safety auto-stop if an end event is ever missed by browser TTS
      state.silenceTimer = setTimeout(function () {
        setSpeaking(false);
      }, 9000);
    } else {
      state.isSpeaking = false;
      state.audioLevel = 0;
    }
    renderStageVisuals();
  }

  function setAudioLevel(lvl) {
    var num = Number(lvl) || 0;
    state.audioLevel = num;
    if (num > 0.03) {
      if (!state.isSpeaking) {
        state.isSpeaking = true;
        renderStageVisuals();
      }
      if (state.silenceTimer) clearTimeout(state.silenceTimer);
      state.silenceTimer = setTimeout(function () {
        setSpeaking(false);
      }, 420);
    }
  }

  function setViewMode(mode) {
    if (!VIEW_LABELS[mode]) mode = 'meet';
    state.viewMode = mode;
    renderStageVisuals();
  }

  function setExpression(expr) {
    state.expression = expr || 'smile';
    renderStageVisuals();
  }

  function setListening(flag) {
    state.isListening = !!flag;
    if (state.isListening && !state.isSpeaking) {
      state.expression = 'listen';
    } else if (!state.isListening && state.expression === 'listen') {
      state.expression = 'smile';
    }
    renderStageVisuals();
  }

  function setTvMode(flag) {
    state.tvMode = !!flag;
    if (dom.drawer) dom.drawer.classList.toggle('tv-mode', state.tvMode);
    var tvBtn = document.getElementById('coach-tv-btn');
    if (tvBtn) tvBtn.textContent = state.tvMode ? 'Exit TV View' : 'TV View';
    if (state.tvMode && state.viewMode !== 'full') {
      setViewMode('full');
    }
  }

  function inferPoseFromText(stepTitle, stepCue) {
    var text = ((stepTitle || '') + ' ' + (stepCue || '')).toLowerCase();
    if (/breath|inhale|exhale|calm|chest|heart|relax|center/.test(text)) {
      return { key: 'breathe', label: 'Calming Breath & Posture', twoSided: false };
    }
    if (/squat|chair|knee|leg|calf|balance|stand|march|ankle/.test(text)) {
      return { key: 'squat', label: 'Gentle Lower-Body Form', twoSided: false };
    }
    if (/side|bend|twist|neck|tilt|turn|torso|waist|hip/.test(text)) {
      return { key: 'sidebend', label: 'Gentle Side Stretch', twoSided: true };
    }
    return { key: 'arms', label: 'Overhead Reach & Shoulder Open', twoSided: false };
  }

  function onRoutineStep(stepInfo) {
    if (!state.inRoutine) {
      state.prevViewBeforeRoutine = state.viewMode;
    }
    state.inRoutine = true;
    state.isPaused = false;
    state.poseMirrored = false;

    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }

    var title = (stepInfo && (stepInfo.title || stepInfo.name)) || '';
    var cue = (stepInfo && (stepInfo.cue || stepInfo.instruction || stepInfo.text)) || '';
    var durationSec = Number(stepInfo && (stepInfo.duration || stepInfo.seconds)) || 30;
    var pose = inferPoseFromText(title, cue);

    state.activePoseKey = pose.key;
    if (pose.key === 'breathe') {
      state.expression = 'calm';
    } else {
      state.expression = 'smile';
    }

    if (dom.formBadge) {
      dom.formBadge.textContent = pose.label;
      dom.formBadge.style.display = 'block';
    }

    setViewMode('full');

    if (pose.twoSided && durationSec >= 12) {
      state.halfwayTimer = setTimeout(function () {
        if (!state.inRoutine || state.isPaused) return;
        state.poseMirrored = !state.poseMirrored;
        if (dom.formBadge) {
          dom.formBadge.textContent = pose.label + ' — Opposite Side';
        }
        renderStageVisuals();
      }, Math.round((durationSec * 1000) / 2));
    }
  }

  function onRoutinePause(paused) {
    state.isPaused = !!paused;
    renderStageVisuals();
  }

  function onRoutineComplete() {
    state.inRoutine = false;
    state.isPaused = false;
    state.activePoseKey = null;
    state.poseMirrored = false;
    state.expression = 'smile';
    if (state.halfwayTimer) {
      clearTimeout(state.halfwayTimer);
      state.halfwayTimer = null;
    }
    if (dom.formBadge) {
      dom.formBadge.style.display = 'none';
    }
    if (!state.tvMode && state.prevViewBeforeRoutine) {
      setViewMode(state.prevViewBeforeRoutine);
    } else {
      renderStageVisuals();
    }
  }

  function bindVoiceAndSpeechHooks() {
    // 1. Bind FamilyVoice level listener if available
    if (window.FamilyVoice && typeof window.FamilyVoice.addLevelListener === 'function') {
      window.FamilyVoice.addLevelListener(function (lvl) {
        setAudioLevel(lvl);
      });
    }

    // 2. Wrap FamilyVoice.speak so lip motion starts immediately on call & ends cleanly
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function' && !window.FamilyVoice.__uiWrappedV75) {
      var origSpeak = window.FamilyVoice.speak.bind(window.FamilyVoice);
      window.FamilyVoice.speak = function (text, opts) {
        setSpeaking(true);
        var res;
        try {
          res = origSpeak(text, opts);
        } catch (err) {
          setSpeaking(false);
          throw err;
        }
        if (res && typeof res.then === 'function') {
          return res.then(function (val) {
            setSpeaking(false);
            return val;
          }, function (err) {
            setSpeaking(false);
            throw err;
          });
        }
        return res;
      };
      window.FamilyVoice.__uiWrappedV75 = true;
    }

    // 3. Also hook browser speechSynthesis start/end directly for zero-delay fallback sync
    if (window.speechSynthesis && typeof window.speechSynthesis.speak === 'function' && !window.speechSynthesis.__uiWrappedV75) {
      var origSynthSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = function (utterance) {
        if (utterance && typeof utterance.addEventListener === 'function') {
          utterance.addEventListener('start', function () { setSpeaking(true); });
          utterance.addEventListener('end', function () { setSpeaking(false); });
          utterance.addEventListener('error', function () { setSpeaking(false); });
        }
        setSpeaking(true);
        return origSynthSpeak(utterance);
      };
      window.speechSynthesis.__uiWrappedV75 = true;
    }
  }

  function openDrawer(opts) {
    init();
    state.isOpen = true;
    if (dom.backdrop) dom.backdrop.classList.add('open');
    renderStageVisuals();
    if ((!opts || !opts.silent) && !state.greetedThisSession) {
      greetOnOpen();
    }
  }

  function closeDrawer() {
    state.isOpen = false;
    setSpeaking(false);
    if (dom.backdrop) dom.backdrop.classList.remove('open');
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  function greetOnOpen() {
    if (state.greetedThisSession) return;
    state.greetedThisSession = true;
    var greeting = 'Hi Leanne! Ready for a gentle stretch, or a quick check-in... whenever you are.';
    setTimeout(function () {
      if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
        window.FamilyVoice.speak(greeting);
      }
    }, 180);
  }

  function init() {
    if (state.initialized) return;
    state.initialized = true;
    injectStyles();
    preloadAssets();
    buildDrawerDOM();
    bindVoiceAndSpeechHooks();
    renderStageVisuals();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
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
    setSpeaking: setSpeaking,
    setAudioLevel: setAudioLevel,
    setListening: setListening,
    setExpression: setExpression,
    onRoutineStep: onRoutineStep,
    onRoutinePause: onRoutinePause,
    onRoutineComplete: onRoutineComplete,
    setTvMode: setTvMode,
    greetOnOpen: greetOnOpen
  };
})();
