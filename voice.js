// voice.js — v23 Fast-Failover Female Voice Engine (Zero Uncaught Timeouts, Clean Kokoro + Ava Hybrid)
(function () {
  const PREF_KEY = "wellness_coach_voice_pref_v23";
  const KOKORO_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

  const VOICE_OPTIONS = [
    { id: "af_heart", label: "Kokoro Heart (Studio Warm Female)" },
    { id: "af_bella", label: "Kokoro Bella (Studio Gentle Female)" },
    { id: "system_female", label: "Device Natural Female (Instant / Zero Lag)" }
  ];

  const MALE_BLOCKLIST = [
    "david", "mark", "guy", "andrew", "brian", "christopher", "eric", "roger",
    "steffan", "tony", "davis", "jason", "jacob", "george", "daniel", "james",
    "richard", "alex", "fred", "tom", "oliver", "arthur", "ryan", "liam", "noah",
    "male", "man", "boy"
  ];

  let selectedVoiceId = localStorage.getItem(PREF_KEY) || "af_heart";
  if (!VOICE_OPTIONS.some(v => v.id === selectedVoiceId)) {
    selectedVoiceId = "af_heart";
  }

  let worker = null;
  let workerReady = false;
  let workerFailed = false;
  let pendingRequests = new Map();
  let reqSeq = 1;
  let activeRunId = 0;
  let currentAudio = null;
  let currentBlobUrl = null;
  let audioCtx = null;

  function isMaleVoice(v) {
    const name = ((v && v.name) || "").toLowerCase();
    return MALE_BLOCKLIST.some(bad => name.includes(bad));
  }

  function pickBestFemaleSystemVoice() {
    if (!("speechSynthesis" in window)) return null;
    const all = window.speechSynthesis.getVoices() || [];
    const femalePool = all.filter(v => !isMaleVoice(v));
    const pool = femalePool.length ? femalePool : all;
    if (!pool.length) return null;

    const scored = pool.map(v => {
      const n = v.name.toLowerCase();
      const lang = (v.lang || "").toLowerCase();
      let score = 0;
      if (lang.startsWith("en-us")) score += 40;
      else if (lang.startsWith("en")) score += 20;
      if (n.includes("ava")) score += 300;
      if (n.includes("natural") || n.includes("neural") || n.includes("hd")) score += 180;
      if (n.includes("aria") || n.includes("jenny") || n.includes("emma")) score += 150;
      if (n.includes("samantha") || n.includes("victoria") || n.includes("zira")) score += 80;
      if (n.includes("female")) score += 50;
      if (n.includes("google us english")) score += 30;
      return { v, score };
    }).sort((a, b) => b.score - a.score);

    return scored[0] ? scored[0].v : null;
  }

  function cleanText(raw) {
    return String(raw || "")
      .replace(/[*#_`~>\[\]]+/g, " ")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitSentences(text) {
    const cleaned = cleanText(text);
    if (!cleaned) return [];
    const rawParts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
    const chunks = [];
    let buffer = "";
    for (const part of rawParts) {
      const p = part.trim();
      if (!p) continue;
      if ((buffer + " " + p).trim().length <= 120) {
        buffer = (buffer + " " + p).trim();
      } else {
        if (buffer) chunks.push(buffer);
        buffer = p;
      }
    }
    if (buffer) chunks.push(buffer);
    return chunks;
  }

  function createWorker() {
    if (worker || workerFailed) return;
    const workerCode = `
      let tts = null;
      let initPromise = null;

      async function ensureModel() {
        if (tts) return tts;
        if (!initPromise) {
          initPromise = (async () => {
            const mod = await import("https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js");
            const KokoroTTS = mod.KokoroTTS || (mod.default && mod.default.KokoroTTS);
            tts = await KokoroTTS.from_pretrained("${KOKORO_MODEL}", {
              dtype: "q8",
              device: "wasm"
            });
            return tts;
          })();
        }
        return initPromise;
      }

      self.onmessage = async (e) => {
        const msg = e.data || {};
        if (msg.type === "init") {
          try {
            await ensureModel();
            self.postMessage({ type: "ready" });
          } catch (err) {
            self.postMessage({ type: "error", error: String(err && err.message || err) });
          }
          return;
        }
        if (msg.type === "synth") {
          try {
            const model = await ensureModel();
            const audio = await model.generate(msg.text, { voice: msg.voice || "af_heart" });
            const wavBlob = await audio.toBlob();
            self.postMessage({ type: "audio", id: msg.id, blob: wavBlob });
          } catch (err) {
            self.postMessage({ type: "synth_error", id: msg.id, error: String(err && err.message || err) });
          }
        }
      };
    `;

    try {
      const blob = new Blob([workerCode], { type: "application/javascript" });
      const url = URL.createObjectURL(blob);
      worker = new Worker(url, { type: "module" });
      worker.onmessage = (e) => {
        const data = e.data || {};
        if (data.type === "ready") {
          workerReady = true;
          window.dispatchEvent(new CustomEvent("coach-voice-ready"));
        } else if (data.type === "error") {
          workerFailed = true;
        } else if (data.type === "audio" && pendingRequests.has(data.id)) {
          const { resolve, timer } = pendingRequests.get(data.id);
          clearTimeout(timer);
          pendingRequests.delete(data.id);
          resolve(data.blob);
        } else if (data.type === "synth_error" && pendingRequests.has(data.id)) {
          const { reject, timer } = pendingRequests.get(data.id);
          clearTimeout(timer);
          pendingRequests.delete(data.id);
          reject(new Error(data.error || "Synthesis failed"));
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

  // Never rejects unhandled: resolves to null on timeout so browser console stays 100% clean
  function synthesizeChunkSafe(text, voiceId, timeoutMs = 9500) {
    if (voiceId === "system_female" || !workerReady || workerFailed || !worker) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const id = reqSeq++;
      const timer = setTimeout(() => {
        if (pendingRequests.has(id)) {
          pendingRequests.delete(id);
          resolve(null);
        }
      }, timeoutMs);
      pendingRequests.set(id, {
        resolve: (blob) => resolve(blob),
        reject: () => resolve(null),
        timer
      });
      worker.postMessage({ type: "synth", id, text, voice: voiceId });
    });
  }

  function playBlob(blob, runId) {
    return new Promise((resolve) => {
      if (!blob || runId !== activeRunId) return resolve();
      if (currentBlobUrl) {
        try { URL.revokeObjectURL(currentBlobUrl); } catch (_) {}
        currentBlobUrl = null;
      }
      const url = URL.createObjectURL(blob);
      currentBlobUrl = url;
      const audio = new Audio(url);
      currentAudio = audio;

      const finish = () => {
        if (currentAudio === audio) currentAudio = null;
        resolve();
      };

      audio.onended = finish;
      audio.onerror = finish;
      audio.play().catch(finish);
    });
  }

  function speakSystemFemale(text, runId) {
    return new Promise((resolve) => {
      if (runId !== activeRunId || !("speechSynthesis" in window)) return resolve();
      try { window.speechSynthesis.cancel(); } catch (_) {}

      const utt = new SpeechSynthesisUtterance(text);
      const best = pickBestFemaleSystemVoice();
      if (best) utt.voice = best;
      utt.rate = 0.98;
      utt.pitch = 1.03;
      utt.onend = resolve;
      utt.onerror = resolve;
      window.speechSynthesis.speak(utt);
    });
  }

  function stop() {
    activeRunId++;
    pendingRequests.forEach(({ timer, resolve }) => {
      clearTimeout(timer);
      resolve(null);
    });
    pendingRequests.clear();

    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.src = "";
      } catch (_) {}
      currentAudio = null;
    }
    if (currentBlobUrl) {
      try { URL.revokeObjectURL(currentBlobUrl); } catch (_) {}
      currentBlobUrl = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  async function speak(text, opts = {}) {
    const chunks = splitSentences(text);
    if (!chunks.length) {
      if (opts.onEnd) opts.onEnd();
      return;
    }

    stop();
    const runId = activeRunId;
    if (opts.onStart) opts.onStart();

    try {
      // Strictly sequential synthesis & playback so WASM worker never queues/times out
      for (let i = 0; i < chunks.length; i++) {
        if (runId !== activeRunId) break;
        const blob = await synthesizeChunkSafe(chunks[i], selectedVoiceId, 9500);
        if (runId !== activeRunId) break;
        if (blob) {
          await playBlob(blob, runId);
        } else {
          await speakSystemFemale(chunks[i], runId);
        }
      }
    } finally {
      if (runId === activeRunId && opts.onEnd) {
        opts.onEnd();
      }
    }
  }

  function playStepChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.05, now + idx * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.35);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.38);
      });
    } catch (_) {}
  }

  function getVoices() {
    return VOICE_OPTIONS.slice();
  }

  function setVoice(id) {
    if (VOICE_OPTIONS.some(v => v.id === id)) {
      selectedVoiceId = id;
      localStorage.setItem(PREF_KEY, id);
    }
  }

  function getStatusLabel() {
    const found = VOICE_OPTIONS.find(v => v.id === selectedVoiceId) || VOICE_OPTIONS[0];
    if (selectedVoiceId === "system_female") {
      const sys = pickBestFemaleSystemVoice();
      return `${found.label} (${sys ? sys.name : "Female"})`;
    }
    return workerReady
      ? `${found.label} (Studio Voice Ready)`
      : `${found.label} (Warming Studio Engine...)`;
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
  }
  createWorker();

  window.CoachVoice = {
    speak,
    stop,
    playStepChime,
    getVoices,
    setVoice,
    getSelectedVoiceId: () => selectedVoiceId,
    getStatusLabel,
    isReady: () => workerReady
  };
})();
