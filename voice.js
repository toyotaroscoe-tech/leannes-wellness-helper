(function () {
  "use strict";

  const STORAGE_KEY_MODE = "leanne_coach_voice_mode_v26";
  const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

  let currentMode = localStorage.getItem(STORAGE_KEY_MODE) || "auto";
  let worker = null;
  let workerReady = false;
  let workerFailed = false;
  let sharedAudio = null;
  let audioCtx = null;
  let unlocked = false;
  let activeAudioUrl = null;
  let speakSeq = 0;
  let pendingResolvers = new Map();
  let nextReqId = 1;
  let rawSpeak = null;

  const MALE_BLOCKLIST = [
    "david", "mark", "george", "guy", "andrew", "brian", "christopher",
    "eric", "jacob", "roger", "steffan", "daniel", "arthur", "oliver",
    "ryan", "thomas", "james", "liam", "noah", "william", "fred", "alex",
    "tom", "lee", "rishi", "aaron", "gordon", "male", "man", "adam",
    "michael", "fenrir", "puck", "charon", "onyx", "echo", "fable"
  ];

  function isMaleName(name) {
    const lower = (name || "").toLowerCase();
    return MALE_BLOCKLIST.some((m) => lower.includes(m));
  }

  function isEnglishVoice(v) {
    const lang = (v && v.lang ? v.lang : "").toLowerCase();
    return lang.startsWith("en");
  }

  function getBestEnglishFemaleVoice() {
    if (!("speechSynthesis" in window)) return null;
    const all = window.speechSynthesis.getVoices() || [];
    const englishFemale = all.filter((v) => isEnglishVoice(v) && !isMaleName(v.name));
    if (!englishFemale.length) {
      const anyEnglish = all.filter((v) => isEnglishVoice(v));
      return anyEnglish[0] || null;
    }

    const scored = englishFemale.map((v) => {
      const n = (v.name || "").toLowerCase();
      let score = 0;
      if (n.includes("ava") && (n.includes("online") || n.includes("natural"))) score += 350;
      else if (n.includes("ava")) score += 260;
      if (n.includes("aria") && (n.includes("online") || n.includes("natural"))) score += 320;
      else if (n.includes("aria")) score += 240;
      if (n.includes("jenny") && (n.includes("online") || n.includes("natural"))) score += 300;
      else if (n.includes("jenny")) score += 220;
      if (n.includes("samantha")) score += 210;
      if (n.includes("natural") || n.includes("neural") || n.includes("enhanced") || n.includes("premium")) score += 150;
      if (n.includes("google us english")) score += 120;
      if (n.includes("siri") || n.includes("karen") || n.includes("moira") || n.includes("tessa") || n.includes("nicky") || n.includes("allison")) score += 110;
      if (n.includes("zira")) score -= 80;
      if ((v.lang || "").toLowerCase() === "en-us") score += 25;
      return { voice: v, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0] ? scored[0].voice : null;
  }

  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !audioCtx) {
        audioCtx = new AC();
        if (audioCtx.state === "suspended") {
          audioCtx.resume().catch(() => {});
        }
        const buf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(audioCtx.destination);
        src.start(0);
      }
    } catch (_) {}

    try {
      if (!sharedAudio) {
        sharedAudio = new Audio();
        sharedAudio.setAttribute("playsinline", "");
        sharedAudio.preload = "auto";
      }
      sharedAudio.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      const p = sharedAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          sharedAudio.pause();
          sharedAudio.currentTime = 0;
        }).catch(() => {});
      }
    } catch (_) {}
  }

  ["touchstart", "touchend", "pointerdown", "click", "keydown"].forEach((evt) => {
    window.addEventListener(evt, unlockAudio, { passive: true });
  });

  function patchGlobalSpeechSynthesis() {
    if (!("speechSynthesis" in window) || typeof window.speechSynthesis.speak !== "function") return;
    if (window.speechSynthesis.__leannePatchedV26) return;
    rawSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);

    window.speechSynthesis.speak = function (utterance) {
      if (!utterance) return;
      try {
        utterance.lang = "en-US";
        const best = getBestEnglishFemaleVoice();
        if (best) {
          utterance.voice = best;
        } else if (utterance.voice && (!isEnglishVoice(utterance.voice) || isMaleName(utterance.voice.name))) {
          utterance.voice = null;
        }
        utterance.rate = Math.min(Math.max(utterance.rate || 1.0, 0.85), 1.15);
        utterance.pitch = Math.min(Math.max(utterance.pitch || 1.0, 0.9), 1.15);
      } catch (_) {}
      return rawSpeak(utterance);
    };
    window.speechSynthesis.__leannePatchedV26 = true;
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

  function splitIntoChunks(text) {
    const clean = cleanText(text);
    if (!clean) return [];
    const parts = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
    const chunks = [];
    let current = "";
    for (const part of parts) {
      const p = part.trim();
      if (!p) continue;
      if ((current + " " + p).trim().length <= 140) {
        current = (current + " " + p).trim();
      } else {
        if (current) chunks.push(current);
        current = p;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function initKokoroWorker() {
    if (worker || workerFailed) return;
    try {
      const workerCode = `
        import { KokoroTTS } from "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm";
        let tts = null;
        let loading = null;
        async function ensureModel() {
          if (tts) return tts;
          if (!loading) {
            loading = KokoroTTS.from_pretrained("${MODEL_ID}", {
              dtype: "q8",
              device: "wasm"
            });
          }
          tts = await loading;
          return tts;
        }
        self.onmessage = async (e) => {
          const { id, type, text, voice } = e.data || {};
          if (type === "init") {
            try {
              await ensureModel();
              self.postMessage({ type: "ready" });
            } catch (err) {
              self.postMessage({ type: "error", error: String(err) });
            }
            return;
          }
          if (type === "synth") {
            try {
              const model = await ensureModel();
              const audio = await model.generate(text, { voice: voice || "af_heart" });
              const wav = audio.toWav();
              self.postMessage({ id, type: "wav", wav }, [wav]);
            } catch (err) {
              self.postMessage({ id, type: "synth_error", error: String(err) });
            }
          }
        };
      `;
      const blob = new Blob([workerCode], { type: "application/javascript" });
      worker = new Worker(URL.createObjectURL(blob), { type: "module" });
      worker.onmessage = (e) => {
        const msg = e.data || {};
        if (msg.type === "ready") {
          workerReady = true;
        } else if (msg.type === "error") {
          workerFailed = true;
        } else if (msg.type === "wav" && pendingResolvers.has(msg.id)) {
          const { resolve } = pendingResolvers.get(msg.id);
          pendingResolvers.delete(msg.id);
          resolve(msg.wav);
        } else if (msg.type === "synth_error" && pendingResolvers.has(msg.id)) {
          const { reject } = pendingResolvers.get(msg.id);
          pendingResolvers.delete(msg.id);
          reject(new Error(msg.error || "Kokoro synth error"));
        }
      };
      worker.onerror = () => {
        workerFailed = true;
      };
      worker.postMessage({ type: "init" });
    } catch (_) {
      workerFailed = true;
    }
  }

  function synthKokoroWav(text, kokoroVoiceId) {
    return new Promise((resolve, reject) => {
      if (!worker || workerFailed) {
        reject(new Error("Worker unavailable"));
        return;
      }
      const id = nextReqId++;
      const timer = setTimeout(() => {
        if (pendingResolvers.has(id)) {
          pendingResolvers.delete(id);
          reject(new Error("Kokoro timeout"));
        }
      }, 14000);

      pendingResolvers.set(id, {
        resolve: (wav) => {
          clearTimeout(timer);
          resolve(wav);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        }
      });

      worker.postMessage({ id, type: "synth", text, voice: kokoroVoiceId });
    });
  }

  function playWavBuffer(wavBuffer, seq, onStart, onEnd) {
    return new Promise((resolve) => {
      if (seq !== speakSeq) {
        resolve(false);
        return;
      }
      try {
        if (activeAudioUrl) {
          URL.revokeObjectURL(activeAudioUrl);
          activeAudioUrl = null;
        }
        const blob = new Blob([wavBuffer], { type: "audio/wav" });
        activeAudioUrl = URL.createObjectURL(blob);
        if (!sharedAudio) {
          sharedAudio = new Audio();
          sharedAudio.setAttribute("playsinline", "");
        }
        sharedAudio.src = activeAudioUrl;
        sharedAudio.onplay = () => {
          if (typeof onStart === "function") onStart();
        };
        sharedAudio.onended = () => {
          if (typeof onEnd === "function") onEnd();
          resolve(true);
        };
        sharedAudio.onerror = () => {
          resolve(false);
        };
        const p = sharedAudio.play();
        if (p && typeof p.catch === "function") {
          p.catch(() => resolve(false));
        }
      } catch (_) {
        resolve(false);
      }
    });
  }

  function speakViaSystem(text, seq, onStart, onEnd) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window) || seq !== speakSeq) {
        if (typeof onEnd === "function") onEnd();
        resolve(false);
        return;
      }
      try {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        if (!isIOS && window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
        }
        const utter = new SpeechSynthesisUtterance(cleanText(text));
        utter.lang = "en-US";
        const best = getBestEnglishFemaleVoice();
        if (best) utter.voice = best;
        utter.rate = 0.98;
        utter.pitch = 1.02;

        let started = false;
        const safetyTimer = setTimeout(() => {
          if (!started) {
            if (typeof onEnd === "function") onEnd();
            resolve(false);
          }
        }, 6000);

        utter.onstart = () => {
          started = true;
          clearTimeout(safetyTimer);
          if (typeof onStart === "function") onStart();
        };
        utter.onend = () => {
          clearTimeout(safetyTimer);
          if (typeof onEnd === "function") onEnd();
          resolve(true);
        };
        utter.onerror = () => {
          clearTimeout(safetyTimer);
          if (typeof onEnd === "function") onEnd();
          resolve(false);
        };

        const speakFn = rawSpeak || window.speechSynthesis.speak.bind(window.speechSynthesis);
        speakFn(utter);
      } catch (_) {
        if (typeof onEnd === "function") onEnd();
        resolve(false);
      }
    });
  }

  function stop() {
    speakSeq++;
    try {
      if (sharedAudio) {
        sharedAudio.pause();
        sharedAudio.currentTime = 0;
      }
    } catch (_) {}
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  async function speak(text, opts = {}) {
    const clean = cleanText(text);
    if (!clean) return;
    unlockAudio();
    stop();
    const seq = speakSeq;
    const onStart = opts.onStart || null;
    const onEnd = opts.onEnd || null;

    const mode = currentMode;
    const bestSys = getBestEnglishFemaleVoice();
    const hasEdgeNatural = bestSys && /ava|aria|jenny/i.test(bestSys.name) && /online|natural/i.test(bestSys.name);

    const useKokoro =
      mode === "kokoro_heart" ||
      mode === "kokoro_bella" ||
      (mode === "auto" && !hasEdgeNatural && workerReady && !workerFailed);

    if (useKokoro) {
      const kokoroId = mode === "kokoro_bella" ? "af_bella" : "af_heart";
      const chunks = splitIntoChunks(clean);
      let firstStarted = false;
      for (let i = 0; i < chunks.length; i++) {
        if (seq !== speakSeq) return;
        try {
          const wav = await synthKokoroWav(chunks[i], kokoroId);
          if (seq !== speakSeq) return;
          const ok = await playWavBuffer(
            wav,
            seq,
            () => {
              if (!firstStarted) {
                firstStarted = true;
                if (typeof onStart === "function") onStart();
              }
            },
            i === chunks.length - 1 ? onEnd : null
          );
          if (!ok) {
            await speakViaSystem(chunks.slice(i).join(" "), seq, firstStarted ? null : onStart, onEnd);
            return;
          }
        } catch (_) {
          await speakViaSystem(chunks.slice(i).join(" "), seq, firstStarted ? null : onStart, onEnd);
          return;
        }
      }
      return;
    }

    await speakViaSystem(clean, seq, onStart, onEnd);
  }

  function setMode(mode) {
    currentMode = mode || "auto";
    localStorage.setItem(STORAGE_KEY_MODE, currentMode);
    if (currentMode.startsWith("kokoro") || currentMode === "auto") {
      initKokoroWorker();
    }
  }

  function getMode() {
    return currentMode;
  }

  function getVoiceOptions() {
    return [
      { value: "auto", id: "auto", label: "Auto Best (Edge Ava / Kokoro Studio / iOS English)" },
      { value: "kokoro_heart", id: "kokoro_heart", label: "Kokoro Heart (100% Offline Studio Female)" },
      { value: "kokoro_bella", id: "kokoro_bella", label: "Kokoro Bella (100% Offline Warm Female)" },
      { value: "device", id: "device", label: "Device English Female (Instant / Zero Lag)" }
    ];
  }

  function populateSelects() {
    const selects = document.querySelectorAll("select");
    selects.forEach((sel) => {
      const labelText = ((sel.closest("div")?.textContent || "") + " " + (sel.id || "") + " " + (sel.name || "")).toLowerCase();
      if (!labelText.includes("voice") && sel.options.length > 0) return;
      if (sel.options.length === 0 || Array.from(sel.options).every((o) => !o.value)) {
        const opts = getVoiceOptions();
        sel.innerHTML = opts
          .map((o) => `<option value="${o.value}"${o.value === currentMode ? " selected" : ""}>${o.label}</option>`)
          .join("");
        sel.onchange = () => setMode(sel.value);
      }
    });
  }

  function getActiveVoiceLabel() {
    if (currentMode === "kokoro_bella") {
      return workerReady ? "Kokoro Bella (Offline Studio Ready)" : "Kokoro Bella (Warming Up...)";
    }
    if (currentMode === "kokoro_heart") {
      return workerReady ? "Kokoro Heart (Offline Studio Ready)" : "Kokoro Heart (Warming Up...)";
    }
    const sys = getBestEnglishFemaleVoice();
    if (currentMode === "auto" && workerReady && !(sys && /ava|aria|jenny/i.test(sys.name) && /online|natural/i.test(sys.name))) {
      return "Kokoro Heart (Offline Studio Ready)";
    }
    return sys ? sys.name : "English Female Voice";
  }

  initKokoroWorker();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", populateSelects);
  } else {
    populateSelects();
  }
  setTimeout(populateSelects, 500);
  setTimeout(populateSelects, 1500);

  window.CoachVoice = {
    speak,
    stop,
    setMode,
    getMode,
    unlockAudio,
    getActiveVoiceLabel,
    getModes: getVoiceOptions,
    getVoiceOptions: getVoiceOptions,
    populateSelects
  };
})();
