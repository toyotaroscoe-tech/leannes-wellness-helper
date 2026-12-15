// voice.js — v24 Edge Natural Neural Voice (Ava/Aria/Jenny) + Kokoro-82M Offline Studio Engine
(function () {
  const PREF_KEY = "wellness_coach_voice_pref_v24";
  const KOKORO_MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

  const VOICE_OPTIONS = [
    { id: "auto_best", label: "Auto Best (Edge Natural Ava + Offline Kokoro Heart)" },
    { id: "edge_natural", label: "Edge Natural Neural (Microsoft Ava / Aria — Instant)" },
    { id: "af_heart", label: "Kokoro Heart (100% Offline Studio Female)" },
    { id: "af_bella", label: "Kokoro Bella (100% Offline Gentle Female)" }
  ];

  const MALE_BLOCKLIST = [
    "david", "mark", "guy", "andrew", "brian", "christopher", "eric", "roger",
    "steffan", "tony", "davis", "jason", "jacob", "george", "daniel", "james",
    "richard", "alex", "fred", "tom", "oliver", "arthur", "ryan", "liam", "noah",
    "male", "man", "boy"
  ];

  let selectedVoiceId = localStorage.getItem(PREF_KEY) || "auto_best";
  if (!VOICE_OPTIONS.some(v => v.id === selectedVoiceId)) {
    selectedVoiceId = "auto_best";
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

  function getEdgeNaturalVoice() {
    if (!("speechSynthesis" in window)) return null;
    const all = window.speechSynthesis.getVoices() || [];
    const femalePool = all.filter(v => !isMaleVoice(v));
    if (!femalePool.length) return null;

    // Prioritize Microsoft Edge Online/Local Natural Neural voices (Ava, Aria, Jenny, Emma)
    const scored = femalePool.map(v => {
      const n = v.name.toLowerCase();
      const lang = (v.lang || "").toLowerCase();
      let score = 0;
      if (lang.startsWith("en-us")) score += 60;
      else if (lang.startsWith("en")) score += 20;

      const isNatural = n.includes("natural") || n.includes("neural") || n.includes("online") || n.includes("hd");
      if (isNatural) score += 400;
      if (n.includes("ava")) score += 350;
      if (n.includes("aria")) score += 280;
      if (n.includes("jenny")) score += 260;
      if (n.includes("emma") || n.includes("sonia") || n.includes("libby")) score += 200;
      if (n.includes("samantha") || n.includes("victoria")) score += 120;
      if (n.includes("google us english")) score += 90;
      // Push legacy robotic Zira to the very bottom so Natural voices always win
      if (n.includes("zira")) score -= 150;
      return { v, score, isNatural };
    }).sort((a, b) => b.score - a.score);

    return scored[0] || null;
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
      if ((buffer + " " + p).trim().length <= 130) {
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
          const { resolve, timer } = pendingRequests.get(data.id);
          clearTimeout(timer);
          pendingRequests.delete(data.id);
          resolve(null);
        }
      };
      worker.onerror = () => { workerFailed = true; };
      worker.postMessage({ type: "init" });
    } catch (_) {
      workerFailed = true;
    }
  }

  function synthesizeKokoroSafe(text, kokoroId, timeoutMs = 10000) {
    if (!workerReady || workerFailed || !worker) return Promise.resolve(null);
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
        timer
      });
      worker.postMessage({ type: "synth", id, text, voice: kokoroId });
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

  function speakSystemVoice(text, runId, voiceObj) {
    return new Promise((resolve) => {
      if (runId !== activeRunId || !("speechSynthesis" in window)) return resolve();
      try { window.speechSynthesis.cancel(); } catch (_) {}

      const utt = new SpeechSynthesisUtterance(text);
      if (voiceObj) utt.voice = voiceObj;
      utt.rate = 0.98;
      utt.pitch = 1.02;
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
      const bestEdge = getEdgeNaturalVoice();
      const useEdgeFirst =
        selectedVoiceId === "edge_natural" ||
        (selectedVoiceId === "auto_best" && bestEdge && bestEdge.isNatural && navigator.onLine);

      const kokoroTarget = selectedVoiceId === "af_bella" ? "af_bella" : "af_heart";

      for (let i = 0; i < chunks.length; i++) {
        if (runId !== activeRunId) break;
        if (useEdgeFirst && bestEdge && bestEdge.v) {
          await speakSystemVoice(chunks[i], runId, bestEdge.v);
        } else {
          const blob = await synthesizeKokoroSafe(chunks[i], kokoroTarget, 10000);
          if (runId !== activeRunId) break;
          if (blob) {
            await playBlob(blob, runId);
          } else {
            await speakSystemVoice(chunks[i], runId, bestEdge ? bestEdge.v : null);
          }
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
    const bestEdge = getEdgeNaturalVoice();
    if (selectedVoiceId === "edge_natural" || (selectedVoiceId === "auto_best" && bestEdge && bestEdge.isNatural && navigator.onLine)) {
      return bestEdge && bestEdge.v ? `${bestEdge.v.name} (Instant)` : "Natural Female Voice";
    }
    const label = selectedVoiceId === "af_bella" ? "Kokoro Bella" : "Kokoro Heart";
    return workerReady ? `${label} (Offline Studio Ready)` : `${label} (Warming Studio Engine...)`;
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
      window.dispatchEvent(new CustomEvent("coach-voice-ready"));
    };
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
