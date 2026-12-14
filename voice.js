(function () {
  'use strict';

  const STORAGE_KEY = 'gemini_api_key';
  const VOICE_NAME_KEY = 'family_app_voice_name';
  const USE_GEMINI_KEY = 'family_app_use_gemini_voice';
  const RATE_KEY = 'family_app_voice_rate';
  const TTS_COOLDOWN_KEY = 'gemini_tts_cooldown_until';

  const GEMINI_VOICES = [
    { id: 'Aoede', label: 'Aoede (Warm & Natural Female)' },
    { id: 'Leda', label: 'Leda (Bright & Encouraging Female)' },
    { id: 'Kore', label: 'Kore (Calm & Soothing Female)' },
    { id: 'Zephyr', label: 'Zephyr (Gentle & Clear)' },
    { id: 'Puck', label: 'Puck (Friendly & Upbeat)' }
  ];

  const ALLOWED_VOICE_IDS = new Set(GEMINI_VOICES.map((v) => v.id));

  const TTS_MODELS = [
    'gemini-3.8-flash-tts',
    'gemini-2.5-flash-preview-tts'
  ];

  const STANDARD_CUES = [
    'Hi Leanne! Ready for a gentle stretch or check-in whenever you are.',
    'Five seconds left.',
    'Paused. Say resume whenever you are ready.',
    'Resuming your routine.',
    'Shoulder & Arm Stretch. Reach softly overhead and roll your shoulders away from your ears.',
    'Seated Spinal Twist. Sit tall, inhale to lengthen, and gently rotate side to side.',
    'Side Bend Reach. Reach one arm up and lean gently side to side without rushing.',
    'Deep Belly Breathing. Inhale through your nose for four counts, exhale slowly for six.',
    'Gentle Neck Side Tilts. Drop your right ear toward your right shoulder, breathe, then switch sides.',
    'Slow Shoulder Rolls. Roll both shoulders up, back, and down in smooth, unhurried circles.',
    'Chest & Arm Opener. Open your arms wide and lift your chest gently as you inhale.',
    'Seated Cat-Cow Flow. Hands on knees: arch chest forward on inhale, round upper back on exhale.',
    'Gentle Knee Lifts. Sit or stand tall and alternate lifting one knee at a time with control.',
    'Chair Sit-to-Stand Squats. Press through your heels to stand tall, then lower slowly back down.',
    'Heel & Toe Calf Raises. Hold the chair back lightly and rock smoothly from heels to toes.',
    'Standing Hip & Back Stretch. Soften your knees and hinge forward gently to stretch your back and hips.',
    'Calming Reset Breath. Shake out your hands and take three slow, steady breaths.',
    'Gentle Cat-Cow Spine Flow. Inhale as you lift your chest, exhale as you gently round your spine.',
    '4-7-8 Relaxation Breathing. Breathe in quietly, pause briefly, and let a long, soft exhale melt tension.',
    'Wonderful job completing Gentle Morning Wake-Up. Take a sip of water and enjoy the rest of your day.',
    'Wonderful job completing Neck & Upper Back Relief. Take a sip of water and enjoy the rest of your day.',
    'Wonderful job completing Low-Impact Chair & Balance. Take a sip of water and enjoy the rest of your day.',
    'Wonderful job completing Evening Tension Release. Take a sip of water and enjoy the rest of your day.'
  ];

  let currentAudio = null;
  let audioCtx = null;
  let analyser = null;
  let rafId = null;
  let lastError = '';
  let lastStatus = '';
  const levelListeners = new Set();

  function normalizeCacheText(text) {
    return String(text || '')
      .trim()
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\b\d+\s*seconds?\s*left\b/g, 'five seconds left')
      .replace(/\s+/g, ' ')
      .replace(/[.!?]+$/g, '');
  }

  const AudioCache = {
    dbPromise: null,
    open() {
      if (this.dbPromise) return this.dbPromise;
      this.dbPromise = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
        const req = indexedDB.open('LeanneWellnessAudioCache_v1', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('clips')) {
            db.createObjectStore('clips', { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      return this.dbPromise;
    },
    async keyFor(voiceName, text) {
      const raw = `${voiceName}::${normalizeCacheText(text)}`;
      if (crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
      return raw.slice(0, 180);
    },
    async get(voiceName, text) {
      try {
        const db = await this.open();
        const id = await this.keyFor(voiceName, text);
        return await new Promise((resolve) => {
          const tx = db.transaction('clips', 'readonly');
          const req = tx.objectStore('clips').get(id);
          req.onsuccess = () => resolve(req.result ? req.result.blob : null);
          req.onerror = () => resolve(null);
        });
      } catch (e) {
        return null;
      }
    },
    async set(voiceName, text, blob) {
      try {
        const db = await this.open();
        const id = await this.keyFor(voiceName, text);
        await new Promise((resolve) => {
          const tx = db.transaction('clips', 'readwrite');
          tx.objectStore('clips').put({ id, voiceName, blob, savedAt: Date.now() });
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      } catch (e) {}
    },
    async count(voiceName) {
      try {
        const db = await this.open();
        return await new Promise((resolve) => {
          const tx = db.transaction('clips', 'readonly');
          const req = tx.objectStore('clips').getAll();
          req.onsuccess = () => {
            const rows = req.result || [];
            resolve(voiceName ? rows.filter((r) => r.voiceName === voiceName).length : rows.length);
          };
          req.onerror = () => resolve(0);
        });
      } catch (e) {
        return 0;
      }
    }
  };

  function cleanKey(raw) {
    return String(raw || '').trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
  }

  function normalizeVoiceName(rawVoice) {
    const v = String(rawVoice || '').trim();
    if (!v) return 'Aoede';
    if (ALLOWED_VOICE_IDS.has(v)) return v;
    const match = GEMINI_VOICES.find((g) => g.id.toLowerCase() === v.toLowerCase());
    if (match) return match.id;
    localStorage.setItem(VOICE_NAME_KEY, 'Aoede');
    return 'Aoede';
  }

  function getApiKey() {
    let key = cleanKey(localStorage.getItem(STORAGE_KEY));
    if (!key) {
      try {
        const raw = localStorage.getItem('leanne_wellness_data_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.apiKey) key = cleanKey(parsed.apiKey);
        }
      } catch (e) {}
    }
    return key;
  }

  function validateKey(raw) {
    const k = cleanKey(raw);
    if (!k) {
      return { ok: false, key: '', reason: 'No API key entered yet.' };
    }
    if (k.startsWith('...') || k.length < 15) {
      return {
        ok: false,
        key: k,
        reason: `Only ${k.length} characters pasted ("${k}"). Tap the key name in Google AI Studio to reveal the full key before copying.`
      };
    }
    return {
      ok: true,
      key: k,
      reason: `Saved ${k.length}-character key (${k.slice(0, 6)}...${k.slice(-4)}). Tap Audition Voice to test.`
    };
  }

  function setApiKey(raw) {
    const check = validateKey(raw);
    localStorage.setItem(STORAGE_KEY, check.key);
    localStorage.removeItem(TTS_COOLDOWN_KEY);
    normalizeVoiceName(localStorage.getItem(VOICE_NAME_KEY));
    if (check.ok) {
      localStorage.setItem(USE_GEMINI_KEY, 'true');
      lastError = '';
      lastStatus = check.reason;
    } else {
      lastError = check.reason;
      lastStatus = '';
    }
    try {
      const rawData = localStorage.getItem('leanne_wellness_data_v1');
      if (rawData) {
        const parsed = JSON.parse(rawData);
        parsed.apiKey = check.key;
        localStorage.setItem('leanne_wellness_data_v1', JSON.stringify(parsed));
      }
    } catch (e) {}
    return check;
  }

  (function ingestUrlKey() {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlKey = params.get('key') || params.get('apikey');
      if (urlKey) {
        setApiKey(urlKey);
        params.delete('key');
        params.delete('apikey');
        const cleanSearch = params.toString();
        const newUrl = window.location.pathname + (cleanSearch ? '?' + cleanSearch : '') + window.location.hash;
        window.history.replaceState({}, '', newUrl);
      }
    } catch (e) {}
  })();

  function emitLevel(lvl) {
    if (typeof window.FamilyVoice?.onAudioLevel === 'function') {
      try { window.FamilyVoice.onAudioLevel(lvl); } catch (e) {}
    }
    levelListeners.forEach((fn) => {
      try { fn(lvl); } catch (e) {}
    });
  }

  function stopLevelLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    emitLevel(0);
  }

  function startLevelLoop() {
    stopLevelLoop();
    if (!analyser) return;
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      if (!currentAudio || currentAudio.paused || currentAudio.ended) {
        stopLevelLoop();
        return;
      }
      analyser.getByteFrequencyData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i];
      const avg = sum / (data.length * 255);
      emitLevel(Math.min(1, avg * 2.8));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function pcm16ToWavBlob(base64Pcm, sampleRate) {
    const bin = atob(base64Pcm);
    const pcmBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) pcmBytes[i] = bin.charCodeAt(i);

    const wavBuffer = new ArrayBuffer(44 + pcmBytes.length);
    const view = new DataView(wavBuffer);
    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + pcmBytes.length, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, pcmBytes.length, true);

    new Uint8Array(wavBuffer, 44).set(pcmBytes);
    return new Blob([wavBuffer], { type: 'audio/wav' });
  }

  function base64ToBlob(base64, mimeType) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mimeType });
  }

  async function fetchGeminiAudioBlob(text, apiKey, requestedVoice) {
    const errors = [];
    const safeVoice = normalizeVoiceName(requestedVoice);

    for (const model of TTS_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const body = {
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: safeVoice
                }
              }
            }
          }
        };

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });

        if (!res.ok) {
          let errMsg = `HTTP ${res.status}`;
          try {
            const errJson = await res.json();
            if (errJson && errJson.error && errJson.error.message) errMsg = `${res.status}: ${errJson.error.message}`;
          } catch (e) {}

          if (res.status === 429) {
            localStorage.setItem(TTS_COOLDOWN_KEY, String(Date.now() + 15 * 60 * 1000));
            throw new Error('Gemini free-tier daily voice limit (10/day) reached. Playing cached or device voice automatically.');
          }
          errors.push(`${model}: ${errMsg}`);
          continue;
        }

        const json = await res.json();
        const parts = (json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts) || [];
        const audioPart = parts.find((p) => p.inlineData && p.inlineData.data);
        if (!audioPart) {
          errors.push(`${model}: returned no audio data.`);
          continue;
        }

        const mime = (audioPart.inlineData.mimeType || '').toLowerCase();
        const b64 = audioPart.inlineData.data;

        if (mime.includes('pcm') || mime.includes('l16')) {
          const rateMatch = mime.match(/rate=(\d+)/);
          const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
          return { blob: pcm16ToWavBlob(b64, rate), model, voiceName: safeVoice };
        }
        return { blob: base64ToBlob(b64, mime || 'audio/wav'), model, voiceName: safeVoice };
      } catch (err) {
        if (err && String(err.message).includes('daily voice limit')) throw err;
        errors.push(`${model}: ${err.message || err}`);
      }
    }
    throw new Error(errors.join(' | ') || 'No working Gemini TTS model found.');
  }

  function stop() {
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.src = '';
      } catch (e) {}
      currentAudio = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    stopLevelLoop();
  }

  function speakOffline(text, rate, onEnd) {
    if (!('speechSynthesis' in window)) {
      if (onEnd) onEnd();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = rate || 0.96;
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) => /en[-_](US|GB)/i.test(v.lang) && /(natural|female|samantha|aria|jenny|google us english)/i.test(v.name))
        || voices.find((v) => /en[-_](US|GB)/i.test(v.lang));
      if (preferred) utter.voice = preferred;

      let simTimer = null;
      let phase = 0;
      utter.onstart = () => {
        simTimer = setInterval(() => {
          phase += 0.7;
          const wave = 0.28 + 0.52 * Math.abs(Math.sin(phase)) * (0.6 + 0.4 * Math.cos(phase * 1.6));
          emitLevel(wave);
        }, 70);
      };
      utter.onend = () => {
        if (simTimer) clearInterval(simTimer);
        emitLevel(0);
        if (onEnd) onEnd();
      };
      utter.onerror = () => {
        if (simTimer) clearInterval(simTimer);
        emitLevel(0);
        if (onEnd) onEnd();
      };
      window.speechSynthesis.speak(utter);
    } catch (e) {
      emitLevel(0);
      if (onEnd) onEnd();
    }
  }

  async function playBlobWithAnalyser(blob, rate, cleanText, onEnd) {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = rate;
    currentAudio = audio;

    try {
      const AudioContextCls = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCls) {
        if (!audioCtx) audioCtx = new AudioContextCls();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
        const src = audioCtx.createMediaElementSource(audio);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
      }
    } catch (e) {
      analyser = null;
    }

    audio.onplay = () => {
      if (analyser) startLevelLoop();
      else {
        let phase = 0;
        const sim = setInterval(() => {
          if (!currentAudio || currentAudio.paused || currentAudio.ended) {
            clearInterval(sim);
            emitLevel(0);
          } else {
            phase += 0.7;
            emitLevel(0.3 + 0.5 * Math.abs(Math.sin(phase)));
          }
        }, 70);
      }
    };

    audio.onended = () => {
      URL.revokeObjectURL(url);
      stopLevelLoop();
      currentAudio = null;
      if (onEnd) onEnd();
    };

    audio.onerror = () => {
      URL.revokeObjectURL(url);
      stopLevelLoop();
      currentAudio = null;
      speakOffline(cleanText, rate, onEnd);
    };

    await audio.play();
  }

  async function speak(text, opts = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return;
    stop();

    const rate = parseFloat(localStorage.getItem(RATE_KEY) || '0.96') || 0.96;
    const voiceName = normalizeVoiceName(opts.voiceName || localStorage.getItem(VOICE_NAME_KEY));
    const check = validateKey(getApiKey());
    const useGemini = check.ok && localStorage.getItem(USE_GEMINI_KEY) !== 'false';

    const cachedBlob = await AudioCache.get(voiceName, cleanText);
    if (cachedBlob) {
      lastError = '';
      lastStatus = `Playing ${voiceName} (Saved Locally)`;
      if (typeof opts.onStatus === 'function') opts.onStatus({ ok: true, message: lastStatus });
      await playBlobWithAnalyser(cachedBlob, rate, cleanText, opts.onEnd);
      return;
    }

    const cooldownUntil = Number(localStorage.getItem(TTS_COOLDOWN_KEY) || '0');
    const inCooldown = !opts.forceRetry && Date.now() < cooldownUntil;

    if (useGemini && navigator.onLine && !inCooldown) {
      try {
        const { blob, model } = await fetchGeminiAudioBlob(cleanText, check.key, voiceName);
        await AudioCache.set(voiceName, cleanText, blob);
        lastError = '';
        lastStatus = `Playing ${voiceName} via ${model}`;
        if (typeof opts.onStatus === 'function') opts.onStatus({ ok: true, message: lastStatus });
        await playBlobWithAnalyser(blob, rate, cleanText, opts.onEnd);
        return;
      } catch (err) {
        lastError = err.message || String(err);
        if (typeof opts.onStatus === 'function') opts.onStatus({ ok: false, message: lastError });
      }
    } else if (inCooldown) {
      lastError = 'Gemini daily voice limit reached (10/day). Using device voice fallback.';
      if (typeof opts.onStatus === 'function') opts.onStatus({ ok: false, message: lastError });
    } else if (!check.ok && check.key) {
      lastError = check.reason;
      if (typeof opts.onStatus === 'function') opts.onStatus({ ok: false, message: lastError });
    }

    speakOffline(cleanText, rate, opts.onEnd);
  }

  async function precachePhrases(phrases, onProgress) {
    const check = validateKey(getApiKey());
    if (!check.ok) {
      return { cached: 0, skipped: 0, error: check.reason };
    }
    const voiceName = normalizeVoiceName(localStorage.getItem(VOICE_NAME_KEY));
    const list = Array.isArray(phrases) && phrases.length ? phrases : STANDARD_CUES;
    let cached = 0;
    let skipped = 0;

    for (let i = 0; i < list.length; i++) {
      const phrase = String(list[i] || '').trim();
      if (!phrase) continue;
      const existing = await AudioCache.get(voiceName, phrase);
      if (existing) {
        skipped++;
        if (typeof onProgress === 'function') onProgress({ done: i + 1, total: list.length, cached, skipped, status: 'Already cached' });
        continue;
      }
      try {
        const { blob } = await fetchGeminiAudioBlob(phrase, check.key, voiceName);
        await AudioCache.set(voiceName, phrase, blob);
        cached++;
        if (typeof onProgress === 'function') onProgress({ done: i + 1, total: list.length, cached, skipped, status: `Saved ${cached} new clips` });
        await new Promise((r) => setTimeout(r, 350));
      } catch (err) {
        return { cached, skipped, error: err.message || String(err) };
      }
    }
    return { cached, skipped, error: '' };
  }

  function renderPicker(container) {
    if (!container) return;
    const check = validateKey(getApiKey());
    const savedVoice = normalizeVoiceName(localStorage.getItem(VOICE_NAME_KEY));
    const savedRate = localStorage.getItem(RATE_KEY) || '0.96';

    const badgeText = check.ok ? 'AI Voice + Local Cache Ready' : 'Offline Neural Mode';
    const badgeBg = check.ok ? '#78BE20' : '#4E5A47';

    container.innerHTML = `
      <div style="background:#26303D; color:#FFFFFF; border-radius:14px; padding:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
          <strong style="font-size:0.9rem;">Coach &amp; App Voice Settings</strong>
          <span id="fv-mode-badge" style="background:${badgeBg}; color:#FFFFFF; font-size:0.72rem; font-weight:700; padding:4px 9px; border-radius:999px; white-space:nowrap;">${badgeText}</span>
        </div>

        <div id="fv-cache-summary" style="font-size:0.78rem; color:#CBD5E1; margin-bottom:6px;">
          ${check.ok ? 'Gemini AI Voice (Aoede / Leda + Offline Audio Cache)' : 'Offline Device Voice (Works Without Internet)'}
        </div>

        <select id="fv-voice-select" style="width:100%; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.86rem; margin-bottom:10px;">
          ${check.ok
            ? GEMINI_VOICES.map((v) => `<option value="${v.id}" ${v.id === savedVoice ? 'selected' : ''}>${v.label}</option>`).join('')
            : '<option value="offline">English United States (Device Default)</option>'
          }
        </select>

        <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:#CBD5E1; margin-bottom:4px;">
          <span>Speaking Pace</span>
          <span id="fv-rate-val">${savedRate}x</span>
        </div>
        <input type="range" id="fv-rate-slider" min="0.75" max="1.25" step="0.02" value="${savedRate}" style="width:100%; accent-color:#F37021; margin-bottom:10px;" />

        <div id="fv-diag-box" style="display:${lastError || lastStatus ? 'block' : 'none'}; background:${lastError ? 'rgba(220,38,38,0.22)' : 'rgba(120,190,32,0.22)'}; border:1px solid ${lastError ? '#F87171' : '#78BE20'}; color:#FFFFFF; font-size:0.78rem; padding:8px 10px; border-radius:10px; margin-bottom:10px; line-height:1.35; word-break:break-word;">
          ${lastError || lastStatus}
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" id="fv-audition-btn" style="flex:1; background:#F37021; color:#FFFFFF; border:none; border-radius:10px; padding:10px; font-weight:800; font-size:0.88rem; cursor:pointer;">&#9654; Audition Voice</button>
          <button type="button" id="fv-precache-btn" style="background:#78BE20; color:#1E293B; border:none; border-radius:10px; padding:10px 12px; font-weight:800; font-size:0.84rem; cursor:pointer;">Pre-Cache Cues</button>
          <button type="button" id="fv-stop-btn" style="background:#475569; color:#FFFFFF; border:none; border-radius:10px; padding:10px 14px; font-weight:700; font-size:0.86rem; cursor:pointer;">Stop</button>
        </div>
      </div>
    `;

    const summaryEl = container.querySelector('#fv-cache-summary');
    if (summaryEl && check.ok) {
      AudioCache.count(savedVoice).then((cnt) => {
        summaryEl.textContent = `Gemini AI Voice (${savedVoice}) • ${cnt} audio clip${cnt === 1 ? '' : 's'} cached offline`;
      });
    }

    const voiceSel = container.querySelector('#fv-voice-select');
    if (voiceSel && check.ok) {
      voiceSel.addEventListener('change', () => {
        const nextV = normalizeVoiceName(voiceSel.value);
        localStorage.setItem(VOICE_NAME_KEY, nextV);
        if (summaryEl) {
          AudioCache.count(nextV).then((cnt) => {
            summaryEl.textContent = `Gemini AI Voice (${nextV}) • ${cnt} audio clip${cnt === 1 ? '' : 's'} cached offline`;
          });
        }
      });
    }

    const slider = container.querySelector('#fv-rate-slider');
    const rateVal = container.querySelector('#fv-rate-val');
    if (slider) {
      slider.addEventListener('input', () => {
        rateVal.textContent = `${slider.value}x`;
        localStorage.setItem(RATE_KEY, slider.value);
      });
    }

    const diagBox = container.querySelector('#fv-diag-box');
    const audBtn = container.querySelector('#fv-audition-btn');
    if (audBtn) {
      audBtn.addEventListener('click', () => {
        const activeVoice = normalizeVoiceName(localStorage.getItem(VOICE_NAME_KEY));
        if (diagBox) {
          diagBox.style.display = 'block';
          diagBox.style.background = 'rgba(243,112,33,0.22)';
          diagBox.style.borderColor = '#F37021';
          diagBox.textContent = check.ok
            ? `Connecting to Gemini (${activeVoice})...`
            : (check.reason + ' Playing device voice fallback...');
        }
        speak("Hi Leanne! I'm your wellness coach. Take a gentle breath in, and let's have a wonderful day.", {
          voiceName: activeVoice,
          forceRetry: true,
          onStatus: (st) => {
            if (!diagBox) return;
            diagBox.style.display = 'block';
            diagBox.style.background = st.ok ? 'rgba(120,190,32,0.22)' : 'rgba(220,38,38,0.25)';
            diagBox.style.borderColor = st.ok ? '#78BE20' : '#F87171';
            diagBox.textContent = st.message;
          }
        });
      });
    }

    const precacheBtn = container.querySelector('#fv-precache-btn');
    if (precacheBtn) {
      precacheBtn.addEventListener('click', async () => {
        if (!diagBox) return;
        diagBox.style.display = 'block';
        diagBox.style.background = 'rgba(243,112,33,0.22)';
        diagBox.style.borderColor = '#F37021';
        diagBox.textContent = 'Caching routine cues locally (up to 10/day on free tier)...';
        const res = await precachePhrases(STANDARD_CUES, (p) => {
          diagBox.textContent = `Caching routine cues (${p.done}/${p.total}): ${p.cached} saved, ${p.skipped} already cached...`;
        });
        if (res.error) {
          diagBox.style.background = 'rgba(220,38,38,0.25)';
          diagBox.style.borderColor = '#F87171';
          diagBox.textContent = `Cached ${res.cached} new (${res.skipped} already saved). Stopped at quota limit: ${res.error}`;
        } else {
          diagBox.style.background = 'rgba(120,190,32,0.22)';
          diagBox.style.borderColor = '#78BE20';
          diagBox.textContent = `All ${res.cached + res.skipped} routine cues ready offline (${res.cached} newly saved)!`;
        }
      });
    }

    const stopBtn = container.querySelector('#fv-stop-btn');
    if (stopBtn) stopBtn.addEventListener('click', stop);
  }

  window.FamilyVoice = {
    speak,
    stop,
    renderPicker,
    setApiKey,
    getApiKey,
    validateKey,
    precachePhrases,
    STANDARD_CUES,
    onAudioLevel: null,
    addLevelListener: (fn) => levelListeners.add(fn),
    removeLevelListener: (fn) => levelListeners.delete(fn)
  };
})();
