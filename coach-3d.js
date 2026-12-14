(function () {
  'use strict';

  const THREE_CDN = 'https://esm.sh/three@0.160.0';
  const GLTF_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';
  const FBX_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/loaders/FBXLoader.js';
  const ENV_CDN = 'https://esm.sh/three@0.160.0/examples/jsm/environments/RoomEnvironment.js';

  const BRAND = { lime: '#78BE20', white: '#FFFFFF', orange: '#F37021' };

  let THREE = null;
  let GLTFLoader = null;
  let FBXLoader = null;
  let RoomEnvironment = null;

  let containerEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let mixer = null;
  let clock = null;
  let modelRoot = null;
  let resizeObserver = null;
  let rafId = null;
  let isMounted = false;
  let isPaused = false;
  let mountPromise = null;
  let elapsed = 0;

  let activePreset = 'meet';
  let camLook = null;
  let camGoalPos = null;
  let camGoalLook = null;
  let modelCenter = null;
  let modelHeight = 1.68;

  let currentLevel = 0;
  let lastLevelAt = 0;
  let envelope = 0;
  let mouth = 0;
  let peak = 0.35;
  let syllableOpen = false;
  let syllableCount = 0;
  const shape = { aa: 1, o: 0, e: 0 };
  const morphTargets = [];

  let head = null;
  let jaw = null;
  let feet = [];
  let restFootY = 0;
  let restRootY = 0;

  const actions = {};
  let activeAction = null;
  let wantedAnim = 'idle';
  let wantedSpeed = 1;

  const ANIM_FILES = {
    talk: './anims/Talking.fbx',
    nod: './anims/Head Nod Yes.fbx',
    stretch: './anims/Arm Stretching.fbx',
    squat: './anims/Squat.fbx',
    clap: './anims/Clapping.fbx'
  };

  function setStatus(text) {
    const el = document.getElementById('coach-3d-status');
    if (el) el.textContent = text;
  }

  async function ensureThree() {
    if (THREE) return true;
    setStatus('Loading 3D Engine...');
    try {
      const [threeMod, gltfMod, fbxMod, envMod] = await Promise.all([
        import(THREE_CDN),
        import(GLTF_CDN),
        import(FBX_CDN),
        import(ENV_CDN)
      ]);
      GLTFLoader = gltfMod.GLTFLoader;
      FBXLoader = fbxMod.FBXLoader;
      RoomEnvironment = envMod.RoomEnvironment;
      THREE = threeMod;
      return true;
    } catch (e) {
      console.warn('Coach3D: Three.js import failed:', e);
      return false;
    }
  }

  function applyCameraPreset(presetName, immediate) {
    const valid = ['closeup', 'meet', 'full'];
    activePreset = valid.includes(presetName) ? presetName : 'meet';
    if (!camera || !containerEl) return;

    const h = Math.max(0.5, modelHeight || 1.68);
    const cx = modelCenter ? modelCenter.x : 0;
    const cz = modelCenter ? modelCenter.z : 0;

    let targetY = h * 0.80;
    let dist = h * 0.82;
    if (activePreset === 'closeup') {
      targetY = h * 0.89;
      dist = h * 0.44;
    } else if (activePreset === 'full') {
      targetY = h * 0.50;
      dist = h * 2.15;
    }

    const aspect = Math.max(0.5, containerEl.clientWidth) / Math.max(1, containerEl.clientHeight);
    if (aspect < 0.85) {
      dist *= 0.85 / Math.max(0.45, aspect);
    }

    camGoalPos.set(cx, targetY, cz + dist);
    camGoalLook.set(cx, targetY * 0.99, cz);

    if (immediate === true) {
      camera.position.copy(camGoalPos);
      camLook.copy(camGoalLook);
      camera.lookAt(camLook);
    }
  }

  function updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 4.5);
    camera.position.lerp(camGoalPos, k);
    camLook.lerp(camGoalLook, k);
    camera.lookAt(camLook);
  }

  function morphRole(rawName) {
    const n = String(rawName).toLowerCase().replace(/^.*\./, '').replace(/[^a-z0-9]/g, '');
    const vroid = n.match(/(?:fclmth|mth)([aiueo])$/);
    const key = vroid ? vroid[1] : n;
    if (/^(jawopen|mouthopen)$/.test(key)) return 'jaw';
    if (/^(visemeaa|vaa|vrcvaa|aa|a)$/.test(key)) return 'aa';
    if (/^(visemeo|visemeu|vrcvoh|vrcvou|mouthfunnel|oh|ou|o|u)$/.test(key)) return 'o';
    if (/^(visemee|visemei|vrcve|vrcvih|ee|ih|e|i)$/.test(key)) return 'e';
    if (/^mouthsmile(left|right|l|r)?$/.test(key)) return 'smile';
    return null;
  }

  function offsetBone(bone) {
    return bone ? { bone, rest: bone.quaternion.clone() } : null;
  }

  function scanMorphTargetsAndBones(root) {
    morphTargets.length = 0;
    let headBone = null;
    let jawBone = null;

    root.traverse((obj) => {
      if (obj.isBone) {
        if (!headBone && /head$/i.test(obj.name)) headBone = obj;
        if (!jawBone && /jaw/i.test(obj.name)) jawBone = obj;
      }
      if (obj.isMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) {
        for (const [name, index] of Object.entries(obj.morphTargetDictionary)) {
          const role = morphRole(name);
          if (role) morphTargets.push({ mesh: obj, index, role });
        }
      }
    });

    head = offsetBone(headBone);
    jaw = offsetBone(jawBone);

    const mouthMorphs = morphTargets.filter((m) => m.role !== 'smile').length;
    if (mouthMorphs) setStatus(`3D Live Lip-Sync (${mouthMorphs} morphs)`);
    else if (jaw) setStatus('3D Jaw Lip-Sync Active');
    else setStatus('3D Coach Ready');
  }

  function updateEnvelope(dt) {
    const raw = performance.now() - lastLevelAt > 300 ? 0 : currentLevel;
    peak = Math.max(raw, peak - dt * 0.12, 0.35);
    const gated = raw < 0.05 ? 0 : Math.pow((raw - 0.05) / (peak - 0.05), 0.8);
    const tau = gated > envelope ? 0.035 : 0.13;
    envelope += (gated - envelope) * (1 - Math.exp(-dt / tau));
    mouth += (envelope - mouth) * (1 - Math.exp(-dt / 0.03));
    if (mouth < 0.005) mouth = 0;

    if (!syllableOpen && envelope > 0.32) {
      syllableOpen = true;
      syllableCount++;
    } else if (syllableOpen && envelope < 0.22) {
      syllableOpen = false;
    }
    const vowel = ['aa', 'e', 'aa', 'o'][syllableCount % 4];
    const k = 1 - Math.exp(-dt / 0.06);
    for (const key of Object.keys(shape)) shape[key] += ((key === vowel ? 1 : 0) - shape[key]) * k;
  }

  function applyMouthAndHead() {
    const has = {};
    for (const m of morphTargets) has[m.role] = true;
    const hasVowels = has.aa || has.o || has.e;

    for (const m of morphTargets) {
      let v = 0;
      if (m.role === 'smile') v = 0.18 + mouth * 0.1;
      else if (m.role === 'jaw') v = mouth * (hasVowels ? 0.45 : 0.75);
      else if (m.role === 'aa') v = mouth * (has.o || has.e ? shape.aa : 1) * 0.75;
      else v = mouth * shape[m.role] * 0.7;
      m.mesh.morphTargetInfluences[m.index] = Math.min(1, v);
    }

    if (jaw && !has.jaw && !has.aa) addRotation(jaw, mouth * 0.24);
    if (head) {
      const nod = Math.sin(elapsed * 1.6) * 0.012 + Math.sin(elapsed * 4.2) * mouth * 0.03;
      addRotation(head, nod);
    }
  }

  function restoreBone(b) {
    if (b) b.bone.quaternion.copy(b.rest);
  }

  function saveBone(b) {
    if (b) b.rest.copy(b.bone.quaternion);
  }

  function addRotation(b, x) {
    b.bone.rotateX(x);
  }

  function findBone(root, patterns) {
    let found = null;
    root.traverse((obj) => {
      if (found || !obj.isBone) return;
      const n = obj.name.toLowerCase().replace(/^mixamorig:?/, '').replace(/[^a-z]/g, '');
      if (patterns.includes(n)) found = obj;
    });
    return found;
  }

  function findFeet(root) {
    return [
      {
        foot: findBone(root, ['leftfoot', 'footl', 'lfoot', 'jbiplfoot']),
        toe: findBone(root, ['lefttoebase', 'lefttoe', 'toel', 'toebasel', 'balll', 'jbipltoebase'])
      },
      {
        foot: findBone(root, ['rightfoot', 'footr', 'rfoot', 'jbiprfoot']),
        toe: findBone(root, ['righttoebase', 'righttoe', 'toer', 'toebaser', 'ballr', 'jbiprtoebase'])
      }
    ].filter((f) => f.foot);
  }

  function lowestFootY() {
    const v = new THREE.Vector3();
    return Math.min(...feet.map((f) => f.foot.getWorldPosition(v).y));
  }

  function groundFeet() {
    if (!feet.length || !modelRoot) return;
    modelRoot.position.y = restRootY;
    modelRoot.updateMatrixWorld(true);
    modelRoot.position.y = restRootY + (restFootY - lowestFootY());
  }

  function stripTranslationTracks(clip) {
    if (!clip || !Array.isArray(clip.tracks)) return clip;
    clip.tracks = clip.tracks.filter((t) => !t.name.endsWith('.position') && !t.name.endsWith('.scale'));
    return clip;
  }

  function buildBoneMap(root) {
    const map = new Map();
    root.traverse((obj) => {
      if (obj.isBone) map.set(obj.name.replace(/^mixamorig:?/i, '').toLowerCase(), obj.name);
    });
    return map;
  }

  function retargetClip(rawClip, boneMap) {
    const tracks = [];
    for (const track of rawClip.tracks) {
      if (!track.name.endsWith('.quaternion')) continue;
      const rawBone = track.name.replace(/\.quaternion$/, '').replace(/^mixamorig:?/i, '').toLowerCase();
      const targetName = boneMap.get(rawBone);
      if (!targetName) continue;
      const cloned = track.clone();
      cloned.name = `${targetName}.quaternion`;
      tracks.push(cloned);
    }
    return new THREE.AnimationClip(rawClip.name || 'anim', rawClip.duration, tracks);
  }

  async function loadAnimationsSequentially(boneMap) {
    if (!FBXLoader || !mixer) return;
    const loader = new FBXLoader();
    const owner = mixer;

    for (const [key, url] of Object.entries(ANIM_FILES)) {
      try {
        const fbx = await new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
        if (mixer !== owner) return;
        if (fbx && fbx.animations && fbx.animations.length > 0) {
          const clip = retargetClip(fbx.animations[0], boneMap);
          if (clip.tracks.length > 0) {
            actions[key] = mixer.clipAction(clip);
            if (key === wantedAnim || (key === 'talk' && !actions.idle)) playAnim(wantedAnim, wantedSpeed);
          }
        }
      } catch (e) {
        console.warn(`Coach3D: skipped anim ${key}:`, e);
      }
    }
  }

  function playAnim(name, speed = 1.0) {
    wantedAnim = name;
    wantedSpeed = speed;
    if (!mixer) return;

    let next = actions[name] || actions.idle;
    let rate = actions[name] ? speed : 1;
    if (!next && actions.talk) {
      next = actions.talk;
      rate = 0.3;
    }
    if (!next) return;

    next.enabled = true;
    next.setEffectiveTimeScale(rate);
    if (activeAction === next) {
      next.play();
      return;
    }
    next.reset().fadeIn(0.45).play();
    if (activeAction) activeAction.fadeOut(0.45);
    activeAction = next;
  }

  function resize() {
    if (!renderer || !camera || !containerEl) return;
    const w = containerEl.clientWidth;
    const h = containerEl.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    applyCameraPreset(activePreset);
  }

  function animate() {
    if (!isMounted) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.1, clock.getDelta());
    if (isPaused || document.hidden) return;
    elapsed += dt;

    restoreBone(head);
    restoreBone(jaw);
    mixer.update(dt);
    saveBone(head);
    saveBone(jaw);

    updateEnvelope(dt);
    applyMouthAndHead();
    groundFeet();
    updateCamera(dt);
    renderer.render(scene, camera);
  }

  function dispose() {
    isMounted = false;
    if (rafId) cancelAnimationFrame(rafId);
    if (resizeObserver) resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    if (renderer) {
      renderer.domElement.remove();
      renderer.dispose();
    }
    renderer = scene = camera = mixer = modelRoot = activeAction = head = jaw = resizeObserver = null;
    feet = [];
    morphTargets.length = 0;
    for (const key of Object.keys(actions)) delete actions[key];
  }

  function loadModel() {
    return new Promise((resolve, reject) => {
      let lastActivity = Date.now();
      const timer = setInterval(() => {
        if (Date.now() - lastActivity > 35000) {
          clearInterval(timer);
          reject(new Error('GLB timeout'));
        }
      }, 1500);

      new GLTFLoader().load(
        './coach-3d.glb',
        (res) => { clearInterval(timer); resolve(res); },
        (xhr) => {
          lastActivity = Date.now();
          if (xhr.total > 0) {
            setStatus(`Loading Avatar (${Math.min(99, Math.round((xhr.loaded / xhr.total) * 100))}%)...`);
          } else {
            setStatus(`Loading Avatar (${(xhr.loaded / 1048576).toFixed(1)} MB)...`);
          }
        },
        (err) => { clearInterval(timer); reject(err); }
      );
    });
  }

  async function buildScene(hostEl, opts) {
    if (!(await ensureThree())) throw new Error('Three.js unavailable');

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, hostEl.clientWidth), Math.max(1, hostEl.clientHeight), false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.cssText = 'display:block; width:100%; height:100%;';
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      dispose();
      if (typeof opts.onFallback === 'function') opts.onFallback('WebGL context lost');
    });

    hostEl.innerHTML = '';
    hostEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camLook = new THREE.Vector3();
    camGoalPos = new THREE.Vector3();
    camGoalLook = new THREE.Vector3();
    modelCenter = new THREE.Vector3(0, 0.84, 0);

    const addLight = (color, intensity, x, y, z) => {
      const light = new THREE.DirectionalLight(color, intensity);
      light.position.set(x, y, z);
      scene.add(light);
    };
    addLight(0xfff6eb, 1.45, 1.8, 2.8, 2.4);
    addLight(0xeef7e1, 0.75, -2.0, 1.6, 1.5);
    addLight(0xf37021, 0.45, 0, 2.2, -2.2);

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.42, 48),
      new THREE.MeshBasicMaterial({ color: 0x78be20, transparent: true, opacity: 0.22 })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.002;
    scene.add(floorRing);

    clock = new THREE.Clock();
    setStatus('Loading 3D Avatar...');

    const gltf = await loadModel();
    setStatus('Preparing Lip-Sync...');
    modelRoot = gltf.scene;
    scene.add(modelRoot);
    modelRoot.traverse((obj) => { if (obj.isSkinnedMesh) obj.frustumCulled = false; });

    mixer = new THREE.AnimationMixer(modelRoot);
    if (gltf.animations && gltf.animations.length > 0) {
      actions.idle = mixer.clipAction(stripTranslationTracks(gltf.animations[0].clone()));
    }

    const box = new THREE.Box3().setFromObject(modelRoot);
    const size = box.getSize(new THREE.Vector3());
    if (size.y > 0.01) {
      modelRoot.scale.multiplyScalar(1.68 / size.y);
      modelRoot.updateMatrixWorld(true);
    }

    const scaled = new THREE.Box3().setFromObject(modelRoot);
    const center = scaled.getCenter(new THREE.Vector3());
    modelRoot.position.x -= center.x;
    modelRoot.position.z -= center.z;
    modelRoot.position.y -= scaled.min.y;
    modelRoot.updateMatrixWorld(true);

    const finalBox = new THREE.Box3().setFromObject(modelRoot);
    modelHeight = Math.max(0.5, finalBox.max.y - finalBox.min.y);
    modelCenter.set(0, finalBox.min.y + modelHeight * 0.5, 0);

    feet = findFeet(modelRoot);
    scanMorphTargetsAndBones(modelRoot);
    scene.updateMatrixWorld(true);
    restRootY = modelRoot.position.y;
    restFootY = feet.length ? lowestFootY() : 0;

    applyCameraPreset(opts.preset || activePreset, true);
    playAnim(wantedAnim, wantedSpeed);
    if (typeof renderer.compileAsync === 'function') await renderer.compileAsync(scene, camera);

    isMounted = true;
    window.addEventListener('resize', resize);
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(containerEl);
    }
    resize();
    applyCameraPreset(activePreset, true);
    animate();
    loadAnimationsSequentially(buildBoneMap(modelRoot));
  }

  async function mount(hostEl, opts = {}) {
    if (!hostEl) return false;

    if (isMounted && renderer) {
      if (hostEl !== containerEl) {
        containerEl = hostEl;
        hostEl.appendChild(renderer.domElement);
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver.observe(hostEl);
        }
      }
      resize();
      return true;
    }

    if (mountPromise) return mountPromise;
    containerEl = hostEl;

    mountPromise = buildScene(hostEl, opts)
      .then(() => true)
      .catch((err) => {
        console.warn('Coach3D load failed:', err);
        dispose();
        if (typeof opts.onFallback === 'function') opts.onFallback((err && err.message) || String(err));
        return false;
      })
      .finally(() => { mountPromise = null; });

    return mountPromise;
  }

  window.Coach3D = {
    mount,
    init: mount,
    resize,
    setCameraPreset: (name) => applyCameraPreset(name),
    getCameraPreset: () => activePreset,
    setAudioLevel: (level) => {
      currentLevel = Math.max(0, Math.min(1, Number(level) || 0));
      lastLevelAt = performance.now();
    },
    setSpeaking: (speaking) => {
      if (!speaking) currentLevel = 0;
    },
    setPaused: (paused) => { isPaused = Boolean(paused); },
    playAnim,
    playAnimation: playAnim,
    getMorphCount: () => morphTargets.length,
    isReady: () => isMounted
  };
})();
