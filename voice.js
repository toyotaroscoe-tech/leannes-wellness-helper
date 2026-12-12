// voice.js — Shared Hybrid Neural & Conversational Audio + Lip-Sync Module
// Provides real-time Web Audio mouth amplitude for Gemini TTS and syllable pulses for offline neural voices.

(function (global) {
  'use strict';

  const STORAGE_KEY_VOICE = 'family_app_voice_name';
  const STORAGE_KEY_VOICE_URI = 'family_app_voice_uri';
  const STORAGE_KEY_GEMINI_VOICE = 'family_app_gemini_voice';
  const STORAGE_KEY_USE_GEMINI = 'family_app_use_gemini_voice';
  const STORAGE_KEY_RATE = 'family_app_voice_rate';

  // Auto-save Gemini API key if passed via ?key=AIza... so Leanne never has to type it on her phone
  try {
    const params = new URLSearchParams(global.location.search);
    const urlKey = (params.get('key') || params.get('apikey') || '').trim();
    if (urlKey.startsWith('AIza')) {
      localStorage.setItem('gemini_api_key', urlKey);
      localStorage.setItem(STORAGE_KEY_USE_GEMINI, 'true');
      params.delete('key');
      params.delete('apikey');
      const cleanSearch = params.toString();
      const cleanUrl = global.location.pathname + (cleanSearch ? '?' + cleanSearch : '') + global.location.hash;
      global.history.replaceState({}, '', cleanUrl);
    }
  } catch (_) {}

  const GEMINI_VOICES = [
    { id: 'Aoede', label: 'Aoede (Warm & Encouraging)' },
    { id: 'Kore', label: 'Kore (Calm & Steady)' },
    { id: 'Leda', label: 'Leda (Bright & Supportive)' },
    { id: 'Puck', label: 'Puck (Upbeat & Friendly)' }
  ];

  const PREFERRED_LOCAL_PATTERNS = [
    /Google US English/i,
    /Microsoft Aria Online.*Natural/i,
    /Microsoft Jenny Online.*Natural/i,
    /Samantha/i,
    /Ava/i,
    /Google UK English Female/i,
    /en-us-x-sfg/i,
    /en-us-x-tpf/i,
    /Natural/i,
    /Neural/i,
    /en-US/i,
    /en_US/i
  ];

  let cachedVoices = [];
  let speakingStateListeners = new Set();
  let audioLevelListeners = new Set();
  let currentAudio = null;
  let speaking = false;
  let speakGen = 0;
  let audioCtx = null;
  let analyser = null;
  let levelRaf = null;
  let boundaryPulseTimer = null;

  function emitAudioLevel(val) {
    const clamped = Math.max(0, Math.min(1, Number(val) || 0));
    audioLevelListeners.forEach((fn) => {
      try {
        fn(clamped);
      } catch (_) {}
    });
  }

  function setSpeaking(state) {
    speaking = Boolean(state);
    document.documentElement.classList.toggle('coach-speaking', speaking);
    if (!speaking) {
      cancelAnimationFrame(levelRaf);
      clearTimeout(boundaryPulseTimer);
      emitAudioLevel(0);
    }
    speakingStateListeners.forEach((fn) => {
      try {
        fn(speaking);
      } catch (_) {}
    });
  }

  function scoreVoice(v) {
    let score = 0;
    const name = `${v.name || ''} ${v.lang || ''} ${v.voiceURI || ''}`;
    if (/^en[-_]/i.test(v.lang || '')) score += 20;
    PREFERRED_LOCAL_PATTERNS.forEach((rx, idx) => {
      if (rx.test(name)) score += (PREFERRED_LOCAL_PATTERNS.length - idx) * 10;
    });
    if (v.localService === false) score += 8;
    return score;
  }

  function formatVoiceLabel(v, idx) {
    const rawName = (v.name || '').trim();
    const lang = (v.lang || '').replace('_', '-');
    const uri = (v.voiceURI || '').toLowerCase();
    let tag = '';
    const codeMatch = uri.match(/en-[a-z]{2}-x-([a-z0-9]+)/i);
    if (codeMatch) {
      const code = codeMatch[1].toUpperCase();
      const friendlyCodes = {
        SFG: 'Voice 1 (Warm Female)',
        TPF: 'Voice 2 (Clear Female)',
        IOL: 'Voice 3 (Deep)',
        IOMG: 'Voice 4 (Bright)',
        IOM: 'Voice 5 (Steady)',
        SFH: 'Voice 6 (Soft)',
        SFI: 'Voice 7 (Crisp)'
      };
      tag = friendlyCodes[code] || `Variant ${code}`;
    } else if (/network/i.test(uri) || v.localService === false) {
      tag = 'HD Network';
    } else if (/local/i.test(uri)) {
      tag = `Device #${idx + 1}`;
    }
    const base = rawName || `Voice ${idx + 1}`;
    return tag && !base.includes(tag) ? `${base} — ${tag} (${lang})` : `${base} (${lang})`;
  }

  function loadLocalVoices() {
    if (!('speechSynthesis' in global)) return [];
    const list = global.speechSynthesis.getVoices() || [];
    if (list.length) {
      const filtered = list.filter((v) => /^en/i.test(v.lang || '') || list.length < 6);
      const seen = new Set();
      const unique = [];
      for (const v of filtered) {
        const key = `${v.name}||${v.voiceURI}`;
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(v);
        }
      }
      cachedVoices = unique.sort((a, b) => scoreVoice(b) - scoreVoice(a));
    }
    return cachedVoices;
  }

  if ('speechSynthesis' in global) {
    loadLocalVoices();
    global.speechSynthesis.onvoiceschanged = () => loadLocalVoices();
  }

  function getSelectedLocalVoice() {
    const liveList = ('speechSynthesis' in global && global.speechSynthesis.getVoices()) || [];
    const voices = liveList.length ? loadLocalVoices() : cachedVoices;
    if (!voices.length) return null;

    const savedUri = localStorage.getItem(STORAGE_KEY_VOICE_URI);
    const savedName = localStorage.getItem(STORAGE_KEY_VOICE);

    if (savedUri) {
      const byUri = voices.find((v) => v.voiceURI === savedUri);
      if (byUri) return byUri;
    }
    if (savedName) {
      const byName = voices.find((v) => v.name === savedName);
      if (byName) return byName;
    }
    return voices[0];
  }

  function getApiKey(explicitKey) {
    if (explicitKey) return explicitKey.trim();
    const candidateKeys = [
      'gemini_api_key',
      'GEMINI_API_KEY',
      'wellness_gemini_key',
      'apiKey',
      'google_api_key'
    ];
    for (const k of candidateKeys) {
      const val = localStorage.getItem(k);
      if (val && val.trim().startsWith('AIza')) return val.trim();
    }
    try {
      const raw = localStorage.getItem('leanne_wellness_data_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.apiKey === 'string' && parsed.apiKey.trim().startsWith('AIza')) {
          return parsed.apiKey.trim();
        }
      }
    } catch (_) {}
    return '';
  }

  function stop() {
    speakGen++;
    cancelAnimationFrame(levelRaf);
    clearTimeout(boundaryPulseTimer);
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (_) {}
      currentAudio = null;
    }
    if ('speechSynthesis' in global) {
      try {
        global.speechSynthesis.cancel();
      } catch (_) {}
    }
    setSpeaking(false);
  }

  function splitSentences(text) {
    const clean = String(text || '')
      .replace(/[*#_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return [];
    const parts = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
    return parts.map((s) => s.trim()).filter(Boolean);
  }

  function pulseSyllable() {
    if (!speaking) return;
    emitAudioLevel(0.55 + Math.random() * 0.35);
    clearTimeout(boundaryPulseTimer);
    boundaryPulseTimer = setTimeout(() => {
      if (speaking) emitAudioLevel(0.12);
    }, 130);
  }

  function speakLocal(text, opts = {}) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in global)) {
        setSpeaking(false);
        resolve(false);
        return;
      }
      const sentences = splitSentences(text);
      if (!sentences.length) {
        setSpeaking(false);
        resolve(false);
        return;
      }

      const myGen = ++speakGen;
      const voice = getSelectedLocalVoice();
      const rate = Number(opts.rate || localStorage.getItem(STORAGE_KEY_RATE) || 0.96);
      const pitch = Number(opts.pitch || 1.03);

      try {
        global.speechSynthesis.cancel();
        if (global.speechSynthesis.paused) global.speechSynthesis.resume();
      } catch (_) {}

      setSpeaking(true);
      let index = 0;

      let fallbackTimer = setInterval(() => {
        if (myGen !== speakGen || !speaking) {
          clearInterval(fallbackTimer);
          return;
        }
        emitAudioLevel(0.22 + Math.random() * 0.45);
      }, 160);

      function nextSentence() {
        if (myGen !== speakGen || !speaking || index >= sentences.length) {
          clearInterval(fallbackTimer);
          if (myGen === speakGen) setSpeaking(false);
          resolve(true);
          return;
        }
        const utter = new SpeechSynthesisUtterance(sentences[index++]);
        if (voice) {
          utter.voice = voice;
          if (voice.lang) utter.lang = voice.lang;
        }
        utter.rate = rate;
        utter.pitch = pitch;
        utter.onboundary = () => {
          clearInterval(fallbackTimer);
          pulseSyllable();
        };
        utter.onend = () => {
          emitAudioLevel(0);
          setTimeout(nextSentence, 110);
        };
        utter.onerror = () => {
          clearInterval(fallbackTimer);
          if (myGen === speakGen) setSpeaking(false);
          resolve(false);
        };
        global.speechSynthesis.speak(utter);
      }

      setTimeout(nextSentence, 60);
    });
  }

  function pcm16ToWavBlob(base64Pcm, sampleRate = 24000) {
    const raw = atob(base64Pcm);
    const numBytes = raw.length;
    const buffer = new ArrayBuffer(44 + numBytes);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numBytes, true);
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
    view.setUint32(40, numBytes, true);

    const out = new Uint8Array(buffer, 44);
    for (let i = 0; i < numBytes; i++) out[i] = raw.charCodeAt(i);
    return new Blob([buffer], { type: 'audio/wav' });
  }

  function startAudioAnalyser(audioEl) {
    try {
      const AudioContextClass = global.AudioContext || global.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const source = audioCtx.createMediaElementSource(audioEl);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      function tick() {
        if (!speaking || !analyser) return;
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 2; i < 28; i++) sum += dataArray[i];
        const avg = sum / 26;
        const normalized = Math.min(1, Math.max(0, (avg - 18) / 110));
        emitAudioLevel(normalized);
        levelRaf = requestAnimationFrame(tick);
      }
      tick();
    } catch (_) {
      let sim = setInterval(() => {
        if (!speaking) {
          clearInterval(sim);
          return;
        }
        emitAudioLevel(0.25 + Math.random() * 0.55);
      }, 120);
    }
  }

  async function speakGemini(text, apiKey, opts = {}) {
    const voiceName = opts.geminiVoice || localStorage.getItem(STORAGE_KEY_GEMINI_VOICE) || 'Aoede';
    const cleanText = String(text || '').replace(/[*#_`~]/g, '').trim();
    if (!cleanText) return false;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(apiKey)}`;
    const payload = {
      contents: [
        {
          parts: [
            {
              text: `Speak warmly, naturally, and encouragingly like a supportive personal wellness coach: ${cleanText}`
            }
          ]
        }
      ],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName }
          }
        }
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);

    const data = await res.json();
    const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part) throw new Error('No audio returned');

    const mime = part.inlineData.mimeType || 'audio/L16;rate=24000';
    let blob;
    if (/audio\/L16|pcm/i.test(mime)) {
      const rateMatch = mime.match(/rate=(\d+)/i);
      const rate = rateMatch ? Number(rateMatch[1]) : 24000;
      blob = pcm16ToWavBlob(part.inlineData.data, rate);
    } else {
      const bin = atob(part.inlineData.data);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      blob = new Blob([arr], { type: mime });
    }

    const objUrl = URL.createObjectURL(blob);
    return new Promise((resolve) => {
      const audio = new Audio(objUrl);
      currentAudio = audio;
      setSpeaking(true);
      startAudioAnalyser(audio);

      audio.onended = () => {
        URL.revokeObjectURL(objUrl);
        currentAudio = null;
        setSpeaking(false);
        resolve(true);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(objUrl);
        currentAudio = null;
        setSpeaking(false);
        resolve(false);
      };
      audio.play().catch(() => {
        setSpeaking(false);
        resolve(false);
      });
    });
  }

  async function speak(text, opts = {}) {
    stop();
    const apiKey = getApiKey(opts.apiKey);
    const allowGemini =
      opts.useGemini !== false &&
      localStorage.getItem(STORAGE_KEY_USE_GEMINI) !== 'false' &&
      Boolean(apiKey) &&
      navigator.onLine;

    if (allowGemini) {
      try {
        const ok = await speakGemini(text, apiKey, opts);
        if (ok) return true;
      } catch (_) {}
    }
    return speakLocal(text, opts);
  }

  function playChime(type = 'start') {
    try {
      const AudioContextClass = global.AudioContext || global.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes =
        type === 'done'
          ? [523.25, 659.25, 783.99, 1046.5]
          : type === 'tick'
          ? [587.33]
          : [440, 554.37];

      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.14);
        gain.gain.setValueAtTime(0.001, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.14 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.45);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.48);
      });
    } catch (_) {}
  }

  function onSpeakingChange(fn) {
    if (typeof fn === 'function') {
      speakingStateListeners.add(fn);
      return () => speakingStateListeners.delete(fn);
    }
    return () => {};
  }

  function onAudioLevel(fn) {
    if (typeof fn === 'function') {
      audioLevelListeners.add(fn);
      return () => audioLevelListeners.delete(fn);
    }
    return () => {};
  }

  function renderPicker(target, opts = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;

    const sampleText =
      opts.sampleText ||
      "Hey there! I'm right here with you. Take a deep breath, and let's check in on how you're feeling today.";

    function buildUI() {
      const voices = loadLocalVoices();
      const savedUri = localStorage.getItem(STORAGE_KEY_VOICE_URI) || (voices[0]?.voiceURI || '');
      const savedLocal = localStorage.getItem(STORAGE_KEY_VOICE) || (voices[0]?.name || '');
      const savedGemini = localStorage.getItem(STORAGE_KEY_GEMINI_VOICE) || 'Aoede';
      const useGemini = localStorage.getItem(STORAGE_KEY_USE_GEMINI) !== 'false';
      const savedRate = localStorage.getItem(STORAGE_KEY_RATE) || '0.96';
      const hasKey = Boolean(getApiKey(opts.apiKey));

      el.innerHTML = `
        <div style="background:rgba(15,23,42,0.88);border:1px solid rgba(148,163,184,0.25);border-radius:14px;padding:14px;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <strong style="font-size:14px;">Coach &amp; App Voice Settings</strong>
            <span style="font-size:11px;padding:2px 8px;border-radius:999px;background:rgba(101,163,13,0.25);color:#bef264;border:1px solid rgba(101,163,13,0.4);">
              ${hasKey ? 'AI Voice + Lip-Sync Ready' : 'Offline Neural Mode'}
            </span>
          </div>

          ${
            hasKey
              ? `<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:10px;cursor:pointer;">
                  <input type="checkbox" id="fv-use-gemini" ${useGemini ? 'checked' : ''} />
                  <span>Use warm conversational AI voice when online</span>
                </label>
                <div style="margin-bottom:10px;">
                  <div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">Online AI Coach Voice</div>
                  <select id="fv-gemini-select" style="width:100%;padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid rgba(148,163,184,0.3);">
                    ${GEMINI_VOICES.map(
                      (v) => `<option value="${v.id}" ${v.id === savedGemini ? 'selected' : ''}>${v.label}</option>`
                    ).join('')}
                  </select>
                </div>`
              : ''
          }

          <div style="margin-bottom:10px;">
            <div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">Offline Device Voice (Works Without Internet)</div>
            <select id="fv-local-select" style="width:100%;padding:8px;border-radius:8px;background:#1e293b;color:#fff;border:1px solid rgba(148,163,184,0.3);">
              ${
                voices.length
                  ? voices
                      .map((v, idx) => {
                        const isSelected = savedUri
                          ? v.voiceURI === savedUri
                          : v.name === savedLocal;
                        return `<option value="${encodeURIComponent(v.voiceURI || v.name)}" data-name="${v.name.replace(/"/g, '&quot;')}" data-uri="${(v.voiceURI || '').replace(/"/g, '&quot;')}" ${
                          isSelected ? 'selected' : ''
                        }>${formatVoiceLabel(v, idx)}</option>`;
                      })
                      .join('')
                  : '<option value="">Default System Voice</option>'
              }
            </select>
          </div>

          <div style="margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;font-size:11px;color:#94a3b8;margin-bottom:4px;">
              <span>Speaking Pace</span>
              <span id="fv-rate-val">${savedRate}x</span>
            </div>
            <input type="range" id="fv-rate" min="0.80" max="1.15" step="0.02" value="${savedRate}" style="width:100%;" />
          </div>

          <div style="display:flex;gap:8px;">
            <button type="button" id="fv-test-btn" style="flex:1;padding:9px 12px;border:none;border-radius:9px;background:#f97316;color:#fff;font-weight:700;font-size:13px;cursor:pointer;">
              &#9654; Audition Voice
            </button>
            <button type="button" id="fv-stop-btn" style="padding:9px 12px;border:1px solid rgba(148,163,184,0.3);border-radius:9px;background:rgba(255,255,255,0.08);color:#e2e8f0;font-weight:600;font-size:13px;cursor:pointer;">
              Stop
            </button>
          </div>
        </div>
      `;

      const geminiChk = el.querySelector('#fv-use-gemini');
      const geminiSel = el.querySelector('#fv-gemini-select');
      const localSel = el.querySelector('#fv-local-select');
      const rateInp = el.querySelector('#fv-rate');
      const rateVal = el.querySelector('#fv-rate-val');
      const testBtn = el.querySelector('#fv-test-btn');
      const stopBtn = el.querySelector('#fv-stop-btn');

      if (geminiChk) {
        geminiChk.onchange = () => localStorage.setItem(STORAGE_KEY_USE_GEMINI, geminiChk.checked ? 'true' : 'false');
      }
      if (geminiSel) {
        geminiSel.onchange = () => localStorage.setItem(STORAGE_KEY_GEMINI_VOICE, geminiSel.value);
      }
      if (localSel) {
        localSel.onchange = () => {
          const opt = localSel.options[localSel.selectedIndex];
          localStorage.setItem(STORAGE_KEY_VOICE, opt ? opt.getAttribute('data-name') || '' : '');
          localStorage.setItem(STORAGE_KEY_VOICE_URI, opt ? opt.getAttribute('data-uri') || '' : '');
          speak(sampleText, opts);
        };
      }
      if (rateInp) {
        rateInp.oninput = () => {
          rateVal.textContent = `${Number(rateInp.value).toFixed(2)}x`;
          localStorage.setItem(STORAGE_KEY_RATE, rateInp.value);
        };
      }
      if (testBtn) testBtn.onclick = () => speak(sampleText, opts);
      if (stopBtn) stopBtn.onclick = () => stop();
    }

    buildUI();
    if ('speechSynthesis' in global && !cachedVoices.length) {
      setTimeout(buildUI, 450);
      setTimeout(buildUI, 1200);
    }
  }

  global.FamilyVoice = {
    speak,
    stop,
    playChime,
    renderPicker,
    onSpeakingChange,
    onAudioLevel,
    getVoices: loadLocalVoices,
    isSpeaking: () => speaking
  };
})(window);
