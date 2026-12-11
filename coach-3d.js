// coach-3d.js — Interactive 3D Studio Coach Stage & Real-Time Lip-Sync Engine
(function (global) {
  'use strict';

  const THREE_CDN = 'https://esm.sh/three@0.160.0';
  const GLTF_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
  const FBX_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/loaders/FBXLoader.js';

  let THREE = null;
  let GLTFLoader = null;
  let FBXLoader = null;

  let containerEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let mixer = null;
  let modelRoot = null;
  let headBone = null;
  let hasSkinnedBones = false;
  let morphMeshes = [];
  let actions = {};
  let activeAction = null;
  let pendingState = 'idle';
  let clock = null;
  let rafId = null;
  let resizeObs = null;
  let mountPromise = null; // guards against double-mount (two GLB loads stacked in one scene)

  let isReady = false;
  let loadFailed = false;
  let isTvMode = false;
  let cameraPreset = 'full';
  let currentMouth = 0;
  let targetMouth = 0;
  let blinkTimer = 0;
  let isBlinking = false;
  let phase = 0;
  let baseModelPos = { x: 0, y: 0, z: 0 };

  const CAM_PRESETS = {
    meet: { pos: { x: 0, y: 1.48, z: 1.55 }, look: { x: 0, y: 1.42, z: 0 } },
    full: { pos: { x: 0, y: 0.98, z: 3.45 }, look: { x: 0, y: 0.92, z: 0 } }
  };

  // Different exercises share the same Mixamo clip, so vary speed to make them feel distinct.
  const STATE_SPEED = {
    shoulder: 0.85, twist: 0.95, sidebend: 1.0, wallpush: 0.85,
    catcow: 0.7, hiprelease: 0.75, ragdoll: 0.6, march: 1.0, calfraise: 0.85
  };

  const CLIP_MAP = {
    idle: 'idle', listening: 'nodding', talking: 'talking', breathe: 'idle', neck: 'idle',
    shoulder: 'stretch', twist: 'stretch', circles: 'idle', wallpush: 'stretch',
    march: 'squat', sidebend: 'stretch', calfraise: 'squat', catcow: 'stretch',
    hiprelease: 'stretch', ragdoll: 'stretch', celebrate: 'celebrate'
  };

  function showStageStatus(msg) {
    const fb = document.querySelector('#coach-stage-fallback div');
    if (fb) fb.textContent = msg;
    const status2d = document.getElementById('coach-2d-status');
    if (status2d) status2d.textContent = msg;
  }

  async function ensureThree() {
    if (THREE && GLTFLoader) return true;
    showStageStatus('Loading 3D Engine...');
    try {
      const [threeMod, gltfMod, fbxMod] = await Promise.all([
        import(THREE_CDN),
        import(GLTF_CDN),
        import(FBX_CDN)
      ]);
      THREE = threeMod;
      GLTFLoader = gltfMod.GLTFLoader;
      FBXLoader = fbxMod.FBXLoader;
      return true;
    } catch (err) {
      console.error('[Coach3D] Failed to import Three.js:', err);
      showStageStatus('2D Studio Ready (Offline — 3D engine unavailable)');
      return false;
    }
  }

  function applyPixelRatio() {
    if (!renderer) return;
    const dpr = global.devicePixelRatio || 1;
    renderer.setPixelRatio(isTvMode ? Math.min(dpr, 2) : Math.min(dpr, 1.75));
  }

  function resize() {
    if (!renderer || !camera || !containerEl) return;
    const w = containerEl.clientWidth || 320;
    const h = containerEl.clientHeight || 280;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function playAnimation(name, fadeSec = 0.4) {
    if (!mixer || !actions[name]) return false;
    const next = actions[name];
    if (activeAction === next) return true;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fadeSec).play();
    if (activeAction) activeAction.fadeOut(fadeSec);
    activeAction = next;
    return true;
  }

  // Keep only quaternion tracks (no translation, so the 0.01-scaled Mixamo rig can't fly off-screen)
  // and map FBX bone names onto the GLB's (GLTFLoader strips ':' from node names).
  function cleanMixamoClip(clip, root) {
    if (!clip || !root) return null;
    const boneMap = new Map();
    root.traverse((obj) => {
      if (obj.name) boneMap.set(obj.name, obj);
    });

    const tracks = [];
    for (const track of clip.tracks) {
      const dotIdx = track.name.indexOf('.');
      if (dotIdx === -1) continue;
      const nodeName = track.name.slice(0, dotIdx);
      const prop = track.name.slice(dotIdx);
      if (prop !== '.quaternion') continue;

      const stripped = nodeName.replace(/^mixamorig:?/i, '');
      let targetBone = null;
      for (const candidate of [nodeName, 'mixamorig:' + stripped, 'mixamorig' + stripped, stripped]) {
        if (boneMap.has(candidate)) {
          targetBone = boneMap.get(candidate);
          break;
        }
      }
      if (!targetBone) continue;

      const cloned = track.clone();
      cloned.name = targetBone.name + '.quaternion';
      tracks.push(cloned);
    }

    if (!tracks.length) return null;
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  }

  function tryLoadExtraFbxAnims() {
    if (!FBXLoader || !mixer || !modelRoot || !hasSkinnedBones) return;
    const extraClips = {
      talking: './anims/Talking.fbx',
      nodding: './anims/Head Nod Yes.fbx',
      stretch: './anims/Arm Stretching.fbx',
      squat: './anims/Squat.fbx',
      celebrate: './anims/Clapping.fbx'
    };
    const loader = new FBXLoader();
    // Load sequentially (nicer on slow mobile connections than 5 parallel downloads)
    const entries = Object.entries(extraClips);
    let i = 0;
    const next = () => {
      if (i >= entries.length) return;
      const [key, url] = entries[i++];
      if (actions[key]) return next();
      loader.load(
        url,
        (fbx) => {
          if (fbx.animations && fbx.animations.length) {
            const cleanClip = cleanMixamoClip(fbx.animations[0], modelRoot);
            if (cleanClip) {
              actions[key] = mixer.clipAction(cleanClip);
              setAnimationState(pendingState);
            }
          }
          next();
        },
        undefined,
        () => next()
      );
    };
    next();
  }

  function updateProceduralMotion(dt) {
    if (!modelRoot) return;
    const usingSkeletalClip = Boolean(activeAction && activeAction.isRunning());
    phase += dt * 2.4;

    currentMouth += (targetMouth - currentMouth) * Math.min(1, dt * 18);
    blinkTimer += dt;
    let blinkVal = 0;
    if (!isBlinking && blinkTimer > 3.2 + Math.random() * 1.8) {
      isBlinking = true;
      blinkTimer = 0;
    }
    if (isBlinking) {
      if (blinkTimer < 0.08) blinkVal = blinkTimer / 0.08;
      else if (blinkTimer < 0.16) blinkVal = 1 - (blinkTimer - 0.08) / 0.08;
      else {
        isBlinking = false;
        blinkTimer = 0;
        blinkVal = 0;
      }
    }

    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const infl = mesh.morphTargetInfluences;
      if (!dict || !infl) continue;
      for (const k of ['jawOpen', 'viseme_aa', 'MouthOpen', 'mouthOpen', 'A']) {
        if (dict[k] !== undefined) infl[dict[k]] = currentMouth;
      }
      for (const k of ['blink', 'eyesClosed', 'Blink', 'eyeBlinkLeft', 'eyeBlinkRight']) {
        if (dict[k] !== undefined) infl[dict[k]] = blinkVal;
      }
    }

    // This GLB has no face morph targets, so give speech a visible cue: a small head dip/lift
    // that follows the audio level (applied after the mixer has written the bone pose this frame).
    if (!morphMeshes.length && headBone && currentMouth > 0.02) {
      headBone.rotation.x += currentMouth * 0.07;
    }

    if (usingSkeletalClip) {
      modelRoot.position.set(baseModelPos.x, baseModelPos.y, baseModelPos.z);
      modelRoot.rotation.set(0, 0, 0);
      modelRoot.scale.setScalar(modelRoot.userData.baseScale || 1);
      return;
    }

    const baseScale = modelRoot.userData.baseScale || 1;
    const targetPosY = baseModelPos.y + Math.sin(phase) * 0.012;
    const targetRotY = Math.sin(phase * 0.5) * 0.06;
    const scaleYMult = 1 + Math.sin(phase) * 0.008;

    const lerp = Math.min(1, dt * 8);
    modelRoot.position.x += (baseModelPos.x - modelRoot.position.x) * lerp;
    modelRoot.position.y += (targetPosY - modelRoot.position.y) * lerp;
    modelRoot.rotation.x += (0 - modelRoot.rotation.x) * lerp;
    modelRoot.rotation.y += (targetRotY - modelRoot.rotation.y) * lerp;
    modelRoot.rotation.z += (0 - modelRoot.rotation.z) * lerp;
    modelRoot.scale.set(
      baseScale,
      modelRoot.scale.y + (baseScale * scaleYMult - modelRoot.scale.y) * lerp,
      baseScale
    );
  }

  // Pull the camera back on narrow/portrait stages so the full body always fits.
  function fitZ(baseZ) {
    if (!camera) return baseZ;
    const a = camera.aspect || 1.3;
    return a < 0.9 ? baseZ * (0.9 / a) * 0.9 + baseZ * 0.1 : baseZ;
  }

  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!renderer || !scene || !camera) return;

    const dt = Math.min(clock ? clock.getDelta() : 0.016, 0.1);
    if (mixer) mixer.update(dt);
    updateProceduralMotion(dt);

    const target = CAM_PRESETS[cameraPreset] || CAM_PRESETS.full;
    const tz = cameraPreset === 'full' ? fitZ(target.pos.z) : target.pos.z;
    camera.position.x += (target.pos.x - camera.position.x) * 0.08;
    camera.position.y += (target.pos.y - camera.position.y) * 0.08;
    camera.position.z += (tz - camera.position.z) * 0.08;
    camera.lookAt(target.look.x, target.look.y, target.look.z);

    renderer.render(scene, camera);
  }

  function startLoop() {
    if (rafId || !renderer) return;
    if (clock) clock.getDelta(); // discard the paused gap
    animate();
  }

  function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  // Stop rendering when the drawer is closed or the tab is hidden (saves phone battery).
  function pause() { stopLoop(); }
  function resume() { if (isReady) startLoop(); }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (isReady && containerEl && containerEl.offsetParent !== null) startLoop();
  });

  function makeShadowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(40,50,35,0.55)');
    grad.addColorStop(0.55, 'rgba(40,50,35,0.22)');
    grad.addColorStop(1, 'rgba(40,50,35,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function setupScene(w, h, opts) {
    scene = new THREE.Scene();
    clock = new THREE.Clock();

    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 25);
    const p = CAM_PRESETS[cameraPreset].pos;
    camera.position.set(p.x, p.y, p.z);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    applyPixelRatio();
    renderer.setSize(w, h, false);

    scene.add(new THREE.HemisphereLight(0xfffaf0, 0x3b4a36, 1.45));

    const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.6);
    keyLight.position.set(1.6, 2.6, 2.2);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8be028, 0.9);
    rimLight.position.set(-1.8, 2.0, -1.6);
    scene.add(rimLight);

    // Soft contact shadow + faint brand-green floor glow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.003;
    scene.add(shadow);

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 48),
      new THREE.MeshBasicMaterial({ color: 0x78be20, transparent: true, opacity: 0.16, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.001;
    scene.add(disc);

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      stopLoop();
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      if (isReady) startLoop();
    });
  }

  function onModelLoaded(gltf) {
    modelRoot = gltf.scene;
    morphMeshes = [];
    headBone = null;
    hasSkinnedBones = false;

    const box = new THREE.Box3().setFromObject(modelRoot);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0 ? 1.75 / size.y : 1;
    modelRoot.scale.setScalar(scale);
    modelRoot.userData.baseScale = scale;

    const scaledBox = new THREE.Box3().setFromObject(modelRoot);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    modelRoot.position.x -= center.x;
    modelRoot.position.z -= center.z;
    modelRoot.position.y -= scaledBox.min.y;
    baseModelPos = { x: modelRoot.position.x, y: modelRoot.position.y, z: modelRoot.position.z };

    const maxAniso = renderer ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 1;
    modelRoot.traverse((child) => {
      if (child.isBone) {
        hasSkinnedBones = true;
        if (/(^|:)Head$/.test(child.name) || child.name === 'mixamorigHead') headBone = child;
      }
      if (child.isSkinnedMesh) {
        hasSkinnedBones = true;
        child.frustumCulled = false; // animated pose can leave the static bounding box
      }
      if (child.isMesh) {
        if (child.material) {
          child.material.side = THREE.DoubleSide;
          if (child.material.map) child.material.map.anisotropy = maxAniso;
        }
        if (child.morphTargetDictionary && child.morphTargetInfluences) {
          morphMeshes.push(child);
        }
      }
    });

    scene.add(modelRoot);

    mixer = new THREE.AnimationMixer(modelRoot);
    if (gltf.animations && gltf.animations.length) {
      gltf.animations.forEach((clip, idx) => {
        const key = idx === 0 ? 'idle' : clip.name.toLowerCase();
        const cleanEmbedded = cleanMixamoClip(clip, modelRoot) || clip;
        actions[key] = mixer.clipAction(cleanEmbedded);
      });
      playAnimation('idle', 0.1);
    }
    tryLoadExtraFbxAnims();
    // Apply whatever state coach.js asked for while the model was still loading
    setAnimationState(pendingState);
  }

  function loadModel() {
    return new Promise((resolve) => {
      let settled = false;
      let timer = null;

      const finish = (ok, msg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!ok && msg) showStageStatus(msg);
        resolve(ok);
      };
      const fail = (msg) => {
        loadFailed = true;
        finish(false, msg);
      };
      // Inactivity timeout: re-armed on every progress event, so a slow-but-moving mobile
      // download is never killed (the old fixed 15s timer was started before download began).
      const arm = (ms, msg) => {
        clearTimeout(timer);
        timer = setTimeout(() => fail(msg), ms);
      };

      showStageStatus('Loading 3D Model...');
      arm(25000, '2D Studio Ready (3D download stalled)');

      const loader = new GLTFLoader();
      loader.load(
        './coach-3d.glb',
        async (gltf) => {
          if (settled) return;
          try {
            clearTimeout(timer);
            showStageStatus('Preparing coach...');
            onModelLoaded(gltf);
            // Pre-compile shaders so the first visible frame doesn't hitch on phones.
            if (renderer && typeof renderer.compileAsync === 'function') {
              await Promise.race([
                renderer.compileAsync(scene, camera).catch(() => {}),
                new Promise((r) => setTimeout(r, 4000))
              ]);
            }
            isReady = true;
            loadFailed = false;
            finish(true);
          } catch (err) {
            console.error('[Coach3D] Model setup failed:', err);
            fail('2D Studio Ready (3D setup error)');
          }
        },
        (xhr) => {
          if (settled) return;
          if (xhr && xhr.total > 0 && xhr.loaded >= xhr.total) {
            // Download done; GLTFLoader still has to parse + decode the texture.
            // This is the old "99%" stall: show a real status and allow longer for slow phones.
            showStageStatus('Preparing coach...');
            arm(45000, '2D Studio Ready (3D setup timed out)');
          } else if (xhr && xhr.total > 0) {
            const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
            showStageStatus(`Loading 3D Model (${pct}%)...`);
            arm(25000, '2D Studio Ready (3D download stalled)');
          } else if (xhr) {
            // Compressed responses report total = 0; show MB instead of a frozen 0%.
            showStageStatus(`Loading 3D Model (${(xhr.loaded / 1048576).toFixed(1)} MB)...`);
            arm(25000, '2D Studio Ready (3D download stalled)');
          }
        },
        (err) => {
          console.error('[Coach3D] Failed to load coach-3d.glb:', err);
          fail('2D Studio Ready (GLB load error)');
        }
      );
    });
  }

  async function doMount(container, opts) {
    containerEl = typeof container === 'string' ? document.querySelector(container) : container;
    if (!containerEl) return false;

    isTvMode = Boolean(opts.tvMode);
    cameraPreset = opts.preset || 'full';

    const ok = await ensureThree();
    if (!ok) {
      loadFailed = true;
      if (typeof opts.onFallback === 'function') opts.onFallback();
      return false;
    }

    if (!renderer) {
      const w = containerEl.clientWidth || 320;
      const h = containerEl.clientHeight || 280;
      try {
        setupScene(w, h, opts);
      } catch (webglErr) {
        renderer = null;
        showStageStatus('2D Studio Ready (WebGL disabled)');
        if (typeof opts.onFallback === 'function') opts.onFallback();
        return false;
      }
    }

    containerEl.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    containerEl.appendChild(renderer.domElement);
    resize();

    if (resizeObs) resizeObs.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(() => resize());
      resizeObs.observe(containerEl);
    }

    if (isReady && modelRoot) {
      startLoop();
      return true;
    }

    const loaded = await loadModel();
    if (!loaded) {
      if (typeof opts.onFallback === 'function') opts.onFallback();
      return false;
    }
    startLoop();
    return true;
  }

  function mount(container, opts = {}) {
    // Concurrent callers (e.g. tapping a routine while the model is still loading) share one load.
    if (mountPromise) return mountPromise;
    mountPromise = doMount(container, opts).finally(() => {
      mountPromise = null;
    });
    return mountPromise;
  }

  function setCameraPreset(preset) {
    if (CAM_PRESETS[preset]) cameraPreset = preset;
  }

  function setTvMode(flag) {
    isTvMode = Boolean(flag);
    applyPixelRatio();
    resize();
  }

  function setAnimationState(stateName) {
    pendingState = stateName || 'idle';
    const targetClip = CLIP_MAP[pendingState] || 'idle';
    const fade = pendingState === 'idle' || pendingState === 'talking' || pendingState === 'listening' ? 0.5 : 0.4;

    if (playAnimation(targetClip, fade)) {
      if (activeAction) activeAction.setEffectiveTimeScale(STATE_SPEED[pendingState] || 1);
    } else if (targetClip === 'idle' || !actions[targetClip]) {
      // Requested clip isn't loaded (yet). Prefer idle; if there is no idle clip either,
      // fade out whatever is playing so the procedural breathing motion takes over.
      if (!playAnimation('idle', fade) && activeAction && targetClip === 'idle') {
        activeAction.fadeOut(fade);
        activeAction = null;
      }
    }
  }

  function setMouthOpen(val) {
    targetMouth = Math.max(0, Math.min(1, Number(val) || 0));
  }

  if (global.FamilyVoice && typeof global.FamilyVoice.onAudioLevel === 'function') {
    global.FamilyVoice.onAudioLevel((lvl) => setMouthOpen(lvl));
  }

  global.addEventListener('resize', resize);

  global.Coach3D = {
    mount,
    resize,
    pause,
    resume,
    setCameraPreset,
    setTvMode,
    setAnimationState,
    setMouthOpen,
    isLoaded: () => isReady && !loadFailed
  };
})(window);
