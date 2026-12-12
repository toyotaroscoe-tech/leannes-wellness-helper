// coach-3d.js — Interactive 3D Studio Coach Stage & Real-Time Lip-Sync Engine
(function (global) {
  'use strict';

  const THREE_CDN = 'https://esm.sh/three@0.160.0';
  const GLTF_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
  const FBX_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/loaders/FBXLoader.js';

  const LOAD_IDLE_TIMEOUT_MS = 18000;
  const PARSE_TIMEOUT_MS = 45000;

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
  let headBaseQuat = null;
  let morphMeshes = [];
  let actions = {};
  let activeAction = null;
  let pendingState = 'idle';
  let clock = null;
  let rafId = null;

  let isReady = false;
  let loadFailed = false;
  let loadPromise = null;
  let isTvMode = false;
  let isStageVisible = true;
  let cameraPreset = 'full';
  let currentMouth = 0;
  let targetMouth = 0;
  let blinkTimer = 0;
  let isBlinking = false;
  let phase = 0;
  let baseModelPos = { x: 0, y: 0, z: 0 };

  const CAM_PRESETS = {
    meet: { pos: { x: 0, y: 1.48, z: 1.55 }, look: { x: 0, y: 1.42, z: 0 } },
    full: { pos: { x: 0, y: 0.92, z: 4.10 }, look: { x: 0, y: 0.88, z: 0 } }
  };

  const ANIM_SPEEDS = {
    catcow: 0.65,
    ragdoll: 0.72,
    hiprelease: 0.80,
    sidebend: 0.88,
    wallpush: 0.92,
    shoulder: 0.95,
    twist: 0.90,
    march: 0.85,
    calfraise: 0.90
  };

  function showStageStatus(msg) {
    const fb = document.querySelector('#coach-stage-fallback div');
    if (fb) fb.textContent = msg;
    const status2d = document.getElementById('coach-2d-status');
    if (status2d) status2d.textContent = msg;
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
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
    renderer.setPixelRatio(isTvMode ? Math.min(dpr, 2) : Math.min(dpr, 1.4));
  }

  function resize() {
    if (!renderer || !camera || !containerEl) return;
    const w = containerEl.clientWidth || 320;
    const h = containerEl.clientHeight || 280;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function startRenderLoop() {
    if (rafId || !renderer || !scene || !camera) return;
    if (clock) clock.getDelta();
    rafId = requestAnimationFrame(animate);
  }

  function stopRenderLoop() {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = null;
  }

  function setStageVisible(visible) {
    isStageVisible = Boolean(visible);
    if (isStageVisible && isReady && !document.hidden) {
      resize();
      startRenderLoop();
    } else {
      stopRenderLoop();
    }
  }

  function playAnimation(name, fadeSec = 0.4, speed = 1) {
    if (!mixer || !actions[name]) return false;
    const next = actions[name];
    next.setEffectiveTimeScale(speed);
    if (activeAction === next) return true;
    next.reset().setEffectiveWeight(1).fadeIn(fadeSec).play();
    if (activeAction) activeAction.fadeOut(fadeSec);
    activeAction = next;
    return true;
  }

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

  async function tryLoadExtraFbxAnims() {
    if (!FBXLoader || !mixer || !modelRoot) return;
    const extraClips = [
      ['talking', './anims/Talking.fbx'],
      ['nodding', './anims/Head Nod Yes.fbx'],
      ['stretch', './anims/Arm Stretching.fbx'],
      ['squat', './anims/Squat.fbx'],
      ['celebrate', './anims/Clapping.fbx']
    ];
    const loader = new FBXLoader();

    for (const [key, url] of extraClips) {
      if (actions[key]) continue;
      const fbx = await new Promise((resolve) => {
        loader.load(url, resolve, undefined, () => resolve(null));
      });
      if (!fbx || !fbx.animations || !fbx.animations.length) continue;
      const cleanClip = cleanMixamoClip(fbx.animations[0], modelRoot);
      if (!cleanClip) continue;
      actions[key] = mixer.clipAction(cleanClip);
      if (!actions.idle && key === 'talking') {
        actions.idle = actions[key];
      }
      setAnimationState(pendingState);
    }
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

    if (headBone && headBaseQuat && currentMouth > 0.01) {
      const nod = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        currentMouth * 0.085
      );
      headBone.quaternion.multiply(nod);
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

  function animate() {
    rafId = null;
    if (!renderer || !scene || !camera || !isStageVisible || document.hidden) return;
    rafId = requestAnimationFrame(animate);

    const dt = clock ? Math.min(clock.getDelta(), 0.1) : 0.016;
    if (mixer) mixer.update(dt);
    updateProceduralMotion(dt);

    const target = CAM_PRESETS[cameraPreset] || CAM_PRESETS.full;
    const aspect = camera.aspect || 1;
    // Pull back on tall/narrow phone viewports so head and colorful sneakers both stay in frame
    const narrowScale = cameraPreset === 'full' && aspect < 0.85
      ? Math.min(1.65, 0.85 / Math.max(0.42, aspect))
      : 1;
    const goalZ = target.pos.z * narrowScale;

    camera.position.x += (target.pos.x - camera.position.x) * 0.08;
    camera.position.y += (target.pos.y - camera.position.y) * 0.08;
    camera.position.z += (goalZ - camera.position.z) * 0.08;
    camera.lookAt(target.look.x, target.look.y, target.look.z);

    renderer.render(scene, camera);
  }

  function loadGlbModel(opts) {
    if (loadPromise) return loadPromise;

    loadPromise = new Promise((resolve) => {
      let settled = false;
      let timeoutId = null;

      const finish = (ok, reason) => {
        if (settled) return;
        settled = true;
        if (timeoutId) clearTimeout(timeoutId);
        loadPromise = null;
        if (!ok) {
          loadFailed = true;
          showStageStatus(reason);
          if (typeof opts.onFallback === 'function') opts.onFallback();
        }
        resolve(ok);
      };

      const armTimeout = (ms, label) => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          console.warn('[Coach3D] Timed out during:', label);
          finish(false, '2D Studio Ready (' + label + ' timed out)');
        }, ms);
      };

      armTimeout(LOAD_IDLE_TIMEOUT_MS, '3D model download');
      showStageStatus('Loading 3D Model...');

      const loader = new GLTFLoader();
      loader.load(
        './coach-3d.glb',
        async (gltf) => {
          if (settled) return;
          armTimeout(PARSE_TIMEOUT_MS, '3D shader setup');
          showStageStatus('Preparing coach...');

          try {
            modelRoot = gltf.scene;
            morphMeshes = [];
            headBone = null;
            headBaseQuat = null;

            modelRoot.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(modelRoot);
            const size = new THREE.Vector3();
            box.getSize(size);
            const scale = size.y > 0 ? 1.75 / size.y : 1;
            modelRoot.scale.setScalar(scale);
            modelRoot.userData.baseScale = scale;
            modelRoot.updateMatrixWorld(true);

            const scaledBox = new THREE.Box3().setFromObject(modelRoot);
            const center = new THREE.Vector3();
            scaledBox.getCenter(center);
            modelRoot.position.x -= center.x;
            modelRoot.position.z -= center.z;
            modelRoot.position.y -= scaledBox.min.y;
            baseModelPos = { x: modelRoot.position.x, y: modelRoot.position.y, z: modelRoot.position.z };

            modelRoot.traverse((child) => {
              if (child.isBone && !headBone && /head$/i.test(child.name)) {
                headBone = child;
                headBaseQuat = child.quaternion.clone();
              }
              if (child.isMesh) {
                child.frustumCulled = false;
                if (child.material) {
                  child.material.side = THREE.DoubleSide;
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
            }

            setAnimationState(pendingState);

            // Re-ground feet onto y = 0 after initial pose evaluation so sneakers never sink below the floor disc
            mixer.update(0.001);
            modelRoot.updateMatrixWorld(true);
            const posedBox = new THREE.Box3().setFromObject(modelRoot);
            if (isFinite(posedBox.min.y)) {
              modelRoot.position.y -= posedBox.min.y;
              baseModelPos.y = modelRoot.position.y;
            }

            if (typeof renderer.compileAsync === 'function') {
              await renderer.compileAsync(scene, camera);
            }

            tryLoadExtraFbxAnims();

            isReady = true;
            loadFailed = false;
            startRenderLoop();
            finish(true);
          } catch (setupErr) {
            console.error('[Coach3D] Setup failed:', setupErr);
            finish(false, '2D Studio Ready (3D setup error)');
          }
        },
        (xhr) => {
          if (settled) return;
          armTimeout(LOAD_IDLE_TIMEOUT_MS, '3D model download');
          if (xhr && xhr.total > 0) {
            const pct = Math.round((xhr.loaded / xhr.total) * 100);
            showStageStatus(pct >= 100 ? 'Preparing coach...' : `Loading 3D Model (${pct}%)...`);
          } else if (xhr && xhr.loaded > 0) {
            showStageStatus(`Loading 3D Model (${formatBytes(xhr.loaded)})...`);
          }
        },
        (err) => {
          console.error('[Coach3D] Failed to load coach-3d.glb:', err);
          finish(false, '2D Studio Ready (GLB load error)');
        }
      );
    });

    return loadPromise;
  }

  async function mount(container, opts = {}) {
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
      scene = new THREE.Scene();
      clock = new THREE.Clock();

      const w = containerEl.clientWidth || 320;
      const h = containerEl.clientHeight || 280;
      camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 25);
      camera.position.set(CAM_PRESETS[cameraPreset].pos.x, CAM_PRESETS[cameraPreset].pos.y, CAM_PRESETS[cameraPreset].pos.z);

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch (webglErr) {
        showStageStatus('2D Studio Ready (WebGL disabled)');
        if (typeof opts.onFallback === 'function') opts.onFallback();
        return false;
      }
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      applyPixelRatio();
      renderer.setSize(w, h, false);

      const hemi = new THREE.HemisphereLight(0xfffaf0, 0x3b4a36, 1.45);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.6);
      keyLight.position.set(1.6, 2.6, 2.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x8be028, 0.9);
      rimLight.position.set(-1.8, 2.0, -1.6);
      scene.add(rimLight);

      const ringGeo = new THREE.RingGeometry(0.46, 0.56, 48);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x78be20, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.002;
      scene.add(ring);

      const discGeo = new THREE.CircleGeometry(0.46, 48);
      const discMat = new THREE.MeshBasicMaterial({ color: 0x243319, transparent: true, opacity: 0.14 });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.001;
      scene.add(disc);
    }

    if (!containerEl.contains(renderer.domElement)) {
      containerEl.innerHTML = '';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      containerEl.appendChild(renderer.domElement);
    }
    resize();

    if (isReady && modelRoot) {
      startRenderLoop();
      return true;
    }

    return loadGlbModel(opts);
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
    const map = {
      idle: 'idle',
      listening: 'nodding',
      talking: 'talking',
      breathe: 'idle',
      neck: 'idle',
      shoulder: 'stretch',
      twist: 'stretch',
      circles: 'idle',
      wallpush: 'stretch',
      march: 'squat',
      sidebend: 'stretch',
      calfraise: 'squat',
      catcow: 'stretch',
      hiprelease: 'stretch',
      ragdoll: 'stretch',
      celebrate: 'celebrate'
    };
    const targetClip = map[pendingState] || 'idle';
    const speed = ANIM_SPEEDS[pendingState] || 1;
    const fade = targetClip === 'idle' || targetClip === 'talking' ? 0.55 : 0.35;
    if (!playAnimation(targetClip, fade, speed) && actions.idle) {
      playAnimation('idle', 0.55, 1);
    }
  }

  function setMouthOpen(val) {
    targetMouth = Math.max(0, Math.min(1, Number(val) || 0));
  }

  if (global.FamilyVoice && typeof global.FamilyVoice.onAudioLevel === 'function') {
    global.FamilyVoice.onAudioLevel((lvl) => setMouthOpen(lvl));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopRenderLoop();
    else if (isStageVisible && isReady) startRenderLoop();
  });

  global.addEventListener('resize', resize);

  global.Coach3D = {
    mount,
    resize,
    setCameraPreset,
    setTvMode,
    setStageVisible,
    setAnimationState,
    setMouthOpen,
    isLoaded: () => isReady && !loadFailed
  };
})(window);
