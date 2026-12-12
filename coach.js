(function () {
  'use strict';

  const KEYS = {
    gemini: 'gemini_api_key',
    groq: 'groq_api_key',
    openrouter: 'openrouter_api_key',
    voiceName: 'family_app_voice_name',
    useGemini: 'family_app_use_gemini_voice',
    appData: 'leanne_wellness_data_v1'
  };

  const MODELS = {
    geminiText: ['gemini-4-hydrogen', 'gemini-3.8-flash'],
    groqText: ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'],
    openrouterText: ['openrouter/free']
  };

  const SYSTEM_PROMPT = `You are Leanne's warm, encouraging, supportive personal wellness coach inside "Leanne's Wellness Helper".
Keep responses gentle, concise (2-4 short sentences unless she asks for detail), practical, and easy to listen to aloud.
Avoid markdown asterisks, bullet symbols, or heavy formatting so your words sound natural when spoken.`;

  let geminiCooldownUntil = 0;
  let lastProviderInfo = { provider: 'Google Gemini', model: MODELS.geminiText[0], fallbackUsed: false };

  function cleanKey(raw) {
    return String(raw || '').trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
  }

  function getKeys() {
    let gemini = cleanKey(localStorage.getItem(KEYS.gemini));
    let groq = cleanKey(localStorage.getItem(KEYS.groq));
    let openrouter = cleanKey(localStorage.getItem(KEYS.openrouter));

    try {
      const raw = localStorage.getItem(KEYS.appData);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!gemini && parsed?.apiKey) gemini = cleanKey(parsed.apiKey);
        if (!groq && parsed?.groqApiKey) groq = cleanKey(parsed.groqApiKey);
        if (!openrouter && parsed?.openrouterApiKey) openrouter = cleanKey(parsed.openrouterApiKey);
      }
    } catch (e) {}

    return { gemini, groq, openrouter };
  }

  function saveKeys({ gemini, groq, openrouter }) {
    if (gemini !== undefined) {
      const k = cleanKey(gemini);
      localStorage.setItem(KEYS.gemini, k);
      if (window.FamilyVoice?.setApiKey) {
        window.FamilyVoice.setApiKey(k);
      } else if (k.length >= 15) {
        localStorage.setItem(KEYS.useGemini, 'true');
      }
    }
    if (groq !== undefined) localStorage.setItem(KEYS.groq, cleanKey(groq));
    if (openrouter !== undefined) localStorage.setItem(KEYS.openrouter, cleanKey(openrouter));

    try {
      const raw = localStorage.getItem(KEYS.appData);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (gemini !== undefined) parsed.apiKey = cleanKey(gemini);
        if (groq !== undefined) parsed.groqApiKey = cleanKey(groq);
        if (openrouter !== undefined) parsed.openrouterApiKey = cleanKey(openrouter);
        localStorage.setItem(KEYS.appData, JSON.stringify(parsed));
      }
    } catch (e) {}
  }

  // One-Tap URL Setup: ?key=AIza...&groqKey=gsk_...&orKey=sk-or-...
  (function ingestUrlKeys() {
    try {
      const params = new URLSearchParams(window.location.search);
      const gKey = params.get('key') || params.get('apikey') || params.get('geminiKey');
      const groqKey = params.get('groqKey') || params.get('groq');
      const orKey = params.get('orKey') || params.get('openrouterKey') || params.get('openrouter');

      let changed = false;
      if (gKey) { saveKeys({ gemini: gKey }); changed = true; }
      if (groqKey) { saveKeys({ groq: groqKey }); changed = true; }
      if (orKey) { saveKeys({ openrouter: orKey }); changed = true; }

      if (changed) {
        ['key', 'apikey', 'geminiKey', 'groqKey', 'groq', 'orKey', 'openrouterKey', 'openrouter'].forEach((p) => {
          params.delete(p);
        });
        const cleanSearch = params.toString();
        const newUrl = window.location.pathname + (cleanSearch ? '?' + cleanSearch : '') + window.location.hash;
        window.history.replaceState({}, '', newUrl);
      }
    } catch (e) {}
  })();

  function isRateLimitError(status, message = '') {
    if (status === 429 || status === 503) return true;
    const lower = String(message).toLowerCase();
    return (
      lower.includes('429') ||
      lower.includes('rate limit') ||
      lower.includes('quota') ||
      lower.includes('resource_exhausted') ||
      lower.includes('too many requests')
    );
  }

  function buildWellnessSnapshot() {
    try {
      const raw = localStorage.getItem(KEYS.appData);
      if (!raw) return '';
      const data = JSON.parse(raw);
      const parts = [];
      if (Array.isArray(data.checkIns) && data.checkIns.length > 0) {
        const latest = data.checkIns[0];
        parts.push(`Latest Check-In: Energy ${latest.energy ?? '?'}/10, Sleep ${latest.sleep ?? '?'}/10, Notes: ${latest.notes || 'none'}`);
      }
      if (typeof data.waterToday === 'number') {
        parts.push(`Water intake today: ${data.waterToday} glasses`);
      }
      return parts.join(' | ');
    } catch (e) {
      return '';
    }
  }

  const nativeFetch = window.fetch.bind(window);

  async function callGeminiChat(apiKey, model, systemText, messages) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const res = await nativeFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 450 }
      })
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json?.error?.message || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    const reply = (json?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').trim();
    if (!reply) throw new Error('Gemini returned an empty response.');
    return reply;
  }

  async function callOpenAICompatible({ endpoint, apiKey, model, systemText, messages, extraHeaders = {} }) {
    const formatted = [
      ...(systemText ? [{ role: 'system', content: systemText }] : []),
      ...messages.map((m) => ({
        role: m.role === 'model' ? 'assistant' : m.role,
        content: m.content
      }))
    ];

    const res = await nativeFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...extraHeaders
      },
      body: JSON.stringify({
        model,
        messages: formatted,
        temperature: 0.7,
        max_tokens: 450
      })
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(json?.error?.message || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }

    const reply = json?.choices?.[0]?.message?.content?.trim();
    if (!reply) throw new Error('Provider returned an empty response.');
    return reply;
  }

  async function runFallbackChain(systemText, messages, onProvider) {
    const { groq, openrouter } = getKeys();
    const errors = [];

    if (groq) {
      for (const model of MODELS.groqText) {
        try {
          const reply = await callOpenAICompatible({
            endpoint: 'https://api.groq.com/openai/v1/chat/completions',
            apiKey: groq,
            model,
            systemText,
            messages
          });
          lastProviderInfo = { provider: 'Groq Free Fallback', model, fallbackUsed: true };
          if (typeof onProvider === 'function') onProvider(lastProviderInfo);
          return { reply, ...lastProviderInfo };
        } catch (err) {
          errors.push(`Groq (${model}): ${err.message}`);
        }
      }
    }

    if (openrouter) {
      try {
        const reply = await callOpenAICompatible({
          endpoint: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: openrouter,
          model: MODELS.openrouterText[0],
          systemText,
          messages,
          extraHeaders: {
            'HTTP-Referer': window.location.origin || 'https://localhost',
            'X-Title': "Leanne's Wellness Helper"
          }
        });
        lastProviderInfo = { provider: 'OpenRouter Free Fallback', model: MODELS.openrouterText[0], fallbackUsed: true };
        if (typeof onProvider === 'function') onProvider(lastProviderInfo);
        return { reply, ...lastProviderInfo };
      } catch (err) {
        errors.push(`OpenRouter: ${err.message}`);
      }
    }

    throw new Error(errors.length ? errors.join(' | ') : 'No Groq or OpenRouter fallback key configured.');
  }

  /**
   * Explicit Q&A API: window.WellnessCoach.ask(questionOrMessages, opts)
   */
  async function ask(input, opts = {}) {
    const messages = Array.isArray(input)
      ? input
      : [{ role: 'user', content: String(input || '').trim() }];

    const snapshot = buildWellnessSnapshot();
    const systemText = snapshot
      ? `${SYSTEM_PROMPT}

Leanne's Recent App Context: ${snapshot}`
      : SYSTEM_PROMPT;

    const { gemini, groq, openrouter } = getKeys();
    const errors = [];
    const geminiInCooldown = Date.now() < geminiCooldownUntil;

    if (gemini && !geminiInCooldown) {
      for (const model of MODELS.geminiText) {
        try {
          const reply = await callGeminiChat(gemini, model, systemText, messages);
          lastProviderInfo = { provider: 'Google Gemini', model, fallbackUsed: false };
          if (typeof opts.onProvider === 'function') opts.onProvider(lastProviderInfo);
          if (opts.speakReply && window.FamilyVoice?.speak) window.FamilyVoice.speak(reply);
          return { reply, ...lastProviderInfo };
        } catch (err) {
          errors.push(`Gemini (${model}): ${err.message}`);
          if (isRateLimitError(err.status, err.message)) {
            geminiCooldownUntil = Date.now() + 60000;
            break;
          }
        }
      }
    }

    if (groq || openrouter) {
      try {
        const fb = await runFallbackChain(systemText, messages, opts.onProvider);
        if (opts.speakReply && window.FamilyVoice?.speak) window.FamilyVoice.speak(fb.reply);
        return fb;
      } catch (err) {
        errors.push(err.message);
      }
    }

    if (gemini && geminiInCooldown) {
      try {
        const reply = await callGeminiChat(gemini, MODELS.geminiText[0], systemText, messages);
        geminiCooldownUntil = 0;
        lastProviderInfo = { provider: 'Google Gemini', model: MODELS.geminiText[0], fallbackUsed: false };
        if (typeof opts.onProvider === 'function') opts.onProvider(lastProviderInfo);
        if (opts.speakReply && window.FamilyVoice?.speak) window.FamilyVoice.speak(reply);
        return { reply, ...lastProviderInfo };
      } catch (err) {
        errors.push(`Gemini retry: ${err.message}`);
      }
    }

    if (!gemini && !groq && !openrouter) {
      throw new Error('No AI key saved yet. Add your Google AI Studio key (or a free Groq / OpenRouter key) in Settings.');
    }

    throw new Error(`All configured AI providers hit rate limits or failed. (${errors.join(' | ')})`);
  }

  /* ==========================================================================
   * Transparent Fetch Failover Wrapper for Existing Inline Gemini Chat Calls
   * If index.html sends a text generateContent request to Gemini and receives
   * a 429/503 rate limit, this automatically fulfills it via Groq/OpenRouter
   * and returns a standard Gemini-shaped JSON Response!
   * ========================================================================== */
  window.fetch = async function (resource, init) {
    const urlStr = typeof resource === 'string' ? resource : (resource?.url || '');
    const isGeminiGenerate =
      urlStr.includes('generativelanguage.googleapis.com') &&
      urlStr.includes(':generateContent') &&
      (init?.method || 'GET').toUpperCase() === 'POST';

    if (!isGeminiGenerate) {
      return nativeFetch(resource, init);
    }

    let parsedBody = null;
    try {
      if (typeof init?.body === 'string') parsedBody = JSON.parse(init.body);
    } catch (e) {}

    const isTtsRequest = Array.isArray(parsedBody?.generationConfig?.responseModalities) &&
      parsedBody.generationConfig.responseModalities.includes('AUDIO');

    // Never intercept TTS audio requests (handled by voice.js with IndexedDB cache)
    if (isTtsRequest || !parsedBody) {
      return nativeFetch(resource, init);
    }

    const res = await nativeFetch(resource, init);
    if (res.ok || (res.status !== 429 && res.status !== 503)) {
      return res;
    }

    const { groq, openrouter } = getKeys();
    if (!groq && !openrouter) {
      return res;
    }

    try {
      const sysParts = parsedBody?.systemInstruction?.parts || [];
      const systemText = sysParts.map((p) => p.text || '').join('
').trim() || SYSTEM_PROMPT;
      const messages = (parsedBody?.contents || []).map((c) => ({
        role: c.role === 'model' ? 'assistant' : 'user',
        content: (c.parts || []).map((p) => p.text || '').join('
').trim()
      })).filter((m) => m.content);

      const fallback = await runFallbackChain(systemText, messages);
      const syntheticGeminiPayload = {
        candidates: [
          {
            content: {
              role: 'model',
              parts: [{ text: fallback.reply }]
            },
            finishReason: 'STOP'
          }
        ],
        _fallbackProvider: fallback.provider,
        _fallbackModel: fallback.model
      };

      return new Response(JSON.stringify(syntheticGeminiPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (e) {
      return res;
    }
  };

  /* ==========================================================================
   * Settings UI Card (Auto-mounts below Optional AI Coach Key in Settings)
   * ========================================================================== */
  function renderFallbackSettings(container) {
    if (!container) return;
    const keys = getKeys();
    const activeVoice = localStorage.getItem(KEYS.voiceName) || 'Aoede';

    container.innerHTML = `
      <div style="background:#26303D; color:#FFFFFF; border-radius:14px; padding:14px; margin-top:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
          <strong style="font-size:0.95rem;">Free Chat Fallback (Groq / OpenRouter)</strong>
          <span id="wc-badge" style="background:${keys.groq || keys.openrouter ? '#78BE20' : '#4E5A47'}; color:#FFFFFF; font-size:0.72rem; font-weight:700; padding:3px 9px; border-radius:999px;">
            ${keys.groq || keys.openrouter ? 'Fallback Armed' : 'Optional Backup'}
          </span>
        </div>
        <p style="font-size:0.8rem; color:#CBD5E1; margin:0 0 10px 0; line-height:1.4;">
          Google AI Studio powers your neural voice (<strong>${activeVoice}</strong>, cached locally) and primary chat. Add a free Groq or OpenRouter key below so coaching Q&amp;A never pauses if Gemini hits a rate limit.
        </p>

        <label style="display:block; font-size:0.78rem; color:#E2E8F0; margin-bottom:4px;">Optional Free Groq API Key (gsk_...)</label>
        <input type="password" id="wc-groq-input" value="${keys.groq}" placeholder="gsk_..." style="width:100%; box-sizing:border-box; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.85rem; margin-bottom:10px;" />

        <label style="display:block; font-size:0.78rem; color:#E2E8F0; margin-bottom:4px;">Optional Free OpenRouter API Key (sk-or-...)</label>
        <input type="password" id="wc-or-input" value="${keys.openrouter}" placeholder="sk-or-v1-..." style="width:100%; box-sizing:border-box; padding:9px 10px; border-radius:10px; border:1px solid #475569; background:#1E293B; color:#FFFFFF; font-size:0.85rem; margin-bottom:10px;" />

        <div style="display:flex; gap:8px; align-items:center;">
          <button type="button" id="wc-save-fallbacks-btn" style="flex:1; background:#F37021; color:#FFFFFF; border:none; border-radius:10px; padding:10px; font-weight:800; font-size:0.86rem; cursor:pointer;">Save Fallback Keys</button>
          <button type="button" id="wc-test-chat-btn" style="background:#475569; color:#FFFFFF; border:none; border-radius:10px; padding:10px 12px; font-weight:700; font-size:0.84rem; cursor:pointer;">Test Chat</button>
        </div>
        <div id="wc-fallback-status" style="display:none; margin-top:8px; font-size:0.78rem; padding:8px 10px; border-radius:8px; background:rgba(120,190,32,0.2); border:1px solid #78BE20; line-height:1.35;"></div>
      </div>
    `;

    const statusEl = container.querySelector('#wc-fallback-status');
    const badgeEl = container.querySelector('#wc-badge');

    container.querySelector('#wc-save-fallbacks-btn')?.addEventListener('click', () => {
      const groqVal = container.querySelector('#wc-groq-input')?.value || '';
      const orVal = container.querySelector('#wc-or-input')?.value || '';
      saveKeys({ groq: groqVal, openrouter: orVal });
      const armed = Boolean(groqVal.trim() || orVal.trim());
      if (badgeEl) {
        badgeEl.textContent = armed ? 'Fallback Armed' : 'Optional Backup';
        badgeEl.style.background = armed ? '#78BE20' : '#4E5A47';
      }
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.style.background = 'rgba(120,190,32,0.2)';
        statusEl.style.borderColor = '#78BE20';
        statusEl.textContent = armed
          ? 'Saved! Coaching Q&A will automatically fail over if Gemini hits a rate limit.'
          : 'Cleared fallback keys. Using Google Gemini only.';
      }
    });

    container.querySelector('#wc-test-chat-btn')?.addEventListener('click', async () => {
      if (statusEl) {
        statusEl.style.display = 'block';
        statusEl.style.background = 'rgba(243,112,33,0.2)';
        statusEl.style.borderColor = '#F37021';
        statusEl.textContent = 'Testing AI coach connection...';
      }
      try {
        const res = await ask('Give me a one-sentence encouraging wellness tip for today.', { speakReply: true });
        if (statusEl) {
          statusEl.style.background = 'rgba(120,190,32,0.2)';
          statusEl.style.borderColor = '#78BE20';
          statusEl.textContent = `Connected via ${res.provider} (${res.model}): "${res.reply}"`;
        }
      } catch (err) {
        if (statusEl) {
          statusEl.style.background = 'rgba(220,38,38,0.22)';
          statusEl.style.borderColor = '#F87171';
          statusEl.textContent = err.message;
        }
      }
    });
  }

  function autoMountSettingsCard() {
    if (document.getElementById('wc-fallback-mount')) return;
    // Look for a dedicated container or mount right after the "Save API Key" button in Settings
    const buttons = Array.from(document.querySelectorAll('button'));
    const saveKeyBtn = buttons.find((b) => /save api key/i.test(b.textContent || ''));
    if (saveKeyBtn && saveKeyBtn.parentElement) {
      const mount = document.createElement('div');
      mount.id = 'wc-fallback-mount';
      saveKeyBtn.parentElement.insertAdjacentElement('afterend', mount);
      renderFallbackSettings(mount);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMountSettingsCard);
  } else {
    autoMountSettingsCard();
  }

  window.WellnessCoach = {
    ask,
    speak: (text, opts) => window.FamilyVoice?.speak?.(text, opts),
    getKeys,
    saveKeys,
    getLastProvider: () => lastProviderInfo,
    renderFallbackSettings
  };
})();
