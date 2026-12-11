/* 💪 Gentle Coach add-on for Leanne's Wellness Helper
   Self-contained: injects its own scoped CSS (.gc- prefix) and DOM.
   Reads the Gemini key from localStorage "leanne_wellness_data_v1" -> apiKey.
   Integrates window.FamilyVoice (voice.js) & coach-avatar.png with graceful fallback.
   Coach progress is stored separately in "leanne_coach_v1" (never touches app data). */
(function () {
  "use strict";
  if (window.__gentleCoachLoaded) return;
  window.__gentleCoachLoaded = true;

  var APP_KEY = "leanne_wellness_data_v1";
  var COACH_KEY = "leanne_coach_v1";
  var MODEL = "gemini-2.5-flash";

  /* ---------- Built-in routines ---------- */
  var ROUTINES = [
    {
      id: "calm", emoji: "🌬️", title: "2-Minute Calm Breathing",
      sub: "Slow the breath, settle the body", color: "#78BE20",
      steps: [
        { name: "Settle In", cue: "Sit comfortably, feet flat. Rest your hands on your lap and soften your shoulders.", secs: 15 },
        { name: "Breathe In · 4", cue: "Breathe in slowly through your nose for a count of four. Let your belly rise.", secs: 4, breath: "in" },
        { name: "Hold Gently · 4", cue: "Pause softly at the top. No strain.", secs: 4, breath: "hold" },
        { name: "Breathe Out · 6", cue: "Let the air flow out slowly through your mouth, like cooling soup.", secs: 6, breath: "out" },
        { name: "Box Breathing", cue: "Continue on your own: in 4, hold 4, out 6. Follow the circle.", secs: 60, breath: "cycle" },
        { name: "Hand on Heart", cue: "Place a hand on your heart. Notice one thing you're grateful for today.", secs: 20 },
        { name: "Return", cue: "Wiggle your fingers and toes. Open your eyes when ready. Well done.", secs: 10 }
      ]
    },
    {
      id: "wake", emoji: "☀️", title: "Gentle Seated Wake-Up",
      sub: "Chair-friendly, wakes up the joints", color: "#F37021",
      steps: [
        { name: "Tall & Easy", cue: "Sit near the front of a sturdy chair. Lengthen your spine and take 3 easy breaths.", secs: 20 },
        { name: "Neck Nods", cue: "Slowly nod yes, then gently turn side to side no. Small and comfortable.", secs: 30 },
        { name: "Shoulder Rolls", cue: "Roll your shoulders up, back, and down. Big slow circles.", secs: 30 },
        { name: "Wrist & Finger Waves", cue: "Circle your wrists, then open and close your hands like starlight.", secs: 25 },
        { name: "Seated Side Reach", cue: "Reach your right arm up and over to the left, then switch. Breathe into the stretch.", secs: 40 },
        { name: "Ankle Pumps", cue: "Point and flex your feet, then circle your ankles both directions.", secs: 30 },
        { name: "Marching in Place", cue: "Lift one knee, then the other, at a gentle seated march.", secs: 30 },
        { name: "Smile & Stretch", cue: "Reach both arms overhead, take a big breath, and let it go with a smile.", secs: 15 }
      ]
    },
    {
      id: "posture", emoji: "🧍‍♀️", title: "Counter-Top Posture Reset",
      sub: "Standing at the kitchen counter", color: "#D95B10",
      steps: [
        { name: "Find Your Counter", cue: "Stand facing the counter, hands resting on the edge, feet hip-width apart.", secs: 15 },
        { name: "Chest Opener", cue: "Squeeze shoulder blades gently together and lift your chest. Release. Repeat slowly.", secs: 30 },
        { name: "Counter Push-Ups", cue: "Lean in toward the counter, then press back. Slow and steady, elbows soft.", secs: 40 },
        { name: "Hip Hinge Stretch", cue: "Walk your feet back and hinge forward with a long flat back. Feel the stretch along your spine.", secs: 30 },
        { name: "Heel Raises", cue: "Hold the counter, rise up onto your toes, and lower slowly.", secs: 30 },
        { name: "Side Leg Lifts", cue: "Hold on with one hand and lift a leg out to the side. Switch halfway.", secs: 40 },
        { name: "Tall Tree Finish", cue: "Stand tall, crown of the head reaching up. Three slow breaths. You did it!", secs: 20 }
      ]
    }
  ];

  var AI_CHIPS = ["Stiff Back & Shoulders", "Easy Balance", "Bedtime Calm", "Achy Knees & Hips", "Low Energy Boost", "Hot & Restless", "Stress Melt", "Desk Neck Relief"];

  var ENCOURAGE = [
    "Beautiful work, Leanne! 💛",
    "Your body thanks you. 🌿",
    "Gentle and strong — that's you. 💪",
    "Another kind thing you did for yourself today. ✨",
    "Proud of you. Rest and enjoy the calm. 🌸"
  ];

  /* ---------- Storage ---------- */
  function getApiKey() {
    try { var d = JSON.parse(localStorage.getItem(APP_KEY) || "{}"); return (d.apiKey || "").trim(); } catch (e) { return ""; }
  }
  function loadCoach() {
    try { var c = JSON.parse(localStorage.getItem(COACH_KEY) || "{}"); c.sessions = c.sessions || []; c.saved = c.saved || []; return c; }
    catch (e) { return { sessions: [], saved: [] }; }
  }
  function saveCoach(c) { try { localStorage.setItem(COACH_KEY, JSON.stringify(c)); } catch (e) {} }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function streak() {
    var c = loadCoach(), days = {}, n = 0, d = new Date();
    c.sessions.forEach(function (s) { days[s.day] = true; });
    if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function weekCount() {
    var cutoff = Date.now() - 7 * 864e5;
    return loadCoach().sessions.filter(function (s) { return s.t > cutoff; }).length;
  }

  /* ---------- CSS ---------- */
  var css = `
  .gc-fab{position:fixed;right:16px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:900;display:flex;align-items:center;gap:10px;padding:10px 18px 10px 10px;border:3px solid #fff;border-radius:40px;background:linear-gradient(135deg,#F37021,#D95B10);color:#fff;font:800 1.02rem/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;box-shadow:0 0 0 4px #78BE20,0 8px 22px rgba(0,0,0,.28);cursor:pointer;-webkit-tap-highlight-color:transparent;animation:gc-pulse 3s ease-in-out infinite}
  .gc-fab:active{transform:scale(.95)}
  .gc-fab-av{width:38px;height:38px;border-radius:50%;overflow:hidden;border:2px solid #fff;background:#78BE20;display:flex;align-items:center;justify-content:center;flex-shrink:0}
  .gc-fab-av img{width:100%;height:100%;object-fit:cover;display:block}
  @keyframes gc-pulse{0%,100%{box-shadow:0 0 0 4px #78BE20,0 8px 22px rgba(0,0,0,.28)}50%{box-shadow:0 0 0 8px rgba(120,190,32,.45),0 8px 22px rgba(0,0,0,.28)}}
  .gc-overlay{position:fixed;inset:0;z-index:1000;background:rgba(31,36,33,.55);display:none;align-items:flex-end;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#1F2421}
  .gc-overlay.gc-open{display:flex}
  .gc-sheet{width:100%;max-width:520px;height:94vh;height:94dvh;background:#F6F5F0;border-radius:24px 24px 0 0;display:flex;flex-direction:column;overflow:hidden;animation:gc-up .28s ease-out}
  @keyframes gc-up{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
  .gc-head{background:#F37021;color:#fff;padding:14px 54px 12px 16px;border-bottom:5px solid #78BE20;position:relative;display:flex;align-items:center;gap:12px}
  .gc-head-av{width:54px;height:54px;border-radius:50%;overflow:hidden;border:3px solid #fff;box-shadow:0 0 0 3px #78BE20;background:#78BE20;display:flex;align-items:center;justify-content:center;font-size:1.7rem;flex-shrink:0}
  .gc-head-av img{width:100%;height:100%;object-fit:cover;display:block}
  .gc-head h2{margin:0;font-size:1.3rem;font-weight:800}
  .gc-head p{margin:3px 0 0;font-size:.83rem;opacity:.96;line-height:1.3}
  .gc-x{position:absolute;top:12px;right:12px;width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.25);color:#fff;font-size:1.3rem;font-weight:700;cursor:pointer}
  .gc-tabs{display:flex;gap:6px;padding:10px 12px 0;background:#F6F5F0}
  .gc-tab{flex:1;padding:12px 6px;border:2px solid #E5E3DC;border-bottom:none;border-radius:14px 14px 0 0;background:#fff;font-weight:800;font-size:.92rem;color:#666B68;cursor:pointer}
  .gc-tab.gc-on{background:#F37021;color:#fff;border-color:#F37021}
  .gc-body{flex:1;overflow-y:auto;padding:14px 14px 30px;-webkit-overflow-scrolling:touch;border-top:3px solid #F37021}
  .gc-stats{display:flex;gap:10px;margin-bottom:14px}
  .gc-stat{flex:1;background:#fff;border:1px solid #E5E3DC;border-radius:16px;padding:10px;text-align:center}
  .gc-stat b{display:block;font-size:1.5rem;color:#F37021}
  .gc-stat span{font-size:.75rem;color:#666B68;font-weight:600}
  .gc-card{background:#fff;border:1px solid #E5E3DC;border-radius:18px;padding:14px;margin-bottom:12px;display:flex;align-items:center;gap:14px;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.04)}
  .gc-card:active{transform:scale(.98);background:#FFF8F3}
  .gc-emo{width:54px;height:54px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:1.8rem;flex-shrink:0;color:#fff}
  .gc-card h3{margin:0 0 3px;font-size:1.02rem}
  .gc-card small{color:#666B68;font-size:.82rem;line-height:1.3;display:block}
  .gc-go{margin-left:auto;font-size:1.4rem;color:#F37021;font-weight:800}
  .gc-del{margin-left:auto;border:none;background:none;color:#B03A2E;font-weight:700;font-size:.85rem;padding:6px;cursor:pointer}
  .gc-sec{font-weight:800;font-size:.95rem;margin:18px 2px 10px}
  .gc-chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}
  .gc-chip{padding:10px 14px;border-radius:22px;border:2px solid #E5E3DC;background:#fff;font-size:.9rem;font-weight:700;cursor:pointer;color:#1F2421}
  .gc-chip.gc-sel{background:#FFF0E6;border-color:#F37021;color:#D95B10}
  .gc-row{display:flex;gap:8px;margin-bottom:12px}
  .gc-seg{flex:1;padding:10px 4px;border-radius:12px;border:2px solid #E5E3DC;background:#fff;font-weight:700;font-size:.86rem;cursor:pointer;color:#1F2421}
  .gc-seg.gc-sel{border-color:#78BE20;background:#EEF7E1;color:#46780C}
  .gc-ta{width:100%;box-sizing:border-box;padding:12px;border:2px solid #E5E3DC;border-radius:14px;font:inherit;font-size:1rem;margin-bottom:12px;resize:vertical;-webkit-user-select:text;user-select:text}
  .gc-btn{width:100%;padding:16px;border:none;border-radius:16px;background:#78BE20;color:#fff;font-weight:800;font-size:1.05rem;cursor:pointer;margin-bottom:10px}
  .gc-btn:disabled{opacity:.6}
  .gc-btn2{width:100%;padding:13px;border:2px solid #F37021;border-radius:16px;background:#FFF6F0;color:#D95B10;font-weight:800;font-size:.98rem;cursor:pointer;margin-bottom:10px}
  .gc-note{background:#FFF8E8;border:1px solid #F5D9A0;border-radius:14px;padding:12px;font-size:.88rem;line-height:1.45;margin-bottom:12px}
  .gc-err{background:#FDECEA;border-color:#F2B8B0;color:#8A2A1E}
  .gc-plan{background:#fff;border:2px solid #78BE20;border-radius:18px;padding:14px;margin-bottom:12px}
  .gc-plan h3{margin:0 0 4px;font-size:1.15rem}
  .gc-plan ol{padding-left:22px;margin:10px 0}
  .gc-plan li{margin-bottom:10px;font-size:.98rem;line-height:1.45}
  .gc-plan li b{color:#D95B10}
  .gc-spin{display:inline-block;width:18px;height:18px;border:3px solid rgba(255,255,255,.5);border-top-color:#fff;border-radius:50%;animation:gc-rot .8s linear infinite;vertical-align:-3px;margin-right:8px}
  @keyframes gc-rot{to{transform:rotate(360deg)}}
  /* Player + Animated Coach Avatar */
  .gc-player{position:absolute;inset:0;background:#F6F5F0;display:none;flex-direction:column;z-index:5}
  .gc-player.gc-open{display:flex}
  .gc-ptop{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;background:#fff;border-bottom:1px solid #E5E3DC}
  .gc-ptop b{font-size:1rem;text-align:center;flex:1;padding:0 8px}
  .gc-pback{border:1px solid #E5E3DC;background:#fff;border-radius:12px;padding:8px 12px;font-weight:700;cursor:pointer;font-size:.9rem;color:#1F2421}
  .gc-bar{height:8px;background:#E5E3DC}
  .gc-barfill{height:100%;background:linear-gradient(90deg,#78BE20,#F37021);width:0;transition:width .4s}
  .gc-pmain{flex:1;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:12px 20px;text-align:center}
  .gc-coach-stage{position:relative;display:flex;flex-direction:column;align-items:center;margin:2px 0 8px}
  .gc-coach-ring{width:96px;height:96px;border-radius:50%;padding:4px;background:linear-gradient(135deg,#F37021,#78BE20);box-shadow:0 6px 18px rgba(243,112,33,.28);transition:transform .3s ease,box-shadow .3s ease}
  .gc-coach-ring img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;border:3px solid #fff;background:#FFF6F0}
  .gc-coach-ring.gc-speaking{animation:gc-talk .75s ease-in-out infinite alternate;box-shadow:0 0 0 8px rgba(120,190,32,.35),0 8px 22px rgba(243,112,33,.4)}
  @keyframes gc-talk{from{transform:scale(1)}to{transform:scale(1.07)}}
  .gc-coach-badge{margin-top:-10px;background:#fff;border:2px solid #78BE20;color:#46780C;font-size:.74rem;font-weight:800;padding:3px 10px;border-radius:20px;box-shadow:0 2px 6px rgba(0,0,0,.08);display:flex;align-items:center;gap:5px}
  .gc-wave{display:inline-flex;gap:2px;align-items:flex-end;height:10px}
  .gc-wave i{display:block;width:3px;height:4px;background:#F37021;border-radius:2px}
  .gc-coach-ring.gc-speaking + .gc-coach-badge .gc-wave i{animation:gc-eq .55s ease-in-out infinite alternate}
  .gc-coach-ring.gc-speaking + .gc-coach-badge .gc-wave i:nth-child(2){animation-delay:.18s}
  .gc-coach-ring.gc-speaking + .gc-coach-badge .gc-wave i:nth-child(3){animation-delay:.36s}
  @keyframes gc-eq{from{height:3px}to{height:10px}}
  .gc-stepno{font-size:.82rem;font-weight:800;color:#666B68;letter-spacing:.06em;text-transform:uppercase}
  .gc-stepname{font-size:1.55rem;font-weight:800;margin:4px 0 8px;line-height:1.2}
  .gc-ring{position:relative;width:min(54vw,210px);height:min(54vw,210px);margin:4px 0 12px}
  .gc-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
  .gc-ringtxt{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
  .gc-time{font-size:3.2rem;font-weight:800;font-variant-numeric:tabular-nums;line-height:1}
  .gc-breathlbl{font-size:.95rem;font-weight:800;color:#46780C;margin-top:4px;min-height:1.2em}
  .gc-orb{position:absolute;inset:18%;border-radius:50%;background:radial-gradient(circle,rgba(120,190,32,.35),rgba(120,190,32,0));transform:scale(.6);transition:transform 4s ease-in-out}
  .gc-cue{font-size:1.15rem;line-height:1.48;max-width:420px;margin:0 0 8px}
  .gc-replay-btn{border:1.5px solid #E5E3DC;background:#fff;color:#D95B10;font-weight:800;font-size:.82rem;padding:6px 14px;border-radius:20px;cursor:pointer;margin-bottom:8px}
  .gc-nextup{font-size:.86rem;color:#666B68}
  .gc-ctrls{display:flex;gap:10px;padding:12px 16px calc(14px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #E5E3DC}
  .gc-ctrls button{flex:1;padding:17px 8px;border-radius:18px;font-weight:800;font-size:1.05rem;cursor:pointer;border:none}
  .gc-pause{background:#F37021;color:#fff}
  .gc-next{background:#78BE20;color:#fff}
  .gc-prev{flex:0 0 60px!important;background:#fff;border:2px solid #E5E3DC!important;color:#1F2421}
  .gc-done{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;flex:1;padding:24px}
  .gc-done .gc-big{font-size:4.5rem;animation:gc-pop .6s ease-out}
  @keyframes gc-pop{0%{transform:scale(.2)}70%{transform:scale(1.15)}100%{transform:scale(1)}}
  .gc-moods{display:flex;gap:10px;justify-content:center;margin:14px 0 18px}
  .gc-mood{font-size:2rem;width:58px;height:58px;border-radius:50%;border:2px solid #E5E3DC;background:#fff;cursor:pointer}
  .gc-mood.gc-sel{border-color:#78BE20;background:#EEF7E1;transform:scale(1.1)}
  .gc-conf{position:fixed;top:-10px;width:10px;height:14px;z-index:1100;pointer-events:none;animation:gc-fall linear forwards}
  @keyframes gc-fall{to{transform:translateY(105vh) rotate(720deg);opacity:.8}}
  .gc-toggle{display:flex;align-items:center;justify-content:space-between;background:#fff;border:1px solid #E5E3DC;border-radius:14px;padding:12px 14px;margin-bottom:10px;font-weight:700;font-size:.92rem}
  .gc-toggle input{width:22px;height:22px;accent-color:#78BE20}
  .gc-voice-box{background:#fff;border:1px solid #E5E3DC;border-radius:14px;padding:12px 14px;margin-bottom:12px}
  .gc-voice-box label{display:block;font-weight:800;font-size:.88rem;margin-bottom:6px;color:#1F2421}
  .gc-voice-row{display:flex;gap:8px;align-items:center}
  .gc-voice-sel{flex:1;padding:10px;border:2px solid #E5E3DC;border-radius:12px;font:inherit;font-size:.9rem;background:#F6F5F0;color:#1F2421}
  .gc-voice-test{padding:10px 14px;border:none;border-radius:12px;background:#F37021;color:#fff;font-weight:800;font-size:.88rem;cursor:pointer;white-space:nowrap}
  .gc-picker-mount{margin-bottom:12px}
  @media (prefers-reduced-motion:reduce){.gc-fab,.gc-orb,.gc-sheet,.gc-coach-ring,.gc-wave i{animation:none!important;transition:none!important}}
  `;
  var styleEl = document.createElement("style");
  styleEl.id = "gentle-coach-styles";
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ---------- Helpers ---------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); var m = Math.floor(s / 60); return m ? m + ":" + ("0" + (s % 60)).slice(-2) : String(s); }
  function totalMins(r) { var t = 0; r.steps.forEach(function (s) { t += s.secs; }); return Math.max(1, Math.round(t / 60)); }

  function avatarMarkup(cls, fallbackEmoji) {
    return '<div class="' + cls + '"><img src="coach-avatar.png" alt="Gentle Coach" onerror="this.style.display=\'none\';this.parentNode.textContent=\'' + (fallbackEmoji || "💪") + '\'"></div>';
  }

  /* ---------- Audio & Voice (Bridged to window.FamilyVoice from voice.js) ---------- */
  var actx = null;
  function audio() {
    if (!actx) { var AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }
  function chime(kind) {
    if (!prefs().sound) return;
    var c = audio(); if (!c) return;
    var now = c.currentTime;
    var notes = kind === "done" ? [523.25, 659.25, 783.99, 1046.5] : kind === "tick" ? [880] : [659.25, 987.77];
    notes.forEach(function (f, i) {
      var t = now + i * (kind === "done" ? 0.18 : 0.14);
      [1, 2.01].forEach(function (mult, k) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = "sine"; o.frequency.value = f * mult;
        var peak = (kind === "tick" ? 0.05 : 0.18) / (k ? 4 : 1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "tick" ? 0.25 : 1.6));
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.7);
      });
    });
    if (navigator.vibrate && kind !== "tick") navigator.vibrate(kind === "done" ? [80, 60, 80, 60, 160] : 60);
  }

  function setSpeakingUI(isSpeaking) {
    var ring = $("#gc-coach-ring", player);
    var lbl = $("#gc-coach-status", player);
    if (ring) ring.classList.toggle("gc-speaking", !!isSpeaking);
    if (lbl) lbl.textContent = isSpeaking ? "Speaking…" : "With you";
  }

  if (window.FamilyVoice && typeof window.FamilyVoice.onSpeakingChange === "function") {
    window.FamilyVoice.onSpeakingChange(function (isSpeaking) {
      setSpeakingUI(isSpeaking);
    });
  }

  function stopSpeaking() {
    setSpeakingUI(false);
    if (window.FamilyVoice && typeof window.FamilyVoice.stop === "function") {
      try { window.FamilyVoice.stop(); } catch (e) {}
    }
    if ("speechSynthesis" in window) {
      try { speechSynthesis.cancel(); } catch (e) {}
    }
  }

  function speak(text, force) {
    if (!force && !prefs().voice) return;
    if (window.FamilyVoice && typeof window.FamilyVoice.speak === "function") {
      try {
        window.FamilyVoice.speak(text, { apiKey: getApiKey() });
        return;
      } catch (e) {}
    }
    if (!("speechSynthesis" in window)) { setSpeakingUI(false); return; }
    try {
      setSpeakingUI(true);
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var c = loadCoach();
      if (c.voiceURI) {
        var found = speechSynthesis.getVoices().filter(function (v) { return v.voiceURI === c.voiceURI; })[0];
        if (found) u.voice = found;
      }
      u.rate = 0.92; u.pitch = 1.04;
      u.onend = function () { setSpeakingUI(false); };
      u.onerror = function () { setSpeakingUI(false); };
      speechSynthesis.speak(u);
    } catch (e) { setSpeakingUI(false); }
  }

  function prefs() { var c = loadCoach(); return { sound: c.sound !== false, voice: c.voice !== false }; }

  /* ---------- Wake lock while a routine runs ---------- */
  var wl = null;
  function lockOn() { if ("wakeLock" in navigator) navigator.wakeLock.request("screen").then(function (l) { wl = l; }).catch(function () {}); }
  function lockOff() { if (wl) { wl.release().catch(function () {}); wl = null; } }

  /* ---------- DOM ---------- */
  var fab = document.createElement("button");
  fab.type = "button"; fab.className = "gc-fab"; fab.setAttribute("aria-label", "Open Gentle Coach");
  fab.innerHTML = avatarMarkup("gc-fab-av", "💪") + "<span>Gentle Coach</span>";
  document.body.appendChild(fab);

  var ov = document.createElement("div");
  ov.className = "gc-overlay"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  ov.innerHTML =
    '<div class="gc-sheet" style="position:relative">' +
      '<div class="gc-head">' +
        avatarMarkup("gc-head-av", "💪") +
        '<div><h2>Gentle Coach</h2><p id="gc-greet"></p></div>' +
        '<button type="button" class="gc-x" aria-label="Close">✕</button>' +
      '</div>' +
      '<div class="gc-tabs"><button type="button" class="gc-tab gc-on" data-tab="routines">🌿 Routines</button><button type="button" class="gc-tab" data-tab="ai">✨ AI Trainer</button></div>' +
      '<div class="gc-body" id="gc-body"></div>' +
      '<div class="gc-player" id="gc-player"></div>' +
    "</div>";
  document.body.appendChild(ov);

  var body = $("#gc-body", ov), player = $("#gc-player", ov), curTab = "routines";
  var aiState = { focus: [], energy: "Gentle", mins: 5, plan: null, loading: false, error: "" };

  function greet() {
    var h = new Date().getHours();
    var g = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    $("#gc-greet", ov).textContent = g + ", Leanne — a little movement, a lot of kindness. 💛";
  }

  function openCoach() { greet(); ov.classList.add("gc-open"); document.body.style.overflow = "hidden"; render(); audio(); }
  function closeCoach() {
    if (run) stopRun();
    stopSpeaking();
    ov.classList.remove("gc-open"); document.body.style.overflow = "";
  }
  fab.addEventListener("click", openCoach);
  $(".gc-x", ov).addEventListener("click", closeCoach);
  ov.addEventListener("click", function (e) { if (e.target === ov) closeCoach(); });
  ov.querySelectorAll(".gc-tab").forEach(function (t) {
    t.addEventListener("click", function () {
      curTab = t.getAttribute("data-tab");
      ov.querySelectorAll(".gc-tab").forEach(function (x) { x.classList.toggle("gc-on", x === t); });
      render();
    });
  });

  function render() { if (curTab === "routines") renderRoutines(); else renderAI(); body.scrollTop = 0; }

  /* ---------- Tab 1 ---------- */
  function routineCard(r, i, isSaved) {
    return '<div class="gc-card" data-' + (isSaved ? "saved" : "rid") + '="' + i + '">' +
      '<div class="gc-emo" style="background:' + (r.color || "#78BE20") + '">' + (r.emoji || "✨") + "</div>" +
      "<div><h3>" + esc(r.title) + "</h3><small>" + esc(r.sub || "") + " · " + totalMins(r) + " min · " + r.steps.length + " steps</small></div>" +
      (isSaved ? '<button type="button" class="gc-del" data-del="' + i + '">Remove</button>' : '<div class="gc-go">▶</div>') +
    "</div>";
  }

  function populateFallbackVoiceList() {
    var sel = $("#gc-voice-sel", body);
    if (!sel) return;
    var c = loadCoach();
    var voices = ("speechSynthesis" in window) ? speechSynthesis.getVoices().filter(function (v) { return /^en/i.test(v.lang); }) : [];
    if (!voices.length) {
      sel.innerHTML = '<option value="">Default Gentle Voice</option>';
      return;
    }
    sel.innerHTML = '<option value="">Auto (Best Available)</option>' + voices.map(function (v) {
      return '<option value="' + esc(v.voiceURI) + '"' + (c.voiceURI === v.voiceURI ? " selected" : "") + '>' + esc(v.name) + '</option>';
    }).join("");
  }

  function renderRoutines() {
    var c = loadCoach(), p = prefs(), s = streak();
    var hasFamilyVoice = window.FamilyVoice && typeof window.FamilyVoice.renderPicker === "function";
    var html =
      '<div class="gc-stats">' +
        '<div class="gc-stat"><b>' + s + (s ? " 🔥" : "") + "</b><span>day streak</span></div>" +
        '<div class="gc-stat"><b>' + weekCount() + "</b><span>this week</span></div>" +
        '<div class="gc-stat"><b>' + c.sessions.length + "</b><span>all-time</span></div>" +
      "</div>" +
      '<div class="gc-sec">Gentle Routines</div>' +
      ROUTINES.map(function (r, i) { return routineCard(r, i, false); }).join("");
    if (c.saved.length) {
      html += '<div class="gc-sec">⭐ My Saved Routines</div>' + c.saved.map(function (r, i) { return routineCard(r, i, true); }).join("");
    }
    html += '<div class="gc-sec">Coach Sound & Voice</div>' +
      '<label class="gc-toggle">🔔 Soft chime between steps<input type="checkbox" id="gc-snd"' + (p.sound ? " checked" : "") + "></label>" +
      '<label class="gc-toggle">🗣️ Read steps aloud<input type="checkbox" id="gc-voice"' + (p.voice ? " checked" : "") + "></label>";

    if (hasFamilyVoice) {
      html += '<div id="gc-fv-picker" class="gc-picker-mount"></div>';
    } else {
      html += '<div class="gc-voice-box">' +
        '<label for="gc-voice-sel">🎙️ Coach Voice Style</label>' +
        '<div class="gc-voice-row">' +
          '<select id="gc-voice-sel" class="gc-voice-sel"><option value="">Loading voices…</option></select>' +
          '<button type="button" class="gc-voice-test" id="gc-voice-test">▶ Test</button>' +
        '</div>' +
      '</div>';
    }

    html += '<div class="gc-note">Move slowly and only within comfort. If anything hurts, feels dizzy, or doesn\'t feel right — stop and rest. 💛</div>';
    body.innerHTML = html;

    if (hasFamilyVoice) {
      window.FamilyVoice.renderPicker($("#gc-fv-picker", body), {
        apiKey: getApiKey(),
        sampleText: "Hi Leanne! Take a nice slow breath. You're doing wonderful today."
      });
    } else {
      populateFallbackVoiceList();
      if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = populateFallbackVoiceList;
      $("#gc-voice-sel", body).addEventListener("change", function () {
        var c2 = loadCoach(); c2.voiceURI = this.value; saveCoach(c2);
      });
      $("#gc-voice-test", body).addEventListener("click", function () {
        chime("step");
        speak("Hi Leanne, take a nice slow breath. You're doing wonderful today.", true);
      });
    }

    body.querySelectorAll("[data-rid]").forEach(function (el) { el.addEventListener("click", function () { startRun(ROUTINES[+el.getAttribute("data-rid")]); }); });
    body.querySelectorAll("[data-saved]").forEach(function (el) { el.addEventListener("click", function (e) { if (e.target.hasAttribute("data-del")) return; startRun(loadCoach().saved[+el.getAttribute("data-saved")]); }); });
    body.querySelectorAll("[data-del]").forEach(function (b) { b.addEventListener("click", function (e) { e.stopPropagation(); if (!confirm("Remove this saved routine?")) return; var c2 = loadCoach(); c2.saved.splice(+b.getAttribute("data-del"), 1); saveCoach(c2); renderRoutines(); }); });
    $("#gc-snd", body).addEventListener("change", function () { var c2 = loadCoach(); c2.sound = this.checked; saveCoach(c2); if (this.checked) chime("step"); });
    $("#gc-voice", body).addEventListener("change", function () { var c2 = loadCoach(); c2.voice = this.checked; saveCoach(c2); if (this.checked) speak("Hi Leanne! I'll guide you through each step.", true); else stopSpeaking(); });
  }

  /* ---------- Player ---------- */
  var run = null;
  var CIRC = 2 * Math.PI * 88;

  function startRun(r) {
    if (!r || !r.steps || !r.steps.length) return;
    audio(); lockOn();
    run = { r: r, i: 0, left: r.steps[0].secs, paused: false, timer: null, last: 0, started: Date.now() };
    player.classList.add("gc-open");
    drawStep(true);
    tickLoop();
  }
  function stopRun() {
    if (run && run.timer) cancelAnimationFrame(run.timer);
    run = null; player.classList.remove("gc-open"); player.innerHTML = ""; lockOff();
    stopSpeaking();
  }
  function drawStep(announce) {
    var r = run.r, st = r.steps[run.i], nx = r.steps[run.i + 1];
    player.innerHTML =
      '<div class="gc-ptop"><button type="button" class="gc-pback" id="gc-quit">✕ End</button><b>' + (r.emoji || "") + " " + esc(r.title) + '</b><span style="width:62px"></span></div>' +
      '<div class="gc-bar"><div class="gc-barfill" id="gc-bar"></div></div>' +
      '<div class="gc-pmain">' +
        '<div class="gc-coach-stage">' +
          '<div class="gc-coach-ring" id="gc-coach-ring"><img src="coach-avatar.png" alt="Gentle Coach" onerror="this.style.display=\'none\'"></div>' +
          '<div class="gc-coach-badge"><span class="gc-wave"><i></i><i></i><i></i></span><span id="gc-coach-status">With you</span></div>' +
        '</div>' +
        '<div class="gc-stepno">Step ' + (run.i + 1) + " of " + r.steps.length + "</div>" +
        '<div class="gc-stepname">' + esc(st.name) + "</div>" +
        '<div class="gc-ring"><div class="gc-orb" id="gc-orb"></div>' +
          '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" fill="none" stroke="#E5E3DC" stroke-width="14"/>' +
          '<circle id="gc-arc" cx="100" cy="100" r="88" fill="none" stroke="' + (r.color || "#F37021") + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + CIRC + '" stroke-dashoffset="0"/></svg>' +
          '<div class="gc-ringtxt"><div class="gc-time" id="gc-time">' + fmt(run.left) + '</div><div class="gc-breathlbl" id="gc-blbl"></div></div>' +
        "</div>" +
        '<p class="gc-cue">' + esc(st.cue) + "</p>" +
        '<button type="button" class="gc-replay-btn" id="gc-replay-cue">🔊 Hear Step Again</button>' +
        '<div class="gc-nextup">' + (nx ? "Next: " + esc(nx.name) : "Last step — almost there! 🌟") + "</div>" +
      "</div>" +
      '<div class="gc-ctrls"><button type="button" class="gc-prev" id="gc-prev" aria-label="Previous step">⟲</button>' +
        '<button type="button" class="gc-pause" id="gc-pause">' + (run.paused ? "▶ Resume" : "⏸ Pause") + "</button>" +
        '<button type="button" class="gc-next" id="gc-next">' + (nx ? "Next ⏭" : "Finish ✓") + "</button></div>";
    $("#gc-quit", player).onclick = function () { if (confirm("End this routine early?")) stopRun(); };
    $("#gc-pause", player).onclick = togglePause;
    $("#gc-next", player).onclick = function () { nextStep(); };
    $("#gc-prev", player).onclick = function () { if (run.i > 0) { run.i--; run.left = run.r.steps[run.i].secs; drawStep(true); } else { run.left = st.secs; drawStep(false); } };
    $("#gc-replay-cue", player).onclick = function () { speak(st.name + ". " + st.cue, true); };
    $("#gc-bar", player).style.width = (run.i / r.steps.length * 100) + "%";
    if (announce) speak(st.name + ". " + st.cue);
    updateVisuals();
  }
  function togglePause() {
    run.paused = !run.paused;
    $("#gc-pause", player).textContent = run.paused ? "▶ Resume" : "⏸ Pause";
    if (run.paused) {
      stopSpeaking();
    }
  }
  function nextStep() {
    if (!run) return;
    if (run.i >= run.r.steps.length - 1) return finishRun();
    run.i++; run.left = run.r.steps[run.i].secs; run.paused = false;
    chime("step"); drawStep(true);
  }
  function tickLoop() {
    if (!run) return;
    var now = performance.now();
    if (run.last && !run.paused) {
      var prevWhole = Math.ceil(run.left);
      run.left -= (now - run.last) / 1000;
      if (run.left <= 3.0 && Math.ceil(run.left) < prevWhole && run.left > 0.05) chime("tick");
      if (run.left <= 0) { nextStep(); }
      if (!run) return;
      updateVisuals();
    }
    run.last = now;
    run.timer = requestAnimationFrame(tickLoop);
  }
  function updateVisuals() {
    if (!run) return;
    var st = run.r.steps[run.i], el = $("#gc-time", player);
    if (!el) return;
    el.textContent = fmt(run.left);
    var frac = Math.max(0, run.left / st.secs);
    $("#gc-arc", player).setAttribute("stroke-dashoffset", String(CIRC * (1 - frac)));
    var orb = $("#gc-orb", player), lbl = $("#gc-blbl", player), b = st.breath;
    if (b === "cycle") {
      var elapsed = st.secs - run.left, ph = elapsed % 14;
      b = ph < 4 ? "in" : ph < 8 ? "hold" : "out";
    }
    if (b) {
      lbl.textContent = b === "in" ? "Breathe in…" : b === "hold" ? "Hold…" : "Breathe out…";
      orb.style.transform = b === "in" || b === "hold" ? "scale(1.25)" : "scale(.6)";
    } else { lbl.textContent = run.paused ? "Paused" : ""; orb.style.transform = "scale(.6)"; }
  }
  function finishRun() {
    var r = run.r;
    if (run.timer) cancelAnimationFrame(run.timer);
    var c = loadCoach();
    c.sessions.push({ id: r.id || "ai", title: r.title, t: Date.now(), day: dayKey(), mins: totalMins(r) });
    if (c.sessions.length > 500) c.sessions = c.sessions.slice(-500);
    saveCoach(c);
    run = null; lockOff();
    chime("done"); confetti();
    var msg = ENCOURAGE[Math.floor(Math.random() * ENCOURAGE.length)], s = streak();
    speak("All done. " + msg.replace(/[^\w\s,.!'—-]/g, ""));
    player.innerHTML =
      '<div class="gc-done"><div class="gc-big">🎉</div>' +
      '<h2 style="margin:10px 0 4px;font-size:1.6rem">' + esc(msg) + "</h2>" +
      '<p style="color:#666B68;margin:0">You finished <b>' + esc(r.title) + "</b>" + (s > 1 ? " · " + s + "-day streak 🔥" : "") + "</p>" +
      '<p style="font-weight:800;margin:20px 0 0">How do you feel now?</p>' +
      '<div class="gc-moods">' + ["😌", "🙂", "😐", "😣"].map(function (m) { return '<button type="button" class="gc-mood">' + m + "</button>"; }).join("") + "</div>" +
      '<button type="button" class="gc-btn" id="gc-fin" style="max-width:340px">Back to Coach</button></div>';
    player.querySelectorAll(".gc-mood").forEach(function (b) {
      b.onclick = function () {
        player.querySelectorAll(".gc-mood").forEach(function (x) { x.classList.remove("gc-sel"); });
        b.classList.add("gc-sel");
        var c2 = loadCoach(); c2.sessions[c2.sessions.length - 1].mood = b.textContent; saveCoach(c2);
      };
    });
    $("#gc-fin", player).onclick = function () { player.classList.remove("gc-open"); player.innerHTML = ""; render(); };
  }
  function confetti() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var cols = ["#F37021", "#78BE20", "#FFD166", "#F497A9", "#FFFFFF"];
    for (var i = 0; i < 70; i++) {
      var d = document.createElement("div");
      d.className = "gc-conf";
      d.style.left = Math.random() * 100 + "vw";
      d.style.background = cols[i % cols.length];
      d.style.animationDuration = (1.8 + Math.random() * 1.8) + "s";
      d.style.animationDelay = Math.random() * 0.4 + "s";
      d.style.borderRadius = i % 3 ? "2px" : "50%";
      document.body.appendChild(d);
      setTimeout(function (n) { n.remove(); }.bind(null, d), 4200);
    }
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden && run) lockOn(); });

  /* ---------- Tab 2: Gemini AI Trainer ---------- */
  function renderAI() {
    var key = getApiKey();
    var html = "";
    if (!key) {
      html += '<div class="gc-note">🔑 To use the AI Trainer, add your Gemini API key in <b>⚙ Settings</b> (top-right of the home screen). The 🌿 Routines tab works fully offline without it.</div>' +
        '<button type="button" class="gc-btn2" id="gc-tosettings">Open Settings</button>';
    }
    html += '<div class="gc-sec" style="margin-top:4px">What would feel good today?</div>' +
      '<div class="gc-chips">' + AI_CHIPS.map(function (c) { return '<button type="button" class="gc-chip' + (aiState.focus.indexOf(c) > -1 ? " gc-sel" : "") + '">' + esc(c) + "</button>"; }).join("") + "</div>" +
      '<div class="gc-sec">How much energy do you have?</div>' +
      '<div class="gc-row">' + ["Very Low", "Gentle", "Ready to Move"].map(function (e) { return '<button type="button" class="gc-seg gc-en' + (aiState.energy === e ? " gc-sel" : "") + '">' + e + "</button>"; }).join("") + "</div>" +
      '<div class="gc-sec">How long?</div>' +
      '<div class="gc-row">' + [3, 5, 10].map(function (m) { return '<button type="button" class="gc-seg gc-min' + (aiState.mins === m ? " gc-sel" : "") + '" data-m="' + m + '">' + m + " min</button>"; }).join("") + "</div>" +
      '<textarea class="gc-ta" id="gc-feel" rows="3" placeholder="Tell me how you\'re feeling… e.g. &quot;slept badly, lower back is tight, want something I can do in the kitchen&quot;"></textarea>' +
      '<button type="button" class="gc-btn" id="gc-gen"' + (key && !aiState.loading ? "" : " disabled") + ">" + (aiState.loading ? '<span class="gc-spin"></span>Creating your routine…' : "✨ Create My Gentle Routine") + "</button>" +
      (aiState.error ? '<div class="gc-note gc-err">' + esc(aiState.error) + "</div>" : "") +
      '<div id="gc-plan-box"></div>' +
      '<div class="gc-note" style="margin-top:6px">AI suggestions are general wellness ideas, not medical advice. Skip anything uncomfortable, and check with your practitioner about new exercise. 💛</div>';
    body.innerHTML = html;
    var feel = $("#gc-feel", body); feel.value = aiState.feel || ""; feel.oninput = function () { aiState.feel = feel.value; };
    var ts = $("#gc-tosettings", body);
    if (ts) ts.onclick = function () { closeCoach(); if (typeof window.openView === "function") window.openView("settings"); };
    body.querySelectorAll(".gc-chip").forEach(function (b) {
      b.onclick = function () { var t = b.textContent, k = aiState.focus.indexOf(t); if (k > -1) aiState.focus.splice(k, 1); else aiState.focus.push(t); b.classList.toggle("gc-sel"); };
    });
    body.querySelectorAll(".gc-en").forEach(function (b) { b.onclick = function () { aiState.energy = b.textContent; body.querySelectorAll(".gc-en").forEach(function (x) { x.classList.toggle("gc-sel", x === b); }); }; });
    body.querySelectorAll(".gc-min").forEach(function (b) { b.onclick = function () { aiState.mins = +b.getAttribute("data-m"); body.querySelectorAll(".gc-min").forEach(function (x) { x.classList.toggle("gc-sel", x === b); }); }; });
    $("#gc-gen", body).onclick = generate;
    if (aiState.plan) renderPlan();
  }

  function recentContext() {
    try {
      var d = JSON.parse(localStorage.getItem(APP_KEY) || "{}"), c = (d.checkins || [])[0];
      if (!c) return "";
      return "Her most recent check-in (" + c.date + "): energy " + c.energy + "/10, sleep " + c.sleep + "/10" + (c.symptoms && c.symptoms.length ? ", noted: " + c.symptoms.join(", ") : "") + ".";
    } catch (e) { return ""; }
  }

  function generate() {
    var key = getApiKey();
    if (!key) return;
    if (!navigator.onLine) { aiState.error = "You're offline right now — the 🌿 Routines tab works without internet."; renderAI(); return; }
    aiState.loading = true; aiState.error = ""; aiState.plan = null; renderAI();
    var prompt =
      "You are a warm, encouraging gentle-movement coach for Leanne, a woman in midlife who prefers calm, safe, low-impact routines. " +
      "Create ONE routine of about " + aiState.mins + " minutes total. Energy level: " + aiState.energy + ". " +
      (aiState.focus.length ? "Focus areas: " + aiState.focus.join(", ") + ". " : "") +
      (aiState.feel ? "In her own words: \"" + aiState.feel + "\". " : "") + recentContext() + " " +
      "Rules: low-impact, no floor work unless she asks, chair or counter support where helpful, simple everyday language, no medical claims, " +
      "each step 15-90 seconds, 4-9 steps, cue is 1-2 short friendly sentences telling exactly what to do. Use breath:'in'|'out'|'hold'|'cycle' only for pure breathing steps, otherwise omit it. " +
      "Respond ONLY with JSON: {\"title\":string,\"emoji\":string,\"intro\":string,\"steps\":[{\"name\":string,\"cue\":string,\"secs\":number,\"breath\"?:string}],\"closing\":string}";
    fetch("https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.8, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } }
      })
    })
      .then(function (res) {
        return res.json().then(function (j) {
          if (!res.ok) throw new Error((j.error && j.error.message) || "Request failed (" + res.status + ")");
          return j;
        });
      })
      .then(function (j) {
        var txt = (((j.candidates || [])[0] || {}).content || {}).parts;
        txt = txt ? txt.map(function (p) { return p.text || ""; }).join("") : "";
        var m = txt.match(/\{[\s\S]*\}/);
        var plan = JSON.parse(m ? m[0] : txt);
        plan.steps = (plan.steps || []).filter(function (s) { return s && s.name; }).map(function (s) {
          var o = { name: String(s.name), cue: String(s.cue || ""), secs: Math.min(180, Math.max(10, Math.round(+s.secs || 30))) };
          if (["in", "out", "hold", "cycle"].indexOf(s.breath) > -1) o.breath = s.breath;
          return o;
        });
        if (!plan.steps.length) throw new Error("empty");
        plan.title = plan.title || "My Gentle Routine";
        plan.emoji = plan.emoji || "✨";
        plan.color = "#78BE20";
        plan.sub = aiState.focus.join(", ") || "Made just for you";
        plan.id = "ai";
        aiState.plan = plan;
      })
      .catch(function (err) {
        var msg = String(err && err.message || err);
        aiState.error = /API key|API_KEY|permission|403|400/i.test(msg)
          ? "The AI key didn't work — double-check it in ⚙ Settings. (" + msg.slice(0, 120) + ")"
          : msg === "empty" || /JSON/i.test(msg) ? "The coach got a little tongue-tied. Tap Create again. 🙂"
          : "Couldn't reach the AI right now. Try again in a moment. (" + msg.slice(0, 120) + ")";
      })
      .then(function () { aiState.loading = false; if (curTab === "ai") renderAI(); });
  }

  function renderPlan() {
    var p = aiState.plan, box = $("#gc-plan-box", body);
    if (!p || !box) return;
    box.innerHTML =
      '<div class="gc-plan"><h3>' + esc(p.emoji) + " " + esc(p.title) + "</h3>" +
      '<small style="color:#666B68">' + totalMins(p) + " min · " + p.steps.length + " steps</small>" +
      (p.intro ? '<p style="margin:10px 0 0;line-height:1.45">' + esc(p.intro) + "</p>" : "") +
      "<ol>" + p.steps.map(function (s) { return "<li><b>" + esc(s.name) + "</b> <small style='color:#666B68'>(" + fmt(s.secs) + "s)</small><br>" + esc(s.cue) + "</li>"; }).join("") + "</ol>" +
      (p.closing ? '<p style="margin:0 0 12px;font-weight:700;color:#46780C">' + esc(p.closing) + "</p>" : "") +
      '<button type="button" class="gc-btn" id="gc-play">▶ Start Guided Timer</button>' +
      '<button type="button" class="gc-btn2" id="gc-save">⭐ Save to My Routines</button></div>';
    $("#gc-play", box).onclick = function () { startRun(p); };
    $("#gc-save", box).onclick = function () {
      var c = loadCoach(), copy = JSON.parse(JSON.stringify(p));
      copy.id = "saved-" + Date.now(); c.saved.unshift(copy); c.saved = c.saved.slice(0, 20); saveCoach(c);
      this.textContent = "✓ Saved — find it in 🌿 Routines"; this.disabled = true;
    };
    box.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* Escape key closes on desktop */
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && ov.classList.contains("gc-open")) { if (run) { if (confirm("End this routine early?")) stopRun(); } else closeCoach(); } });
})();
