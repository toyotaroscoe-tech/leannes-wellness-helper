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
  let hasSkinnedBones = false;
  let morphMeshes = [];
  let actions = {};
  let activeAction = null;
  let pendingState = 'idle';
  let clock = null;
  let rafId = null;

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

  function playAnimation(name, fadeSec = 0.35) {
    if (!mixer || !actions[name]) return false;
    const next = actions[name];
    if (activeAction === next) return true;
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fadeSec).play();
    if (activeAction) activeAction.fadeOut(fadeSec);
    activeAction = next;
    return true;
  }

  // Delta-pose quaternion retargeting: applies relative motion delta (q0Inv * qFrame)
  // onto the target GLB bone's native rest quaternion so limbs never fold or twist.
  function retargetClipToModel(clip, root) {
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
      for (const candidate of [nodeName, stripped, 'mixamorig' + stripped, 'mixamorig:' + stripped]) {
        if (boneMap.has(candidate)) {
          targetBone = boneMap.get(candidate);
          break;
        }
      }
      if (!targetBone) continue;

      const values = track.values;
      if (values.length < 4) continue;

      const q0 = new THREE.Quaternion(values[0], values[1], values[2], values[3]).normalize();
      const q0Inv = q0.clone().invert();
      const restQ = targetBone.quaternion.clone().normalize();
      const qFrame = new THREE.Quaternion();
      const qDelta = new THREE.Quaternion();
      const qOut = new THREE.Quaternion();

      const newValues = new Float32Array(values.length);
      for (let i = 0; i < values.length; i += 4) {
        qFrame.set(values[i], values[i + 1], values[i + 2], values[i + 3]).normalize();
        qDelta.multiplyQuaternions(q0Inv, qFrame);
        qOut.multiplyQuaternions(restQ, qDelta).normalize();
        newValues[i] = qOut.x;
        newValues[i + 1] = qOut.y;
        newValues[i + 2] = qOut.z;
        newValues[i + 3] = qOut.w;
      }

      const cloned = new THREE.QuaternionKeyframeTrack(
        targetBone.name + '.quaternion',
        track.times.slice(),
        newValues
      );
      tracks.push(cloned);
    }

    if (!tracks.length) return null;
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  }

  async function tryLoadExtraFbxAnims() {
    if (!FBXLoader || !mixer || !modelRoot || !hasSkinnedBones) return;
    const extraClips = {
      talking: './anims/Talking.fbx',
      nodding: './anims/Head Nod Yes.fbx',
      stretch: './anims/Arm Stretching.fbx',
      squat: './anims/Squat.fbx',
      celebrate: './anims/Clapping.fbx'
    };
    const loader = new FBXLoader();
    for (const [key, url] of Object.entries(extraClips)) {
      if (actions[key]) continue;
      loader.load(
        url,
        (fbx) => {
          if (fbx.animations && fbx.animations.length) {
            const rawClip = fbx.animations[0];
            const cleanClip = retargetClipToModel(rawClip, modelRoot);
            if (!cleanClip) return;
            actions[key] = mixer.clipAction(cleanClip);
            if (!actions.idle && key === 'talking') {
              actions.idle = actions[key];
            }
            setAnimationState(pendingState);
          }
        },
        undefined,
        () => {}
      );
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

    if (usingSkeletalClip) {
      modelRoot.position.set(baseModelPos.x, baseModelPos.y, baseModelPos.z);
      modelRoot.rotation.set(0, 0, 0);
      modelRoot.scale.setScalar(modelRoot.userData.baseScale || 1);
      return;
    }

    const baseScale = modelRoot.userData.baseScale || 1;
    let targetPosX = baseModelPos.x;
    let targetPosY = baseModelPos.y + Math.sin(phase) * 0.012;
    let targetRotX = 0;
    let targetRotY = Math.sin(phase * 0.5) * 0.06;
    let targetRotZ = 0;
    let scaleYMult = 1 + Math.sin(phase) * 0.008;

    switch (pendingState) {
      case 'shoulder':
      case 'wallpush':
      case 'catcow':
        targetPosY = baseModelPos.y + Math.abs(Math.sin(phase * 0.85)) * 0.045;
        targetRotX = Math.sin(phase * 0.85) * 0.11;
        scaleYMult = 1 + Math.abs(Math.sin(phase * 0.85)) * 0.035;
        break;
      case 'twist':
      case 'circles':
        targetRotY = Math.sin(phase * 0.9) * 0.34;
        targetRotZ = Math.sin(phase * 0.9) * 0.04;
        break;
      case 'sidebend':
        targetRotZ = Math.sin(phase * 0.85) * 0.18;
        targetPosX = baseModelPos.x - Math.sin(phase * 0.85) * 0.05;
        break;
      case 'march':
      case 'squat':
        targetPosY = baseModelPos.y - Math.abs(Math.sin(phase * 1.1)) * 0.09;
        targetPosX = baseModelPos.x + Math.sin(phase * 1.1) * 0.04;
        targetRotX = Math.abs(Math.sin(phase * 1.1)) * 0.08;
        scaleYMult = 1 - Math.abs(Math.sin(phase * 1.1)) * 0.045;
        break;
      case 'calfraise':
        targetPosY = baseModelPos.y + Math.max(0, Math.sin(phase * 1.2)) * 0.075;
        scaleYMult = 1 + Math.max(0, Math.sin(phase * 1.2)) * 0.02;
        break;
      case 'hiprelease':
      case 'ragdoll':
        targetRotX = 0.18 + Math.sin(phase * 0.7) * 0.06;
        targetRotZ = Math.sin(phase * 0.6) * 0.07;
        break;
      case 'breathe':
        targetPosY = baseModelPos.y + Math.sin(phase * 0.45) * 0.025;
        scaleYMult = 1 + Math.sin(phase * 0.45) * 0.025;
        targetRotX = Math.sin(phase * 0.45) * -0.04;
        break;
      case 'celebrate':
        targetPosY = baseModelPos.y + Math.abs(Math.sin(phase * 2.2)) * 0.085;
        targetRotZ = Math.sin(phase * 2.2) * 0.12;
        targetRotY = Math.sin(phase * 1.1) * 0.22;
        break;
      case 'listening':
        targetRotX = Math.max(0, Math.sin(phase * 1.8)) * 0.11;
        targetRotY = 0.06;
        break;
      case 'talking':
      default: {
        const talkBoost = Math.max(currentMouth, pendingState === 'talking' ? 0.35 : 0);
        targetPosY = baseModelPos.y + Math.abs(Math.sin(phase * 1.9)) * (0.012 + talkBoost * 0.025);
        targetRotX = Math.sin(phase * 2.3) * (0.02 + talkBoost * 0.07);
        targetRotY = Math.cos(phase * 1.1) * (0.04 + talkBoost * 0.12);
        targetRotZ = Math.sin(phase * 1.4) * (talkBoost * 0.05);
        break;
      }
    }

    const lerp = Math.min(1, dt * 8);
    modelRoot.position.x += (targetPosX - modelRoot.position.x) * lerp;
    modelRoot.position.y += (targetPosY - modelRoot.position.y) * lerp;
    modelRoot.rotation.x += (targetRotX - modelRoot.rotation.x) * lerp;
    modelRoot.rotation.y += (targetRotY - modelRoot.rotation.y) * lerp;
    modelRoot.rotation.z += (targetRotZ - modelRoot.rotation.z) * lerp;
    modelRoot.scale.set(
      baseScale,
      modelRoot.scale.y + (baseScale * scaleYMult - modelRoot.scale.y) * lerp,
      baseScale
    );
  }

  function animate() {
    rafId = requestAnimationFrame(animate);
    if (!renderer || !scene || !camera) return;

    const dt = clock ? clock.getDelta() : 0.016;
    if (mixer) mixer.update(dt);
    updateProceduralMotion(dt);

    const target = CAM_PRESETS[cameraPreset] || CAM_PRESETS.full;
    camera.position.x += (target.pos.x - camera.position.x) * 0.08;
    camera.position.y += (target.pos.y - camera.position.y) * 0.08;
    camera.position.z += (target.pos.z - camera.position.z) * 0.08;
    camera.lookAt(target.look.x, target.look.y, target.look.z);

    renderer.render(scene, camera);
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
      renderer.toneMappingExposure = 1.08;
      applyPixelRatio();
      renderer.setSize(w, h, false);

      const hemi = new THREE.HemisphereLight(0xfffaf0, 0x3b4a36, 1.35);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.5);
      keyLight.position.set(1.6, 2.6, 2.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x8be028, 0.85);
      rimLight.position.set(-1.8, 2.0, -1.6);
      scene.add(rimLight);

      const discGeo = new THREE.CircleGeometry(0.58, 36);
      const discMat = new THREE.MeshBasicMaterial({ color: 0x78be20, transparent: true, opacity: 0.18 });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.002;
      scene.add(disc);
    }

    containerEl.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    containerEl.appendChild(renderer.domElement);
    resize();

    if (isReady && modelRoot) {
      if (!rafId) animate();
      return true;
    }

    showStageStatus('Loading 3D Model...');
    return new Promise((resolve) => {
      const loader = new GLTFLoader();
      loader.load(
        './coach-3d.glb',
        (gltf) => {
          modelRoot = gltf.scene;
          morphMeshes = [];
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

          modelRoot.traverse((child) => {
            if (child.isBone || child.isSkinnedMesh) {
              hasSkinnedBones = true;
            }
            if (child.isMesh) {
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
              const cleanEmbedded = retargetClipToModel(clip, modelRoot) || clip;
              actions[key] = mixer.clipAction(cleanEmbedded);
            });
            playAnimation('idle', 0.1);
          }
          tryLoadExtraFbxAnims();

          isReady = true;
          loadFailed = false;
          if (!rafId) animate();
          resolve(true);
        },
        undefined,
        (err) => {
          console.error('[Coach3D] Failed to load coach-3d.glb:', err);
          loadFailed = true;
          showStageStatus('2D Studio Ready (GLB load error)');
          if (typeof opts.onFallback === 'function') opts.onFallback();
          resolve(false);
        }
      );
    });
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
    if (!playAnimation(targetClip) && actions.idle) {
      playAnimation('idle');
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
    setCameraPreset,
    setTvMode,
    setAnimationState,
    setMouthOpen,
    isLoaded: () => isReady && !loadFailed
  };
})(window);
