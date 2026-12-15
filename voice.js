/* voice.js - Unified Kokoro-82M Web Worker Voice Engine (v18: Always Uses Kokoro Heart First) */
(function () {
  "use strict";

  const STORAGE_KEY = "wellness_coach_voice_pref_v12";
  const DEFAULT_KOKORO_VOICE = "af_heart";

  let worker = null;
  let workerReady = false;
  let workerFailed = false;
  let readyResolvers = [];
  let kokoroStatus = "Loading Studio Voice...";
  let pendingRequests = new Map();
  let reqCounter = 1;

  let currentAudio = null;
  let currentAudioUrl = null;
  let speakSeq = 0;
  let isSpeakingFlag = false;
  let cachedSystemVoices = [];
  let audioCtx = null;

  const KOKORO_VOICES = [
    { id: "af_heart", label: "Kokoro Heart (Studio Warm Female)" },
    { id: "af_bella", label: "Kokoro Bella (Studio Clear Female)" },
    { id: "af_sarah", label: "Kokoro Sarah (Soft Calm Female)" },
    { id: "af_nicole", label: "Kokoro Nicole (Gentle Female)" },
    { id: "af_nova", label: "Kokoro Nova (Bright Female)" }
  ];

  const WORKER_SOURCE = `
    let tts = null;
    let loading = null;

    async function getTTS() {
      if (tts) return tts;
      if (loading) return loading;
      loading = (async () => {
        self.postMessage({ type: "status", status: "Warming Studio Voice..." });
        const mod = await import("https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm");
        const KokoroTTS = mod.KokoroTTS;
        tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
          dtype: "q8",
          device: "wasm",
          progress_callback: (info) => {
            if (info && info.status === "progress" && typeof info.progress === "number") {
              self.postMessage({ type: "status", status: "Caching Studio Voice " + Math.round(info.progress) + "%" });
            }
          }
        });
        self.postMessage({ type: "ready" });
        return tts;
      })();
      return loading;
    }

    self.onmessage = async (e) => {
      const msg = e.data || {};
      if (msg.type === "init") {
        try {
          await getTTS();
        } catch (err) {
          self.postMessage({ type: "error", error: String(err) });
        }
        return;
      }
      if (msg.type === "speak") {
        try {
          const model = await getTTS();
          const audio = await model.generate(msg.text, { voice: msg.voice || "af_heart" });
          const blob = audio.toBlob();
          const buf = await blob.arrayBuffer();
          self.postMessage({ type: "audio", id: msg.id, buffer: buf }, [buf]);
        } catch (err) {
          self.postMessage({ type: "speak_error", id: msg.id, error: String(err) });
        }
      }
    };
  `;

  function markWorkerReady(isOk) {
    workerReady = isOk;
    workerFailed = !isOk;
    const resolvers = readyResolvers.slice();
    readyResolvers = [];
    resolvers.forEach((fn) => fn(isOk));
  }

  function initWorker(onStatus) {
    if (worker || workerFailed) return;
    try {
      const blob = new Blob([WORKER_SOURCE], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      worker = new Worker(url, { type: "module" });

      worker.onmessage = (e) => {
        const msg = e.data || {};
        if (msg.type === "status") {
          kokoroStatus = msg.status;
          if (typeof onStatus === "function") onStatus(kokoroStatus);
        } else if (msg.type === "ready") {
          kokoroStatus = "Studio Voice Ready";
          markWorkerReady(true);
          if (typeof onStatus === "function") onStatus(kokoroStatus);
        } else if (msg.type === "error") {
          kokoroStatus = "Device Voice";
          markWorkerReady(false);
          if (typeof onStatus === "function") onStatus(kokoroStatus);
        } else if (msg.type === "audio") {
          const cb = pendingRequests.get(msg.id);
          if (cb) {
            pendingRequests.delete(msg.id);
            cb.resolve(new Blob([msg.buffer], { type: "audio/wav" }));
          }
        } else if (msg.type === "speak_error") {
          const cb = pendingRequests.get(msg.id);
          if (cb) {
            pendingRequests.delete(msg.id);
            cb.reject(new Error(msg.error || "Worker synth error"));
          }
        }
      };

      worker.onerror = () => {
        kokoroStatus = "Device Voice";
        markWorkerReady(false);
      };

      worker.postMessage({ type: "init" });
    } catch (_) {
      kokoroStatus = "Device Voice";
      markWorkerReady(false);
    }
  }

  function waitForWorker(maxWaitMs) {
    if (workerReady) return Promise.resolve(true);
    if (workerFailed) return Promise.resolve(false);
    initWorker();
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(workerReady), maxWaitMs);
      readyResolvers.push((ok) => {
        clearTimeout(timer);
        resolve(ok);
      });
    });
  }

  function synthesizeInWorker(sentence, voiceId, timeoutMs) {
    return new Promise((resolve, reject) => {
      if (!worker || workerFailed) {
        reject(new Error("Worker unavailable"));
        return;
      }
      const id = reqCounter++;
      const timer = setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          reject(new Error("Worker synthesis timeout"));
        }
      }, timeoutMs);

      pendingRequests.set(id, {
        resolve: (blob) => {
          clearTimeout(timer);
          resolve(blob);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        }
      });

      worker.postMessage({ type: "speak", id, text: sentence, voice: voiceId });
    });
  }

  function playChime(type) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";

      if (type === "done") {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.12);
        osc.frequency.setValueAtTime(783.99, now + 0.24);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.46);
      } else {
        osc.frequency.setValueAtTime(587.33, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.045, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
      }
    } catch (_) {}
  }

  function cleanText(raw) {
    return String(raw || "")
      .replace(/[*_`#>~]+/g, " ")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/\b(\d+)\/(\d+)\b/g, "$1 of $2")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitSentences(text) {
    const cleaned = cleanText(text);
    if (!cleaned) return [];
    const parts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
    return parts.map((p) => p.trim()).filter(Boolean);
  }

  function getSelectedVoiceId() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return saved;
    } catch (_) {}
    return DEFAULT_KOKORO_VOICE;
  }

  function setPreferredVoice(voiceId) {
    if (!voiceId) return;
    try {
      localStorage.setItem(STORAGE_KEY, voiceId);
    } catch (_) {}
  }

  function scoreSystemVoice(v) {
    const name = (v.name || "").toLowerCase();
    const lang = (v.lang || "").toLowerCase();
    let score = 0;
    if (lang.startsWith("en-us")) score += 40;
    else if (lang.startsWith("en")) score += 25;
    else score -= 50;

    if (name.includes("ava") && name.includes("natural")) score += 300;
    else if (name.includes("aria") && name.includes("natural")) score += 260;
    else if (name.includes("jenny") && name.includes("natural")) score += 250;
    else if (name.includes("natural") || name.includes("neural")) score += 210;
    else if (name.includes("google us english")) score += 120;
    else if (name.includes("samantha")) score += 115;

    if (name.includes("david") || name.includes("mark") || name.includes("zira")) score -= 40;
    return score;
  }

  function loadSystemVoices() {
    if (!("speechSynthesis" in window)) return [];
    const raw = window.speechSynthesis.getVoices() || [];
    if (raw.length) {
      cachedSystemVoices = raw
        .slice()
        .sort((a, b) => scoreSystemVoice(b) - scoreSystemVoice(a));
    }
    return cachedSystemVoices;
  }

  if ("speechSynthesis" in window) {
    loadSystemVoices();
    window.speechSynthesis.onvoiceschanged = loadSystemVoices;
  }

  function pickSystemVoice(preferredName) {
    const list = loadSystemVoices();
    if (!list.length) return null;
    if (preferredName && !preferredName.startsWith("af_")) {
      const match = list.find((v) => v.name === preferredName);
      if (match) return match;
    }
    return list[0];
  }

  function stopAudioOnly() {
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.src = "";
      } catch (_) {}
      currentAudio = null;
    }
    if (currentAudioUrl) {
      try {
        URL.revokeObjectURL(currentAudioUrl);
      } catch (_) {}
      currentAudioUrl = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  function stop() {
    speakSeq++;
    isSpeakingFlag = false;
    stopAudioOnly();
  }

  function speakSystemFallback(text, pref, seq, opts) {
    return new Promise((resolve) => {
      if (!("speechSynthesis" in window)) {
        if (opts && typeof opts.onEnd === "function") opts.onEnd();
        resolve(false);
        return;
      }
      const chunks = splitSentences(text);
      if (!chunks.length) {
        if (opts && typeof opts.onEnd === "function") opts.onEnd();
        resolve(false);
        return;
      }

      const chosen = pickSystemVoice(pref);
      let idx = 0;

      function nextChunk() {
        if (seq !== speakSeq) {
          resolve(false);
          return;
        }
        if (idx >= chunks.length) {
          isSpeakingFlag = false;
          if (opts && typeof opts.onEnd === "function") opts.onEnd();
          resolve(true);
          return;
        }
        const utter = new SpeechSynthesisUtterance(chunks[idx++]);
        if (chosen) utter.voice = chosen;
        utter.rate = 1.0;
        utter.pitch = 1.0;
        utter.onstart = () => {
          isSpeakingFlag = true;
          if (idx === 1 && opts && typeof opts.onStart === "function") opts.onStart();
        };
        utter.onend = () => nextChunk();
        utter.onerror = () => nextChunk();
        window.speechSynthesis.speak(utter);
      }

      nextChunk();
    });
  }

  async function speak(text, opts = {}) {
    const cleaned = cleanText(text);
    if (!cleaned) return false;

    const seq = ++speakSeq;
    stopAudioOnly();

    const pref = opts.voice || getSelectedVoiceId();
    const useKokoro = pref.startsWith("af_") || pref.startsWith("bf_") || pref.startsWith("am_");

    if (useKokoro && !workerFailed) {
      // Wait up to 8s in background worker for cached Kokoro model so we get the studio voice instead of robotic fallback
      const ready = await waitForWorker(8000);
      if (seq !== speakSeq) return false;

      if (ready) {
        try {
          const sentences = splitSentences(cleaned);
          for (let i = 0; i < sentences.length; i++) {
            if (seq !== speakSeq) return false;

            const blob = await synthesizeInWorker(sentences[i], pref, 12000);
            if (seq !== speakSeq) return false;

            const url = URL.createObjectURL(blob);

            await new Promise((resolve) => {
              if (seq !== speakSeq) {
                URL.revokeObjectURL(url);
                resolve();
                return;
              }
              stopAudioOnly();
              currentAudioUrl = url;
              const el = new Audio(url);
              currentAudio = el;

              let settled = false;
              const done = () => {
                if (settled) return;
                settled = true;
                URL.revokeObjectURL(url);
                if (currentAudioUrl === url) currentAudioUrl = null;
                resolve();
              };

              const guard = setTimeout(done, 15000);

              el.onplay = () => {
                isSpeakingFlag = true;
                if (i === 0 && opts && typeof opts.onStart === "function") opts.onStart();
              };
              el.onended = () => {
                clearTimeout(guard);
                done();
              };
              el.onerror = () => {
                clearTimeout(guard);
                done();
              };
              el.play().catch(() => {
                clearTimeout(guard);
                done();
              });
            });
          }

          if (seq === speakSeq) {
            isSpeakingFlag = false;
            if (opts && typeof opts.onEnd === "function") opts.onEnd();
          }
          return true;
        } catch (_) {}
      }
    }

    return speakSystemFallback(cleaned, pref, seq, opts);
  }

  function listVoices() {
    const sys = loadSystemVoices().map((v) => ({
      id: v.name,
      label: `${scoreSystemVoice(v) >= 200 ? "★ " : ""}${v.name} (${v.lang})`,
      engine: "system"
    }));
    const kokoro = KOKORO_VOICES.map((k) => ({
      id: k.id,
      label: `★ ${k.label}`,
      engine: "kokoro"
    }));
    return [...kokoro, ...sys];
  }

  function getActiveVoiceLabel() {
    const pref = getSelectedVoiceId();
    const k = KOKORO_VOICES.find((v) => v.id === pref);
    if (k) {
      return `${k.label} (${kokoroStatus})`;
    }
    const sys = pickSystemVoice(pref);
    return sys ? sys.name : "Device Default";
  }

  // Start initializing background worker immediately on script load
  initWorker();

  window.CoachVoice = {
    speak,
    stop,
    playChime,
    listVoices,
    setPreferredVoice,
    getSelectedVoiceId,
    getActiveVoiceLabel,
    ensureKokoroReady: (cb) => initWorker(cb),
    isSpeaking: () => isSpeakingFlag
  };
})();
