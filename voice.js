(function () {
  "use strict";

  const STORAGE_KEY_MODE = "leanne_coach_voice_mode_v28";
  let currentMode = localStorage.getItem(STORAGE_KEY_MODE) || "auto";
  let rawSpeak = null;
  let activeUtterance = null;
  let keepAliveTimer = null;

  const isAndroid = /Android/i.test(navigator.userAgent || "");

  const MALE_BLOCKLIST = [
    "david", "mark", "george", "guy", "andrew", "brian", "christopher",
    "eric", "jacob", "roger", "steffan", "daniel", "arthur", "oliver",
    "ryan", "thomas", "james", "liam", "noah", "william", "fred", "alex",
    "tom", "lee", "rishi", "aaron", "gordon", "male", "man", "adam",
    "michael", "fenrir", "puck", "charon", "onyx", "echo", "fable",
    "iom", "iol", "tpd", "tpf", "sfb"
  ];

  function isMaleName(name) {
    const lower = (name || "").toLowerCase();
    return MALE_BLOCKLIST.some((m) => lower.includes(m));
  }

  function isEnglishVoice(v) {
    const lang = (v && v.lang ? v.lang : "").toLowerCase().replace("_", "-");
    return lang === "en" || lang.startsWith("en-");
  }

  function getBestEnglishFemaleVoice() {
    if (!("speechSynthesis" in window)) return null;
    if (isAndroid) return null;

    const all = window.speechSynthesis.getVoices() || [];
    const english = all.filter((v) => isEnglishVoice(v));
    const englishFemale = english.filter((v) => !isMaleName(v.name));
    const pool = englishFemale.length ? englishFemale : english;
    if (!pool.length) return null;

    const scored = pool.map((v) => {
      const n = (v.name || "").toLowerCase();
      const lang = (v.lang || "").toLowerCase().replace("_", "-");
      let score = 0;
      if (n.includes("ava") && (n.includes("online") || n.includes("natural"))) score += 350;
      else if (n.includes("ava")) score += 260;
      if (n.includes("aria") && (n.includes("online") || n.includes("natural"))) score += 320;
      else if (n.includes("aria")) score += 240;
      if (n.includes("jenny") && (n.includes("online") || n.includes("natural"))) score += 300;
      else if (n.includes("jenny")) score += 220;
      if (n.includes("samantha")) score += 240;
      if (n.includes("nicky") || n.includes("allison") || n.includes("karen") || n.includes("moira") || n.includes("tessa")) score += 180;
      if (n.includes("natural") || n.includes("neural") || n.includes("enhanced") || n.includes("premium")) score += 150;
      if (n.includes("google us english")) score += 140;
      if (n.includes("zira")) score -= 60;
      if (lang === "en-us") score += 40;
      return { voice: v, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0] ? scored[0].voice : null;
  }

  function clearKeepAlive() {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  }

  function patchGlobalSpeechSynthesis() {
    if (!("speechSynthesis" in window) || typeof window.speechSynthesis.speak !== "function") return;
    if (window.speechSynthesis.__leannePatchedV28) return;
    rawSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);

    window.speechSynthesis.speak = function (utterance) {
      if (!utterance) return;
      try {
        utterance.lang = "en-US";
        if (isAndroid) {
          utterance.voice = null;
        } else {
          const best = getBestEnglishFemaleVoice();
          utterance.voice = best || null;
        }
        utterance.rate = Math.min(Math.max(utterance.rate || 0.98, 0.85), 1.15);
        utterance.pitch = Math.min(Math.max(utterance.pitch || 1.0, 0.9), 1.15);
      } catch (_) {}
      return rawSpeak(utterance);
    };
    window.speechSynthesis.__leannePatchedV28 = true;
  }

  patchGlobalSpeechSynthesis();
  if ("speechSynthesis" in window) {
    window.speechSynthesis.onvoiceschanged = function () {
      getBestEnglishFemaleVoice();
    };
  }

  function cleanText(text) {
    return String(text || "")
      .replace(/[*#_`~>]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function stop() {
    clearKeepAlive();
    activeUtterance = null;
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  function speak(text, opts = {}) {
    const clean = cleanText(text);
    const onStart = opts.onStart || null;
    const onEnd = opts.onEnd || null;

    if (!clean || !("speechSynthesis" in window)) {
      if (typeof onEnd === "function") onEnd();
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      clearKeepAlive();
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch (_) {}

      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = "en-US";
      if (isAndroid) {
        utter.voice = null;
      } else {
        const best = getBestEnglishFemaleVoice();
        if (best) utter.voice = best;
      }
      utter.rate = currentMode === "slow" ? 0.90 : 0.98;
      utter.pitch = 1.0;
      activeUtterance = utter;

      let finished = false;
      const done = (ok) => {
        if (finished) return;
        finished = true;
        clearKeepAlive();
        activeUtterance = null;
        if (typeof onEnd === "function") onEnd();
        resolve(ok);
      };

      const fallbackTimer = setTimeout(() => done(false), Math.max(8000, clean.length * 95));

      utter.onstart = () => {
        if (typeof onStart === "function") onStart();
        keepAliveTimer = setInterval(() => {
          try {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          } catch (_) {}
        }, 2500);
      };

      utter.onend = () => {
        clearTimeout(fallbackTimer);
        done(true);
      };

      utter.onerror = () => {
        clearTimeout(fallbackTimer);
        done(false);
      };

      try {
        const speakFn = rawSpeak || window.speechSynthesis.speak.bind(window.speechSynthesis);
        speakFn(utter);
      } catch (_) {
        clearTimeout(fallbackTimer);
        done(false);
      }
    });
  }

  function getVoiceOptions() {
    return [
      { value: "auto", id: "auto", label: isAndroid ? "Android System Voice (Voice VIII)" : "Auto Best (English Female — Instant)" },
      { value: "slow", id: "slow", label: "Calm & Gentle Pace (English Female)" }
    ];
  }

  function setMode(mode) {
    currentMode = mode || "auto";
    localStorage.setItem(STORAGE_KEY_MODE, currentMode);
  }

  function getMode() {
    return currentMode;
  }

  function populateSelects() {
    const selects = document.querySelectorAll("select");
    const opts = getVoiceOptions();
    selects.forEach((sel) => {
      const ctx = ((sel.closest("div")?.textContent || "") + " " + (sel.id || "") + " " + (sel.name || "")).toLowerCase();
      if (!ctx.includes("voice") && sel.options.length > 0) return;
      sel.innerHTML = opts
        .map((o) => `<option value="${o.value}"${o.value === currentMode ? " selected" : ""}>${o.label}</option>`)
        .join("");
      sel.value = currentMode;
      sel.onchange = () => setMode(sel.value);
    });
  }

  function getActiveVoiceLabel() {
    if (isAndroid) return "Android System Voice (Voice VIII)";
    const sys = getBestEnglishFemaleVoice();
    return sys ? sys.name : "English Female (Instant)";
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", populateSelects);
  } else {
    populateSelects();
  }
  setTimeout(populateSelects, 400);
  setTimeout(populateSelects, 1200);

  window.CoachVoice = {
    speak,
    stop,
    setMode,
    getMode,
    unlockAudio: function () {},
    getActiveVoiceLabel,
    getModes: getVoiceOptions,
    getVoiceOptions: getVoiceOptions,
    populateSelects
  };
})();
