(function () {
  'use strict';

  const STORAGE = {
    GEMINI_KEY: 'gemini_api_key',
    VOICE_NAME: 'family_app_voice_name',
    USE_GEMINI: 'family_app_use_gemini_voice',
    TTS_COOLDOWN: 'gemini_tts_cooldown_until',
    TTS_DAILY_EXHAUSTED: 'gemini_tts_daily_exhausted_date'
  };

  const GEMINI_VOICES = [
    { id: 'Aoede', label: 'Aoede (Warm, bright & encouraging)' },
    { id: 'Leda', label: 'Leda (Gentle, soothing & calm)' },
    { id: 'Kore', label: 'Kore (Clear, steady & upbeat)' },
    { id: 'Zephyr', label: 'Zephyr (Soft, airy & relaxed)' }
  ];

  const TTS_MODELS = [
    'gemini-2.5-flash-preview-tts',
    'gemini-2.5-pro-preview-tts'
  ];

  const DEFAULT_ROUTINE_CUES = [
    'Reach softly overhead and roll your shoulders away from your ears.',
    'Sit tall, inhale to lengthen, and gently rotate side to side.',
    'Reach one arm up and lean gently side to side without rushing.',
    'Inhale through your nose for four counts, exhale slowly for six.',
    'Drop your right ear toward your right shoulder, breathe, then switch sides.',
    'Roll both shoulders up, back, and down in smooth, unhurried circles.',
    'Open your arms wide and lift your chest gently as you inhale.',
    'Hands on knees: arch chest forward on inhale, round upper back on exhale.',
    'Sit or stand tall and alternate lifting one knee at a time with control.',
    'Press through your heels to stand tall, then lower slowly back down.',
    'Hold the chair back lightly and rock smoothly from heels to toes.',
    'Soften your knees and hinge forward gently to stretch your back and hips.',
    'Shake out your hands and take three slow, steady breaths.',
    'Open your arms wide and stretch through your chest and shoulders.',
    'Inhale as you lift your chest, exhale as you gently round your spine.',
    'Breathe in quietly, pause briefly, and let a long, soft exhale melt tension.',
    'Wonderful job! You completed your gentle movement routine.'
  ];

  const DB_NAME = 'LeanneWellnessAudioCache_v1';
  const STORE_NAME = 'clips';

  let audioCtx = null;
  let activeSource = null;
  let levelRafId = null;
  let devicePulseTimer = null;
  let statusMessage = '';
  let cachedCount = 0;
  let routineSessionLock = null;
  const levelListeners = new Set();

  function getTodayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function isDailyQuotaExhausted() {
    try {
      return localStorage.getItem(STORAGE.TTS_DAILY_EXHAUSTED) === getTodayStr();
    } catch (e) {
      return false;
    }
  }

  function markDailyQuotaExhausted() {
    try {
      localStorage.setItem(STORAGE.TTS_DAILY_EXHAUSTED, getTodayStr());
      localStorage.setItem(STORAGE.TTS_COOLDOWN, String(Date.now() + 60 * 60 * 1000));
    } catch (e) {}
  }

  function clearDailyQuotaExhausted() {
    try {
      localStorage.removeItem(STORAGE.TTS_DAILY_EXHAUSTED);
      localStorage.removeItem(STORAGE.TTS_COOLDOWN);
    } catch (e) {}
  }

  function normalizeCacheText(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/\b\d+\s*(seconds?|secs?|minutes?|mins?|counts?)\b/gi, '')
      .replace(/\bstep\s+\d+\s*(of\s+\d+)?[:.-]?\s*/gi, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hashClipKey(voiceName, text) {
    const norm = normalizeCacheText(text);
    const raw = `${voiceName}::${norm}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `clip_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
  }

  function openAudioDb() {
    return new Promise((resolve) => {
      if (!('indexedDB' in window)) return resolve(null);
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function getCachedClip(id) {
    const db = await openAudioDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function putCachedClip(id, base64, sampleRate, voiceName, text) {
    const db = await openAudioDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          id,
          base64,
          sampleRate: sampleRate || 24000,
          voiceName,
          text: String(text || '').slice(0, 120),
          savedAt: Date.now()
        });
        tx.oncomplete = () => {
          refreshCacheCount();
          resolve();
        };
        tx.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  async function refreshCacheCount() {
    const db = await openAudioDb();
    if (!db) return 0;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).count();
        req.onsuccess = () => {
          cachedCount = req.result || 0;
          const badge = document.getElementById('fv-cache-count');
          if (badge) badge.textContent = `${cachedCount} audio clips cached offline`;
          resolve(cachedCount);
        };
        req.onerror = () => resolve(0);
      } catch (e) {
        resolve(0);
      }
    });
  }

  function emitLevel(val) {
    const clamped = Math.max(0, Math.min(1, Number(val) || 0));
    if (typeof window.FamilyVoice.onAudioLevel === 'function') {
      try { window.FamilyVoice.onAudioLevel(clamped); } catch (e) {}
    }
    levelListeners.forEach((fn) => {
      try { fn(clamped); } catch (e) {}
    });
  }

  function addLevelListener(fn) {
    if (typeof fn === 'function') levelListeners.add(fn);
    return () => levelListeners.delete(fn);
  }

  function getApiKey() {
    return (localStorage.getItem(STORAGE.GEMINI_KEY) || '').trim();
  }

  function validateKey(raw) {
    const k = String(raw || '').trim();
    if (!k) return { ok: false, key: '', reason: 'No Gemini API key saved yet.' };
    if (k.length < 25) return { ok: false, key: k, reason: 'Key looks too short.' };
    return { ok: true, key: k, reason: `Saved ${k.length}-character Gemini key (${k.slice(0, 6)}...${k.slice(-4)})` };
  }

  function setApiKey(raw) {
    const res = validateKey(raw);
    if (res.key) {
      localStorage.setItem(STORAGE.GEMINI_KEY, res.key);
      clearDailyQuotaExhausted();
      routineSessionLock = null;
    } else {
      localStorage.removeItem(STORAGE.GEMINI_KEY);
    }
    return res;
  }

  function getVoiceName() {
    return localStorage.getItem(STORAGE.VOICE_NAME) || 'Aoede';
  }

  function setVoiceName(name) {
    localStorage.setItem(STORAGE.VOICE_NAME, name || 'Aoede');
    routineSessionLock = null;
  }

  function isGeminiVoiceEnabled() {
    const raw = localStorage.getItem(STORAGE.USE_GEMINI);
    return raw === null ? true : raw === 'true';
  }

  function setGeminiVoiceEnabled(flag) {
    localStorage.setItem(STORAGE.USE_GEMINI, flag ? 'true' : 'false');
    routineSessionLock = null;
  }

  function stopPlayback() {
    if (levelRafId) {
      cancelAnimationFrame(levelRafId);
      levelRafId = null;
    }
    if (devicePulseTimer) {
      clearInterval(devicePulseTimer);
      devicePulseTimer = null;
    }
    if (activeSource) {
      try { activeSource.stop(); } catch (e) {}
      activeSource = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    window.FamilyVoice.isSpeaking = false;
    emitLevel(0);
  }

  function decodePcm16Base64(base64, sampleRate) {
    const bin = atob(base64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    const samples = Math.floor(bytes.byteLength / 2);
    const view = new DataView(bytes.buffer);

    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const buffer = audioCtx.createBuffer(1, samples, sampleRate || 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples; i++) {
      channel[i] = view.getInt16(i * 2, true) / 32768;
    }
    return buffer;
  }

  function playPcmClip(base64, sampleRate, onEnd) {
    try {
      const buffer = decodePcm16Base64(base64, sampleRate);
      const source = audioCtx.createBufferSource();
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.buffer = buffer;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      activeSource = source;
      window.FamilyVoice.isSpeaking = true;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!activeSource) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        emitLevel(Math.min(1, rms * 4.5));
        levelRafId = requestAnimationFrame(tick);
      };
      levelRafId = requestAnimationFrame(tick);

      source.onended = () => {
        activeSource = null;
        if (levelRafId) {
          cancelAnimationFrame(levelRafId);
          levelRafId = null;
        }
        window.FamilyVoice.isSpeaking = false;
        emitLevel(0);
        if (typeof onEnd === 'function') onEnd();
      };

      source.start(0);
      return true;
    } catch (e) {
      window.FamilyVoice.isSpeaking = false;
      emitLevel(0);
      return false;
    }
  }

  function speakWithDeviceVoice(text, onEnd) {
    if (!('speechSynthesis' in window)) {
      if (typeof onEnd === 'function') onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices() || [];
      const preferred = voices.find((v) => /Aria|Jenny|Samantha|Ava|Zira|Google UK English Female|Google US English/i.test(v.name)) || voices[0];
      const utter = new SpeechSynthesisUtterance(text);
      if (preferred) utter.voice = preferred;
      utter.rate = 0.96;
      utter.pitch = 1.04;

      let phase = 0;
      utter.onstart = () => {
        window.FamilyVoice.isSpeaking = true;
        if (devicePulseTimer) clearInterval(devicePulseTimer);
        devicePulseTimer = setInterval(() => {
          phase += 0.55;
          const wave = 0.25 + 0.55 * Math.abs(Math.sin(phase)) * (0.6 + 0.4 * Math.cos(phase * 0.43));
          emitLevel(wave);
        }, 75);
      };

      const done = () => {
        if (devicePulseTimer) {
          clearInterval(devicePulseTimer);
          devicePulseTimer = null;
        }
        window.FamilyVoice.isSpeaking = false;
        emitLevel(0);
        if (typeof onEnd === 'function') onEnd();
      };

      utter.onend = done;
      utter.onerror = done;
      window.speechSynthesis.speak(utter);
    } catch (e) {
      window.FamilyVoice.isSpeaking = false;
      emitLevel(0);
      if (typeof onEnd === 'function') onEnd();
    }
  }

  async function fetchGeminiTtsClip(text, voiceName, apiKey) {
    if (!apiKey || isDailyQuotaExhausted()) return null;

    for (const model of TTS_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: String(text) }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName }
                }
              }
            }
          })
        });

        if (res.status === 429) {
          markDailyQuotaExhausted();
          statusMessage = 'Gemini daily voice limit (10/day) reached — using steady device voice until tomorrow.';
          updateStatusDom();
          return null;
        }

        if (!res.ok) continue;

        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p) => p.inlineData && p.inlineData.data);
        if (audioPart) {
          const mime = audioPart.inlineData.mimeType || '';
          const rateMatch = mime.match(/rate=(\d+)/i);
          const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
          const clipId = hashClipKey(voiceName, text);
          await putCachedClip(clipId, audioPart.inlineData.data, sampleRate, voiceName, text);
          return { base64: audioPart.inlineData.data, sampleRate };
        }
      } catch (e) {}
    }
    return null;
  }

  async function speak(text, opts) {
    const options = opts || {};
    const onEnd = typeof options.onEnd === 'function' ? options.onEnd : null;
    const cleanText = String(text || '').trim();
    if (!cleanText) {
      if (onEnd) onEnd();
      return;
    }

    stopPlayback();

    const apiKey = getApiKey();
    const voiceName = getVoiceName();
    const wantGemini = isGeminiVoiceEnabled() && !!apiKey;

    if (!wantGemini) {
      speakWithDeviceVoice(cleanText, onEnd);
      return;
    }

    const clipId = hashClipKey(voiceName, cleanText);
    const cached = await getCachedClip(clipId);

    // If we are inside an active routine and previously locked to device voice so the voice wouldn't change mid-workout, keep it steady
    if (options.isRoutineStep && routineSessionLock === 'device') {
      speakWithDeviceVoice(cleanText, onEnd);
      return;
    }

    if (cached && cached.base64) {
      if (options.isRoutineStep && !routineSessionLock) {
        routineSessionLock = 'gemini';
      }
      const ok = playPcmClip(cached.base64, cached.sampleRate, onEnd);
      if (ok) return;
    }

    // If daily quota is already known to be exhausted, don't mix cached Gemini with uncached device voice inside a routine
    if (isDailyQuotaExhausted()) {
      if (options.isRoutineStep) {
        routineSessionLock = 'device';
      }
      speakWithDeviceVoice(cleanText, onEnd);
      return;
    }

    const fresh = await fetchGeminiTtsClip(cleanText, voiceName, apiKey);
    if (fresh && fresh.base64) {
      if (options.isRoutineStep && !routineSessionLock) {
        routineSessionLock = 'gemini';
      }
      const ok = playPcmClip(fresh.base64, fresh.sampleRate, onEnd);
      if (ok) return;
    }

    if (options.isRoutineStep) {
      routineSessionLock = 'device';
    }
    speakWithDeviceVoice(cleanText, onEnd);
  }

  function resetRoutineVoiceLock() {
    routineSessionLock = null;
  }

  async function precachePhrases(phrases, onProgress) {
    const apiKey = getApiKey();
    const voiceName = getVoiceName();
    if (!apiKey) return { cached: 0, skipped: 0, error: 'Save your Gemini API key first.' };
    if (isDailyQuotaExhausted()) return { cached: 0, skipped: 0, error: 'Daily free TTS limit (10/day) reached — try again tomorrow.' };

    const list = Array.isArray(phrases) && phrases.length ? phrases : DEFAULT_ROUTINE_CUES;
    let newlyCached = 0;
    let alreadyCached = 0;

    for (let i = 0; i < list.length; i++) {
      const line = list[i];
      const clipId = hashClipKey(voiceName, line);
      const existing = await getCachedClip(clipId);
      if (existing && existing.base64) {
        alreadyCached++;
        if (typeof onProgress === 'function') onProgress(i + 1, list.length, 'cached');
        continue;
      }
      if (isDailyQuotaExhausted()) {
        return {
          cached: newlyCached,
          skipped: alreadyCached,
          error: `Cached ${newlyCached} new clips (${alreadyCached} already saved) before hitting today's 10/day free limit.`
        };
      }
      const fetched = await fetchGeminiTtsClip(line, voiceName, apiKey);
      if (fetched) {
        newlyCached++;
        if (typeof onProgress === 'function') onProgress(i + 1, list.length, 'fetched');
      } else {
        break;
      }
    }

    await refreshCacheCount();
    return {
      cached: newlyCached,
      skipped: alreadyCached,
      error: isDailyQuotaExhausted()
        ? `Saved ${newlyCached} new clips (${alreadyCached} already offline). Daily 10/day limit reached — remaining clips will finish tomorrow.`
        : ''
    };
  }

  function updateStatusDom() {
    const el = document.getElementById('fv-status-text');
    if (el) el.textContent = statusMessage;
  }

  function renderPicker(container) {
    if (!container) return;
    const currentVoice = getVoiceName();
    const enabled = isGeminiVoiceEnabled();
    const exhausted = isDailyQuotaExhausted();

    statusMessage = exhausted
      ? 'Gemini daily voice limit (10/day) reached — using steady device voice until tomorrow.'
      : (getApiKey() ? `AI Voice (${currentVoice}) + Local Cache Ready` : 'Using built-in device voice (add key above for AI voice)');

    container.innerHTML = `
      <div style="background:#FFFFFF; border:1px solid #CBD5E1; border-radius:14px; padding:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
          <strong style="font-size:0.86rem; color:#0F172A;">Coach Voice &amp; Offline Cache</strong>
          <span id="fv-cache-count" style="font-size:0.74rem; font-weight:700; color:#15803D; background:#DCFCE7; padding:3px 8px; border-radius:999px;">${cachedCount} audio clips cached offline</span>
        </div>
        <div style="display:flex; gap:8px; align-items:center; margin-bottom:8px;">
          <select id="fv-voice-select" style="flex:1; padding:8px 10px; border-radius:10px; border:1px solid #CBD5E1; font-size:0.86rem; font-weight:600;">
            ${GEMINI_VOICES.map((v) => `<option value="${v.id}" ${v.id === currentVoice ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>
          <label style="display:flex; align-items:center; gap:5px; font-size:0.8rem; font-weight:700; white-space:nowrap; cursor:pointer;">
            <input type="checkbox" id="fv-use-gemini" ${enabled ? 'checked' : ''} />
            AI Voice
          </label>
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
          <button type="button" id="fv-audition-btn" style="background:#F37021; color:#FFFFFF; border:none; border-radius:10px; padding:8px 12px; font-size:0.82rem; font-weight:700; cursor:pointer;">Audition Voice</button>
          <button type="button" id="fv-precache-btn" style="background:#0F172A; color:#FFFFFF; border:none; border-radius:10px; padding:8px 12px; font-size:0.82rem; font-weight:700; cursor:pointer;">Pre-Cache Routine Cues</button>
        </div>
        <small id="fv-status-text" style="display:block; font-size:0.76rem; font-weight:600; color:#475569;">${statusMessage}</small>
      </div>
    `;

    refreshCacheCount();

    const sel = container.querySelector('#fv-voice-select');
    if (sel) {
      sel.addEventListener('change', () => {
        setVoiceName(sel.value);
        renderPicker(container);
      });
    }

    const chk = container.querySelector('#fv-use-gemini');
    if (chk) {
      chk.addEventListener('change', () => {
        setGeminiVoiceEnabled(chk.checked);
        renderPicker(container);
      });
    }

    const audBtn = container.querySelector('#fv-audition-btn');
    if (audBtn) {
      audBtn.addEventListener('click', () => {
        speak('Hi there! Take a deep, comfortable breath and move at your own gentle pace.');
      });
    }

    const preBtn = container.querySelector('#fv-precache-btn');
    if (preBtn) {
      preBtn.addEventListener('click', async () => {
        preBtn.disabled = true;
        preBtn.textContent = 'Caching...';
        const res = await precachePhrases(DEFAULT_ROUTINE_CUES, (done, total) => {
          preBtn.textContent = `Caching ${done}/${total}...`;
        });
        preBtn.disabled = false;
        preBtn.textContent = 'Pre-Cache Routine Cues';
        statusMessage = res.error || `All ${res.cached + res.skipped} routine cues are cached offline!`;
        updateStatusDom();
      });
    }
  }

  window.FamilyVoice = {
    speak,
    stop: stopPlayback,
    getApiKey,
    setApiKey,
    validateKey,
    getVoiceName,
    setVoiceName,
    isGeminiVoiceEnabled,
    setGeminiVoiceEnabled,
    renderPicker,
    addLevelListener,
    precachePhrases,
    resetRoutineVoiceLock,
    onAudioLevel: null,
    isSpeaking: false
  };

  if (typeof window !== 'undefined') {
    refreshCacheCount();
  }
})();
