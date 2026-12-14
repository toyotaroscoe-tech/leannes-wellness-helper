(function () {
  "use strict";

  const DB_NAME = "LeanneWellnessAudioCache_v1";
  const STORE_NAME = "clips";
  const QUOTA_LOCK_KEY = "leanne_tts_quota_exhausted_date";
  const VOICE_PREF_KEY = "leanne_coach_voice_name";
  const API_KEY_STORAGE = ["leanne_gemini_api_key", "gemini_api_key", "GEMINI_API_KEY"];

  const ROUTINE_CUES = [
    "Hi Leanne! It's good to see you. How are you feeling today?",
    "Let's begin with an overhead arm and shoulder reach. Stand or sit tall, inhale slowly as you float both arms overhead, and hold a gentle stretch.",
    "Next, gentle side bends. Reach one arm overhead and lean softly to the opposite side, breathing evenly.",
    "Now, slow shoulder rolls and chest opener. Roll your shoulders back in smooth circles and let your chest open.",
    "Finish with calm belly breathing. Rest one hand over your heart and one on your belly, taking slow, unhurried breaths.",
    "Let's ease neck and upper back tension. Gently tilt your right ear toward your right shoulder and hold softly.",
    "Now switch sides slowly, tilting your left ear toward your left shoulder.",
    "Next, seated or standing spinal twist. Turn gently from your ribcage and breathe deeply.",
    "Let's do low-impact chair squats and balance. Stand tall behind a chair, bend your knees comfortably, and rise smoothly.",
    "Next, gentle alternating knee lifts. Lift one knee smoothly at a comfortable height, keeping your posture tall.",
    "Now, slow calf and heel raises. Rise gently onto the balls of your feet, pause, and lower slowly.",
    "Wonderful job! You completed your gentle movement routine."
  ];

  const levelListeners = new Set();
  let audioCtx = null;
  let activeSource = null;
  let activeAnalyser = null;
  let rafId = null;
  let routineSessionVoice = null; // null | "neural" | "device"

  function todayStamp() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function isDailyQuotaExhausted() {
    try {
      return localStorage.getItem(QUOTA_LOCK_KEY) === todayStamp();
    } catch (_) {
      return false;
    }
  }

  function markDailyQuotaExhausted() {
    try {
      localStorage.setItem(QUOTA_LOCK_KEY, todayStamp());
    } catch (_) {}
  }

  function clearDailyQuotaLock() {
    try {
      localStorage.removeItem(QUOTA_LOCK_KEY);
    } catch (_) {}
  }

  function getSelectedVoiceName() {
    try {
      return localStorage.getItem(VOICE_PREF_KEY) || "Aoede";
    } catch (_) {
      return "Aoede";
    }
  }

  function setSelectedVoiceName(name) {
    try {
      localStorage.setItem(VOICE_PREF_KEY, name);
    } catch (_) {}
  }

  function getGeminiKey() {
    try {
      const urlKey = new URLSearchParams(window.location.search).get("key");
      if (urlKey && urlKey.trim()) return urlKey.trim();
      for (const k of API_KEY_STORAGE) {
        const val = localStorage.getItem(k);
        if (val && val.trim()) return val.trim();
      }
    } catch (_) {}
    return "";
  }

  function normalizeCacheText(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/\b\d+\s*(seconds?|secs?|s)\b/gi, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function shapeNaturalCadence(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .replace(/,\s*/g, ", ")
      .replace(/\.\s+/g, ". ")
      .replace(/whenever you are\.?$/i, "whenever you're ready.")
      .trim();
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("IndexedDB unavailable"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getCachedClip(id) {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch (_) {
      return null;
    }
  }

  async function saveCachedClip(id, base64Audio, mimeType, rawText) {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put({
          id,
          base64Audio,
          mimeType: mimeType || "audio/wav",
          rawText,
          updatedAt: Date.now()
        });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch (_) {
      return false;
    }
  }

  async function countCachedClips() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).count();
        req.onsuccess = () => resolve(req.result || 0);
        req.onerror = () => resolve(0);
      });
    } catch (_) {
      return 0;
    }
  }

  function emitLevel(level) {
    levelListeners.forEach((fn) => {
      try {
        fn(level);
      } catch (_) {}
    });
  }

  function ensureAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function stopPlayback() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (activeSource) {
      try {
        activeSource.stop();
      } catch (_) {}
      activeSource = null;
    }
    if (window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    emitLevel(0);
  }

  function base64ToArrayBuffer(base64) {
    const clean = base64.replace(/^data:[^;]+;base64,/, "");
    const binary = atob(clean);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function pcm16ToWavBuffer(pcmBytes, sampleRate = 24000) {
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = pcmBytes.byteLength;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeStr(36, "data");
    view.setUint32(40, dataSize, true);
    new Uint8Array(buffer, 44).set(new Uint8Array(pcmBytes));
    return buffer;
  }

  async function playAudioBufferData(base64Audio, mimeType) {
    const ctx = ensureAudioContext();
    if (!ctx) throw new Error("No AudioContext");
    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    let rawBuf = base64ToArrayBuffer(base64Audio);
    if (mimeType && /pcm|L16/i.test(mimeType)) {
      const rateMatch = mimeType.match(/rate=(\d+)/i);
      const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
      rawBuf = pcm16ToWavBuffer(rawBuf, rate);
    }

    const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
    stopPlayback();

    return await new Promise((resolve) => {
      const source = ctx.createBufferSource();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.buffer = decoded;
      source.connect(analyser);
      analyser.connect(ctx.destination);

      activeSource = source;
      activeAnalyser = analyser;
      const data = new Uint8Array(analyser.frequencyBinCount);

      function pump() {
        if (!activeSource) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / data.length) * 3.4);
        emitLevel(rms);
        rafId = requestAnimationFrame(pump);
      }

      source.onended = () => {
        activeSource = null;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        emitLevel(0);
        resolve(true);
      };

      source.start(0);
      pump();
    });
  }

  function pickWarmDeviceVoice() {
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const preferred = [
      "Microsoft Aria Online",
      "Microsoft Jenny Online",
      "Google US English",
      "Samantha",
      "Karen",
      "Moira",
      "Microsoft Zira"
    ];
    for (const name of preferred) {
      const found = voices.find((v) => v.name.includes(name));
      if (found) return found;
    }
    return voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
  }

  function speakDeviceVoice(text) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) {
        emitLevel(0);
        return resolve(false);
      }
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}

      const shaped = shapeNaturalCadence(text);
      const utter = new SpeechSynthesisUtterance(shaped);
      const v = pickWarmDeviceVoice();
      if (v) utter.voice = v;
      utter.rate = 0.94;
      utter.pitch = 1.03;

      let pulseTimer = null;
      utter.onstart = () => {
        let phase = 0;
        pulseTimer = setInterval(() => {
          phase += 0.55;
          const level = 0.25 + Math.abs(Math.sin(phase)) * 0.55;
          emitLevel(level);
        }, 90);
      };

      const finish = () => {
        if (pulseTimer) {
          clearInterval(pulseTimer);
          pulseTimer = null;
        }
        emitLevel(0);
        resolve(true);
      };

      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    });
  }

  async function fetchGeminiTts(text, voiceName) {
    const apiKey = getGeminiKey();
    if (!apiKey) throw new Error("Missing Gemini API key");
    if (isDailyQuotaExhausted()) throw new Error("Daily TTS quota exhausted");

    const shaped = shapeNaturalCadence(text);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
    const body = {
      contents: [
        {
          parts: [
            {
              text: `Speak warmly, gently, and naturally with an unhurried encouraging pace: ${shaped}`
            }
          ]
        }
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: voiceName || getSelectedVoiceName()
            }
          }
        }
      }
    };

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (res.status === 429) {
      markDailyQuotaExhausted();
      throw new Error("429 daily quota reached");
    }
    if (!res.ok) {
      throw new Error(`TTS HTTP ${res.status}`);
    }

    const json = await res.json();
    const inline = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) throw new Error("Empty audio payload");
    return {
      base64Audio: inline.data,
      mimeType: inline.mimeType || "audio/pcm;rate=24000"
    };
  }

  async function speak(text, opts = {}) {
    const raw = String(text || "").trim();
    if (!raw) return false;

    const voiceName = opts.voiceName || getSelectedVoiceName();
    const norm = normalizeCacheText(raw);
    const cacheId = `${voiceName}::${norm}`;

    // Keep voice consistent within an active routine session
    if (opts.routineSession && routineSessionVoice === "device") {
      return await speakDeviceVoice(raw);
    }

    const cached = !opts.forceFresh ? await getCachedClip(cacheId) : null;
    if (cached && cached.base64Audio) {
      try {
        if (opts.routineSession && !routineSessionVoice) routineSessionVoice = "neural";
        return await playAudioBufferData(cached.base64Audio, cached.mimeType);
      } catch (_) {
        return await speakDeviceVoice(raw);
      }
    }

    // If in a routine and quota is exhausted, lock routine to device voice so steps never alternate voices
    if (opts.routineSession && isDailyQuotaExhausted()) {
      routineSessionVoice = "device";
      return await speakDeviceVoice(raw);
    }

    try {
      const fetched = await fetchGeminiTts(raw, voiceName);
      await saveCachedClip(cacheId, fetched.base64Audio, fetched.mimeType, raw);
      if (opts.routineSession && !routineSessionVoice) routineSessionVoice = "neural";
      return await playAudioBufferData(fetched.base64Audio, fetched.mimeType);
    } catch (_) {
      if (opts.routineSession) routineSessionVoice = "device";
      return await speakDeviceVoice(raw);
    }
  }

  function startRoutineVoiceSession() {
    routineSessionVoice = isDailyQuotaExhausted() ? "device" : null;
  }

  function endRoutineVoiceSession() {
    routineSessionVoice = null;
  }

  async function precachePhrases(phrases = ROUTINE_CUES, onProgress) {
    const voiceName = getSelectedVoiceName();
    let saved = 0;
    for (let i = 0; i < phrases.length; i++) {
      const p = phrases[i];
      const id = `${voiceName}::${normalizeCacheText(p)}`;
      const existing = await getCachedClip(id);
      if (existing) {
        saved++;
        if (onProgress) onProgress(i + 1, phrases.length, "cached");
        continue;
      }
      try {
        const fetched = await fetchGeminiTts(p, voiceName);
        await saveCachedClip(id, fetched.base64Audio, fetched.mimeType, p);
        saved++;
        if (onProgress) onProgress(i + 1, phrases.length, "fetched");
      } catch (err) {
        if (onProgress) onProgress(i + 1, phrases.length, err.message || "quota");
        break;
      }
    }
    return saved;
  }

  function addLevelListener(fn) {
    if (typeof fn === "function") levelListeners.add(fn);
    return () => levelListeners.delete(fn);
  }

  async function mountPicker(containerOrId) {
    const el =
      typeof containerOrId === "string"
        ? document.getElementById(containerOrId)
        : containerOrId;
    if (!el) return;

    const currentVoice = getSelectedVoiceName();
    const cachedCount = await countCachedClips();
    const quotaPaused = isDailyQuotaExhausted();

    el.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:8px;font-family:inherit;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <label style="font-size:12px;font-weight:700;color:#334155;">Coach Neural Voice:</label>
          <select id="fv-voice-select" style="padding:5px 8px;border-radius:8px;border:1px solid #cbd5e1;font-size:12px;background:#fff;">
            <option value="Aoede" ${currentVoice === "Aoede" ? "selected" : ""}>Aoede (Warm & Gentle)</option>
            <option value="Leda" ${currentVoice === "Leda" ? "selected" : ""}>Leda (Soft & Calm)</option>
            <option value="Kore" ${currentVoice === "Kore" ? "selected" : ""}>Kore (Clear & Encouraging)</option>
            <option value="Zephyr" ${currentVoice === "Zephyr" ? "selected" : ""}>Zephyr (Bright & Friendly)</option>
          </select>
          <button type="button" id="fv-audition-btn" style="padding:5px 10px;border-radius:8px;border:none;background:#f97316;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">Audition Voice</button>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#f8fafc;padding:7px 9px;border-radius:8px;border:1px solid #e2e8f0;">
          <span id="fv-cache-status" style="font-size:11.5px;color:#475569;">
            <strong>${cachedCount}</strong> audio clips cached offline ${quotaPaused ? "• Daily TTS quota paused until reset" : ""}
          </span>
          <button type="button" id="fv-precache-btn" style="padding:5px 9px;border-radius:8px;border:1px solid #16a34a;background:#f0fdf4;color:#15803d;font-size:11.5px;font-weight:700;cursor:pointer;">Pre-Cache Routine Cues</button>
        </div>
      </div>
    `;

    const sel = el.querySelector("#fv-voice-select");
    const audBtn = el.querySelector("#fv-audition-btn");
    const preBtn = el.querySelector("#fv-precache-btn");
    const statusEl = el.querySelector("#fv-cache-status");

    if (sel) {
      sel.addEventListener("change", async () => {
        setSelectedVoiceName(sel.value);
        const count = await countCachedClips();
        if (statusEl) {
          statusEl.innerHTML = `<strong>${count}</strong> audio clips cached offline (${sel.value})`;
        }
      });
    }

    if (audBtn) {
      audBtn.addEventListener("click", () => {
        ensureAudioContext();
        speak("Hi Leanne! It's good to see you. How are you feeling today?");
      });
    }

    if (preBtn) {
      preBtn.addEventListener("click", async () => {
        ensureAudioContext();
        clearDailyQuotaLock();
        preBtn.disabled = true;
        preBtn.textContent = "Caching...";
        await precachePhrases(ROUTINE_CUES, (done, total, state) => {
          if (statusEl) {
            statusEl.textContent = `Caching ${done}/${total} (${state})...`;
          }
        });
        const finalCount = await countCachedClips();
        preBtn.disabled = false;
        preBtn.textContent = "Pre-Cache Routine Cues";
        if (statusEl) {
          statusEl.innerHTML = `<strong>${finalCount}</strong> audio clips cached offline`;
        }
      });
    }
  }

  window.FamilyVoice = {
    speak,
    stop: stopPlayback,
    unlock: ensureAudioContext,
    addLevelListener,
    startRoutineVoiceSession,
    endRoutineVoiceSession,
    precachePhrases,
    countCachedClips,
    isDailyQuotaExhausted,
    mountPicker,
    ROUTINE_CUES
  };
})();
