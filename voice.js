/* voice.js - Unified Kokoro-82M Background Worker Engine (v21: Sentence Chunking + Zero Robotic Fallback) */
(function () {
  "use strict";

  const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
  const PREF_KEY = "wellness_coach_voice_pref_v21";

  const KOKORO_VOICES = [
    { id: "af_heart", label: "★ Kokoro Heart (Studio Warm Female)", engine: "kokoro" },
    { id: "af_bella", label: "★ Kokoro Bella (Studio Clear Female)", engine: "kokoro" },
    { id: "af_sarah", label: "★ Kokoro Sarah (Studio Calm Female)", engine: "kokoro" },
    { id: "af_nicole", label: "★ Kokoro Nicole (Studio Soft Female)", engine: "kokoro" }
  ];

  const state = {
    preferredId: "af_heart",
    worker: null,
    workerReady: false,
    workerFailed: false,
    pending: new Map(),
    reqSeq: 1,
    activeAudio: null,
    speakingToken: 0,
    statusCallbacks: new Set(),
    readyCallbacks: []
  };

  try {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved) state.preferredId = saved;
  } catch (_) {}

  function notifyStatus() {
    const label = getActiveVoiceLabel();
    state.statusCallbacks.forEach((cb) => {
      try {
        cb(label);
      } catch (_) {}
    });
  }

  function cleanSpeechText(raw) {
    return String(raw || "")
      .replace(/[*_#`~>]/g, "")
      .replace(/\bStep\s+(\d+)\s+of\s+(\d+)\s*:/gi, "Step $1 of $2.")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitIntoSentences(text) {
    const cleaned = cleanSpeechText(text);
    if (!cleaned) return [];
    const parts = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
    return parts.map((s) => s.trim()).filter(Boolean);
  }

  function createWorkerBlobUrl() {
    const workerSrc = `
      let tts = null;
      let loadingPromise = null;

      async function loadModel() {
        if (tts) return tts;
        if (!loadingPromise) {
          loadingPromise = (async () => {
            const mod = await import("https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js");
            const KokoroTTS = mod.KokoroTTS || mod.default?.KokoroTTS;
            tts = await KokoroTTS.from_pretrained("${MODEL_ID}", {
              dtype: "q8",
              device: "wasm"
            });
            return tts;
          })();
        }
        return loadingPromise;
      }

      self.onmessage = async (ev) => {
        const msg = ev.data || {};
        if (msg.type === "init") {
          try {
            await loadModel();
            self.postMessage({ type: "ready" });
          } catch (err) {
            self.postMessage({ type: "error", error: String(err && err.message || err) });
          }
          return;
        }
        if (msg.type === "speak") {
          try {
            const engine = await loadModel();
            const audio = await engine.generate(msg.text, {
              voice: msg.voice || "af_heart"
            });
            const blob = await audio.toBlob();
            const buf = await blob.arrayBuffer();
            self.postMessage({ type: "audio", id: msg.id, buf }, [buf]);
          } catch (err) {
            self.postMessage({ type: "speak_error", id: msg.id, error: String(err && err.message || err) });
          }
        }
      };
    `;
    return URL.createObjectURL(new Blob([workerSrc], { type: "application/javascript" }));
  }

  function bootWorker() {
    if (state.worker || state.workerFailed) return;
    try {
      const url = createWorkerBlobUrl();
      const w = new Worker(url, { type: "module" });
      w.onmessage = (ev) => {
        const data = ev.data || {};
        if (data.type === "ready") {
          state.workerReady = true;
          notifyStatus();
          while (state.readyCallbacks.length) {
            const fn = state.readyCallbacks.shift();
            try { fn(); } catch (_) {}
          }
        } else if (data.type === "error") {
          state.workerFailed = true;
          notifyStatus();
        } else if (data.type === "audio") {
          const entry = state.pending.get(data.id);
          if (entry) {
            state.pending.delete(data.id);
            clearTimeout(entry.timer);
            entry.resolve(new Blob([data.buf], { type: "audio/wav" }));
          }
        } else if (data.type === "speak_error") {
          const entry = state.pending.get(data.id);
          if (entry) {
            state.pending.delete(data.id);
            clearTimeout(entry.timer);
            entry.reject(new Error(data.error || "Worker speech failed"));
          }
        }
      };
      w.onerror = () => {
        state.workerFailed = true;
        notifyStatus();
      };
      state.worker = w;
      w.postMessage({ type: "init" });
    } catch (_) {
      state.workerFailed = true;
    }
  }

  function ensureKokoroReady(cb) {
    bootWorker();
    if (state.workerReady) {
      if (cb) cb();
      return Promise.resolve(true);
    }
    if (state.workerFailed) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      const done = () => {
        if (cb) cb();
        resolve(state.workerReady);
      };
      state.readyCallbacks.push(done);
      setTimeout(() => resolve(state.workerReady), 20000);
    });
  }

  function synthesizeSentenceBlob(sentence, voiceId) {
    bootWorker();
    if (!state.worker || state.workerFailed) {
      return Promise.reject(new Error("Kokoro worker unavailable"));
    }
    return new Promise((resolve, reject) => {
      const id = state.reqSeq++;
      const timer = setTimeout(() => {
        state.pending.delete(id);
        reject(new Error("Sentence synthesis timeout"));
      }, 28000);
      state.pending.set(id, { resolve, reject, timer });
      state.worker.postMessage({
        type: "speak",
        id,
        text: sentence,
        voice: voiceId || "af_heart"
      });
    });
  }

  function speakSystemFallback(text, onStart, onEnd) {
    if (!("speechSynthesis" in window)) {
      if (onEnd) onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanSpeechText(text));
      const voices = window.speechSynthesis.getVoices() || [];
      const best =
        voices.find((v) => /ava.*natural/i.test(v.name)) ||
        voices.find((v) => /aria.*natural|jenny.*natural/i.test(v.name)) ||
        voices.find((v) => /natural/i.test(v.name) && /en/i.test(v.lang)) ||
        voices.find((v) => /en-US/i.test(v.lang));
      if (best) utter.voice = best;
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.onstart = () => { if (onStart) onStart(); };
      utter.onend = () => { if (onEnd) onEnd(); };
      utter.onerror = () => { if (onEnd) onEnd(); };
      window.speechSynthesis.speak(utter);
    } catch (_) {
      if (onEnd) onEnd();
    }
  }

  function stop() {
    state.speakingToken += 1;
    if (state.activeAudio) {
      try {
        state.activeAudio.pause();
        state.activeAudio.src = "";
      } catch (_) {}
      state.activeAudio = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  async function speak(text, opts) {
    const options = opts || {};
    stop();
    const token = ++state.speakingToken;
    const sentences = splitIntoSentences(text);
    if (!sentences.length) {
      if (options.onEnd) options.onEnd();
      return;
    }

    const useKokoro = state.preferredId.startsWith("af_") && !state.workerFailed;
    if (!useKokoro) {
      speakSystemFallback(text, options.onStart, options.onEnd);
      return;
    }

    if (!state.workerReady) {
      await ensureKokoroReady(options.onStatus);
    }
    if (token !== state.speakingToken) return;

    if (!state.workerReady) {
      speakSystemFallback(text, options.onStart, options.onEnd);
      return;
    }

    let started = false;
    let nextBlobPromise = synthesizeSentenceBlob(sentences[0], state.preferredId);

    for (let i = 0; i < sentences.length; i++) {
      if (token !== state.speakingToken) return;
      try {
        const blob = await nextBlobPromise;
        if (token !== state.speakingToken) return;

        if (i + 1 < sentences.length) {
          nextBlobPromise = synthesizeSentenceBlob(sentences[i + 1], state.preferredId);
        }

        const url = URL.createObjectURL(blob);
        await new Promise((resolve) => {
          const audio = new Audio(url);
          state.activeAudio = audio;
          audio.onplay = () => {
            if (!started) {
              started = true;
              if (options.onStart) options.onStart();
            }
          };
          const cleanup = () => {
            URL.revokeObjectURL(url);
            if (state.activeAudio === audio) state.activeAudio = null;
            resolve();
          };
          audio.onended = cleanup;
          audio.onerror = cleanup;
          audio.play().catch(cleanup);
        });
      } catch (_) {
        if (token === state.speakingToken) {
          const remaining = sentences.slice(i).join(" ");
          speakSystemFallback(remaining, started ? null : options.onStart, options.onEnd);
        }
        return;
      }
    }

    if (token === state.speakingToken && options.onEnd) {
      options.onEnd();
    }
  }

  function playChime(kind) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const notes = kind === "done" ? [523.25, 659.25, 783.99] : [587.33, 783.99];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    } catch (_) {}
  }

  function listVoices() {
    const out = [...KOKORO_VOICES];
    if ("speechSynthesis" in window) {
      const sys = window.speechSynthesis.getVoices() || [];
      sys.forEach((v) => {
        if (/en/i.test(v.lang)) {
          out.push({ id: "sys:" + v.name, label: v.name, engine: "system" });
        }
      });
    }
    return out;
  }

  function getSelectedVoiceId() {
    return state.preferredId;
  }

  function setPreferredVoice(id) {
    state.preferredId = id || "af_heart";
    try {
      localStorage.setItem(PREF_KEY, state.preferredId);
    } catch (_) {}
    if (state.preferredId.startsWith("af_")) {
      bootWorker();
    }
    notifyStatus();
  }

  function getActiveVoiceLabel() {
    const found = KOKORO_VOICES.find((v) => v.id === state.preferredId);
    if (found) {
      const tag = state.workerReady
        ? "(Studio Voice Ready)"
        : state.workerFailed
        ? "(Fallback Active)"
        : "(Warming Studio Voice...)";
      return `${found.label.replace(/^★\s*/, "")} ${tag}`;
    }
    return state.preferredId.replace(/^sys:/, "");
  }

  bootWorker();

  window.CoachVoice = {
    speak,
    stop,
    playChime,
    listVoices,
    getSelectedVoiceId,
    setPreferredVoice,
    getActiveVoiceLabel,
    ensureKokoroReady,
    onStatusChange: (cb) => state.statusCallbacks.add(cb)
  };
})();
