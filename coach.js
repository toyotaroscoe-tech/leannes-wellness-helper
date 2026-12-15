(function () {
  "use strict";

  const API_KEY = "leanne_gemini_api_key_v24";
  const CUSTOM_KEY = "leanne_custom_routines_v24";
  const THREE_CDN = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

  const ROUTINES = [
    {
      id: "morning",
      title: "Gentle Morning Wake-Up",
      duration: "2.5 min",
      desc: "Belly breathing, overhead reaches, left & right side reaches & mini squats",
      steps: [
        { name: "Slow Belly Breathing", secs: 35, anim: "breathe", cam: "closeup", cue: "Step 1 of 4: Begin with slow belly breathing. Inhale gently for four counts, and exhale smoothly for six." },
        { name: "Overhead Arm Reaches", secs: 35, anim: "arms", cam: "full", cue: "Step 2 of 4: Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides." },
        { name: "Left & Right Side Reach", secs: 45, anim: "side", cam: "full", cue: "Step 3 of 4: Reach up and gently lean to the left for an easy waist stretch, then flow smoothly to the right." },
        { name: "Shallow Mini Squats", secs: 35, anim: "squat", cam: "full", cue: "Step 4 of 4: Finish with shallow, comfortable mini squats. Keep your chest tall and dip only as far as feels easy." }
      ]
    },
    {
      id: "hips_back",
      title: "Side Reach, Hip & Lower Back Ease",
      duration: "2.5 min",
      desc: "Left & right side reaches, real 3D hip circles & supported mini squats",
      steps: [
        { name: "Left & Right Side Openers", secs: 45, anim: "side", cam: "full", cue: "Step 1 of 3: Reach gently to the left side to lengthen your waist, then glide smoothly over to the right." },
        { name: "Slow Hip Circles", secs: 50, anim: "hips", cam: "full", cue: "Step 2 of 3: Place your hands on your hips and trace slow, easy hip circles to loosen your lower back." },
        { name: "Supported Mini Squats", secs: 55, anim: "squat", cam: "full", cue: "Step 3 of 3: Finish with gentle mini squats to strengthen your hips and knees safely." }
      ]
    },
    {
      id: "pushups_flow",
      title: "Guided Floor or Wall Push-Ups",
      duration: "2 min",
      desc: "Shoulder warm-up reaches, real 3D push-up reps & recovery breathing",
      steps: [
        { name: "Shoulder & Chest Prep", secs: 35, anim: "arms", cam: "full", cue: "Step 1 of 3: Reach both arms wide and overhead to warm up your shoulders and chest." },
        { name: "Guided Push-Up Set", secs: 50, anim: "pushup", cam: "full", cue: "Step 2 of 3: Keep your body in a straight line, bend your elbows slowly to lower your chest, and press smoothly back up." },
        { name: "Recovery Breathwork", secs: 35, anim: "breathe", cam: "closeup", cue: "Step 3 of 3: Stand tall, relax your arms, and take slow, steady recovery breaths." }
      ]
    },
    {
      id: "energy",
      title: "3-Minute Energy Lift",
      duration: "3 min",
      desc: "Overhead sweeps, alternating left & right reaches, mini squats & deep breaths",
      steps: [
        { name: "Overhead Arm Sweeps", secs: 45, anim: "arms", cam: "full", cue: "Step 1 of 4: Sweep both arms wide and overhead in a smooth rhythm to wake up your upper body." },
        { name: "Left & Right Side Reaches", secs: 45, anim: "side", cam: "full", cue: "Step 2 of 4: Reach gently to the left, then switch sides and reach smoothly to the right." },
        { name: "Gentle Mini Squats", secs: 50, anim: "squat", cam: "full", cue: "Step 3 of 4: Move into gentle mini squats. Press evenly through your heels and stand tall." },
        { name: "Deep Energizing Breaths", secs: 40, anim: "breathe", cam: "closeup", cue: "Step 4 of 4: Stand tall and take deep, energizing breaths to finish strong." }
      ]
    }
  ];

  let animMode = "idle";
  let camMode = "full";
  let isSpeaking = false;
  let isTv = false;
  let activeRoutine = null;
  let stepIdx = 0;
  let stepLeft = 0;
  let stepInterval = null;
  let replyText = "Hi Leanne! I'm your 3D wellness coach. Tap Start on any routine, or ask me for push-ups, planks, hip circles, or side reaches!";
  let sourceLabel = "3D Coach Ready";
  let rig = null;
  let threeReady = false;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = THREE_CDN;
      s.onload = () => resolve(window.THREE);
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function init3DStage(container) {
    loadThree().then((THREE) => {
      if (!container || rig) return;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xeef2f6);

      const camera = new THREE.PerspectiveCamera(36, container.clientWidth / container.clientHeight, 0.1, 50);
      camera.position.set(0, 1.15, 3.35);
      camera.lookAt(0, 1.0, 0);

      const renderer = new THREE.WebGLRenderer({ antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0xffffff, 0.78));
      const dir = new THREE.DirectionalLight(0xffffff, 0.75);
      dir.position.set(2.5, 4.5, 3.5);
      scene.add(dir);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 8),
        new THREE.MeshStandardMaterial({ color: 0xd7dde5, roughness: 0.9 })
      );
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);

      const mat = new THREE.Mesh(
        new THREE.BoxGeometry(1.75, 0.025, 0.72),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 })
      );
      mat.position.set(0, 0.012, 0);
      scene.add(mat);

      const mJacket = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
      const mLegging = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.65 });
      const mSkin = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.5 });
      const mHair = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.6 });
      const mShoe = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 0.5 });
      const mLip = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.4 });

      const root = new THREE.Group();
      scene.add(root);

      const pelvis = new THREE.Group();
      pelvis.position.set(0, 0.96, 0);
      root.add(pelvis);

      const hipMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.16, 16), mLegging);
      pelvis.add(hipMesh);

      const torso = new THREE.Group();
      torso.position.set(0, 0.08, 0);
      pelvis.add(torso);

      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.135, 0.44, 18), mJacket);
      chest.position.set(0, 0.22, 0);
      torso.add(chest);

      const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.43, 0.015), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      zipper.position.set(0, 0.22, 0.152);
      torso.add(zipper);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.48, 0);
      torso.add(headGroup);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.1, 14), mSkin);
      neck.position.set(0, 0.04, 0);
      headGroup.add(neck);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 20), mSkin);
      head.position.set(0, 0.18, 0);
      headGroup.add(head);

      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.133, 20, 20), mHair);
      hair.position.set(0, 0.205, -0.022);
      headGroup.add(hair);

      const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.22, 16), mHair);
      hairBack.position.set(0, 0.10, -0.055);
      headGroup.add(hairBack);

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), eyeMat);
      eyeL.position.set(-0.042, 0.195, 0.116);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.042;
      headGroup.add(eyeL, eyeR);

      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.014), mLip);
      mouth.position.set(0, 0.135, 0.12);
      headGroup.add(mouth);

      function makeArm(side) {
        const sh = new THREE.Group();
        sh.position.set(side * 0.205, 0.41, 0);
        torso.add(sh);

        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.26, 14), mJacket);
        upper.position.set(0, -0.13, 0);
        sh.add(upper);

        const el = new THREE.Group();
        el.position.set(0, -0.26, 0);
        sh.add(el);

        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.24, 14), mJacket);
        fore.position.set(0, -0.12, 0);
        el.add(fore);

        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), mSkin);
        hand.position.set(0, -0.25, 0);
        el.add(hand);
        return { sh, el };
      }

      function makeLeg(side) {
        const hip = new THREE.Group();
        hip.position.set(side * 0.088, -0.06, 0);
        pelvis.add(hip);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.42, 14), mLegging);
        thigh.position.set(0, -0.21, 0);
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.set(0, -0.42, 0);
        hip.add(knee);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.42, 14), mLegging);
        shin.position.set(0, -0.21, 0);
        knee.add(shin);

        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.05, 0.18), mShoe);
        shoe.position.set(0, -0.43, 0.04);
        knee.add(shoe);
        return { hip, knee };
      }

      const armL = makeArm(-1);
      const armR = makeArm(1);
      const legL = makeLeg(-1);
      const legR = makeLeg(1);

      rig = { scene, camera, renderer, root, pelvis, torso, headGroup, mouth, armL, armR, legL, legR };
      threeReady = true;

      const clock = new THREE.Clock();
      function animate() {
        requestAnimationFrame(animate);
        if (!rig) return;
        const t = clock.getElapsedTime();

        // Reset defaults
        root.position.set(0, 0, 0);
        root.rotation.set(0, 0, 0);
        pelvis.position.set(0, 0.96, 0);
        pelvis.rotation.set(0, 0, 0);
        torso.rotation.set(0, 0, 0);
        torso.scale.set(1, 1, 1);
        headGroup.rotation.set(0, 0, 0);
        armL.sh.rotation.set(0, 0, 0.08);
        armR.sh.rotation.set(0, 0, -0.08);
        armL.el.rotation.set(-0.15, 0, 0);
        armR.el.rotation.set(-0.15, 0, 0);
        legL.hip.rotation.set(0, 0, 0);
        legR.hip.rotation.set(0, 0, 0);
        legL.knee.rotation.set(0, 0, 0);
        legR.knee.rotation.set(0, 0, 0);

        // Mouth movement strictly when speaking
        mouth.scale.y = isSpeaking ? 1 + Math.abs(Math.sin(t * 14)) * 2.4 : 1;

        if (animMode === "breathe") {
          const b = (Math.sin(t * 1.4) + 1) * 0.5;
          torso.scale.set(1 + b * 0.05, 1 + b * 0.03, 1 + b * 0.06);
          armL.sh.rotation.z = 0.1 + b * 0.12;
          armR.sh.rotation.z = -0.1 - b * 0.12;
          headGroup.rotation.x = -b * 0.05;
        } else if (animMode === "arms") {
          const w = (Math.sin(t * 1.8) + 1) * 0.5;
          armL.sh.rotation.z = 0.12 + w * 2.65;
          armR.sh.rotation.z = -0.12 - w * 2.65;
          armL.el.rotation.z = -w * 0.25;
          armR.el.rotation.z = w * 0.25;
        } else if (animMode === "side") {
          const s = Math.sin(t * 1.5);
          torso.rotation.z = s * 0.28;
          headGroup.rotation.z = s * 0.1;
          if (s >= 0) {
            armR.sh.rotation.z = -0.15 - s * 2.75;
            armL.sh.rotation.z = 0.12;
          } else {
            armL.sh.rotation.z = 0.15 - s * 2.75;
            armR.sh.rotation.z = -0.12;
          }
        } else if (animMode === "hips") {
          const cx = Math.cos(t * 2.2) * 0.09;
          const cz = Math.sin(t * 2.2) * 0.08;
          pelvis.position.set(cx, 0.95, cz);
          pelvis.rotation.z = -cx * 1.2;
          pelvis.rotation.x = cz * 1.1;
          torso.rotation.z = cx * 0.9;
          armL.sh.rotation.z = 0.52;
          armR.sh.rotation.z = -0.52;
          armL.el.rotation.z = -0.85;
          armR.el.rotation.z = 0.85;
        } else if (animMode === "squat") {
          const sq = (Math.sin(t * 2.0) + 1) * 0.5;
          pelvis.position.y = 0.96 - sq * 0.24;
          pelvis.position.z = -sq * 0.1;
          torso.rotation.x = sq * 0.22;
          legL.hip.rotation.x = -sq * 0.65;
          legR.hip.rotation.x = -sq * 0.65;
          legL.knee.rotation.x = sq * 1.25;
          legR.knee.rotation.x = sq * 1.25;
          armL.sh.rotation.x = -sq * 1.15;
          armR.sh.rotation.x = -sq * 1.15;
        } else if (animMode === "pushup") {
          const rep = (Math.sin(t * 2.2) + 1) * 0.5;
          root.rotation.y = Math.PI * 0.42;
          root.rotation.x = 1.38 + rep * 0.16;
          root.position.set(0, 0.34 - rep * 0.14, -0.15);
          armL.sh.rotation.x = -1.45 - rep * 0.15;
          armR.sh.rotation.x = -1.45 - rep * 0.15;
          armL.sh.rotation.z = 0.18 + rep * 0.25;
          armR.sh.rotation.z = -0.18 - rep * 0.25;
          armL.el.rotation.x = -0.1 - rep * 1.15;
          armR.el.rotation.x = -0.1 - rep * 1.15;
          headGroup.rotation.x = -0.55;
        } else if (animMode === "plank") {
          root.rotation.y = Math.PI * 0.42;
          root.rotation.x = 1.44;
          root.position.set(0, 0.28 + Math.sin(t * 2.0) * 0.008, -0.15);
          armL.sh.rotation.x = -1.48;
          armR.sh.rotation.x = -1.48;
          armL.el.rotation.x = -1.25;
          armR.el.rotation.x = -1.25;
          headGroup.rotation.x = -0.5;
        } else {
          // Gentle idle breath & sway
          const b = Math.sin(t * 1.6);
          torso.scale.set(1 + b * 0.02, 1 + b * 0.015, 1 + b * 0.02);
          pelvis.position.x = Math.sin(t * 0.9) * 0.015;
          headGroup.rotation.y = Math.sin(t * 0.7) * 0.06;
        }

        // Camera framing
        if (camMode === "closeup") {
          camera.position.lerp(new THREE.Vector3(0, 1.56, 1.25), 0.12);
          camera.lookAt(0, 1.52, 0);
        } else if (camMode === "jacket") {
          camera.position.lerp(new THREE.Vector3(0, 1.34, 1.95), 0.12);
          camera.lookAt(0, 1.28, 0);
        } else {
          const isFloor = animMode === "pushup" || animMode === "plank";
          camera.position.lerp(new THREE.Vector3(0, isFloor ? 0.85 : 1.12, isFloor ? 2.85 : 3.25), 0.12);
          camera.lookAt(0, isFloor ? 0.32 : 0.98, 0);
        }

        renderer.render(scene, camera);
      }
      animate();
    }).catch(() => {
      if (container) {
        container.innerHTML = '<img src="./coach-avatar.png" style="width:100%;height:100%;object-fit:contain;" />';
      }
    });
  }

  function resize3D() {
    const c = document.getElementById("cv31-canvas-wrap");
    if (!c || !rig) return;
    const w = c.clientWidth || 320;
    const h = c.clientHeight || 250;
    rig.camera.aspect = w / h;
    rig.camera.updateProjectionMatrix();
    rig.renderer.setSize(w, h);
  }

  function setCamera(mode) {
    camMode = mode;
    const stage = document.getElementById("cv31-stage");
    if (stage) {
      const mobile = window.innerWidth < 640;
      stage.style.height = isTv ? "48vh" : mobile ? "250px" : "330px";
      setTimeout(resize3D, 40);
    }
    ["jacket", "closeup", "full"].forEach((id) => {
      const b = document.getElementById("cv31-cam-" + id);
      if (!b) return;
      const on = id === mode;
      b.style.background = on ? "#ea580c" : "rgba(255,255,255,0.92)";
      b.style.color = on ? "#ffffff" : "#1f2937";
    });
  }

  function getCustomRoutines() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]"); } catch (_) { return []; }
  }

  function saveCustomRoutine(r) {
    const list = getCustomRoutines().filter((x) => x.title !== r.title);
    list.unshift(r);
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list.slice(0, 6)));
  }

  function allRoutines() {
    return [...getCustomRoutines(), ...ROUTINES];
  }

  function updateReply(text, src) {
    replyText = text;
    if (src) sourceLabel = src;
    const tEl = document.getElementById("cv31-reply-text");
    const mEl = document.getElementById("cv31-reply-meta");
    if (tEl) tEl.textContent = text;
    if (mEl) {
      const v = window.CoachVoice ? window.CoachVoice.getActiveVoiceLabel() : "English Female";
      mEl.textContent = `${sourceLabel} • ${v}`;
    }
  }

  function speak(text) {
    if (!window.CoachVoice) return;
    window.CoachVoice.speak(text, {
      onStart: () => { isSpeaking = true; },
      onEnd: () => { isSpeaking = false; }
    });
  }

  function stopRoutine(silent) {
    if (stepInterval) clearInterval(stepInterval);
    stepInterval = null;
    activeRoutine = null;
    animMode = "idle";
    setCamera("full");
    const badge = document.getElementById("cv31-step-badge");
    if (badge) badge.style.display = "none";
    renderRoutines();
    if (!silent) updateReply("Routine paused. Tap Start anytime to jump back in!", "3D Coach Ready");
  }

  function fmtTime(s) {
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function runStep() {
    if (!activeRoutine) return;
    const steps = activeRoutine.steps;
    if (stepIdx >= steps.length) {
      const title = activeRoutine.title;
      stopRoutine(true);
      const msg = `Wonderful job finishing ${title}! Take a sip of water and enjoy how good you feel.`;
      updateReply(msg, "Routine Complete");
      setCamera("closeup");
      speak(msg);
      return;
    }

    const st = steps[stepIdx];
    stepLeft = st.secs;
    animMode = st.anim || "breathe";
    setCamera(st.cam || "full");

    const badge = document.getElementById("cv31-step-badge");
    if (badge) {
      badge.style.display = "inline-block";
      badge.textContent = `Step ${stepIdx + 1}/${steps.length} • ${fmtTime(stepLeft)}`;
    }

    const sc = document.getElementById("cv31-scroll");
    if (sc) sc.scrollTop = 0;

    updateReply(st.cue, activeRoutine.title);
    speak(st.cue);

    if (stepInterval) clearInterval(stepInterval);
    stepInterval = setInterval(() => {
      if (!activeRoutine) { clearInterval(stepInterval); return; }
      stepLeft--;
      if (badge) badge.textContent = `Step ${stepIdx + 1}/${steps.length} • ${fmtTime(Math.max(0, stepLeft))}`;
      if (stepLeft <= 0) {
        clearInterval(stepInterval);
        stepIdx++;
        runStep();
      }
    }, 1000);
  }

  function startRoutine(r) {
    if (!r) return;
    if (window.CoachVoice) window.CoachVoice.stop();
    activeRoutine = r;
    stepIdx = 0;
    renderRoutines();
    runStep();
  }

  function renderRoutines() {
    const wrap = document.getElementById("cv31-routines");
    if (!wrap) return;
    wrap.innerHTML = allRoutines().map((r) => {
      const on = activeRoutine && activeRoutine.id === r.id;
      return `
        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:11px 13px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:14.5px;color:#111827;">${r.title} <span style="font-weight:500;color:#6b7280;font-size:12.5px;">• ${r.duration}</span></div>
            <div style="font-size:12.5px;color:#4b5563;margin-top:2px;line-height:1.35;">${r.desc}</div>
          </div>
          <button data-rid="${r.id}" style="background:${on ? "#dc2626" : "#ea580c"};color:#fff;border:none;border-radius:999px;padding:7px 16px;font-weight:700;font-size:13.5px;cursor:pointer;flex-shrink:0;">${on ? "Stop" : "Start"}</button>
        </div>
      `;
    }).join("");

    wrap.querySelectorAll("button[data-rid]").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-rid");
        if (activeRoutine && activeRoutine.id === id) stopRoutine(false);
        else {
          const found = allRoutines().find((x) => x.id === id);
          if (found) startRoutine(found);
        }
      };
    });
  }

  function buildCustomRoutine(prompt) {
    const p = prompt.toLowerCase();
    if (p.includes("pushup") || p.includes("push-up") || p.includes("push up")) {
      return {
        id: "c_" + Date.now(),
        title: "Guided Push-Ups (3D Demo)",
        duration: "2 min",
        desc: "Shoulder warm-up, real-time 3D push-ups & recovery breathing",
        steps: [
          { name: "Shoulder Warm-Up", secs: 35, anim: "arms", cam: "full", cue: "Step 1 of 3: Reach both arms smoothly overhead to warm up your shoulders and chest." },
          { name: "3D Push-Up Set", secs: 50, anim: "pushup", cam: "full", cue: "Step 2 of 3: Follow along on the mat. Keep your body straight, lower your chest slowly, and press back up for eight to ten reps." },
          { name: "Recovery Breaths", secs: 35, anim: "breathe", cam: "closeup", cue: "Step 3 of 3: Stand tall and take slow, steady recovery breaths." }
        ]
      };
    }
    if (p.includes("plank") || p.includes("core") || p.includes("abs")) {
      return {
        id: "c_" + Date.now(),
        title: "Guided Plank & Core Hold (3D Demo)",
        duration: "2 min",
        desc: "Side reaches, real-time 3D plank hold & deep breathing",
        steps: [
          { name: "Side Waist Reaches", secs: 35, anim: "side", cam: "full", cue: "Step 1 of 3: Reach left and right to warm up your core and waist." },
          { name: "3D Plank Hold", secs: 50, anim: "plank", cam: "full", cue: "Step 2 of 3: Hold a steady plank position on your forearms or hands with your core gently braced and breath smooth." },
          { name: "Recovery Breaths", secs: 35, anim: "breathe", cam: "closeup", cue: "Step 3 of 3: Stand tall and take slow, calming breaths." }
        ]
      };
    }
    if (p.includes("hip") || p.includes("back")) {
      return {
        id: "c_" + Date.now(),
        title: "Custom Hip Circles & Side Flow",
        duration: "2 min",
        desc: "Left & right reaches, real-time 3D hip circles & mini squats",
        steps: [
          { name: "Left & Right Reaches", secs: 40, anim: "side", cam: "full", cue: "Step 1 of 3: Reach gently left and right to lengthen your sides." },
          { name: "3D Hip Circles", secs: 45, anim: "hips", cam: "full", cue: "Step 2 of 3: Hands on hips, trace slow, smooth hip circles to ease lower back tension." },
          { name: "Gentle Mini Squats", secs: 35, anim: "squat", cam: "full", cue: "Step 3 of 3: Finish with easy, shallow mini squats." }
        ]
      };
    }
    return {
      id: "c_" + Date.now(),
      title: "Custom Left & Right + Full Body Flow",
      duration: "2 min",
      desc: "Centering breaths, left & right reaches & gentle mini squats",
      steps: [
        { name: "Centering Breaths", secs: 35, anim: "breathe", cam: "closeup", cue: "Step 1 of 3: Begin with slow, deep breaths in through your nose and out through your mouth." },
        { name: "Left & Right Reaches", secs: 45, anim: "side", cam: "full", cue: "Step 2 of 3: Reach overhead and lean gently to the left and right." },
        { name: "Gentle Mini Squats", secs: 40, anim: "squat", cam: "full", cue: "Step 3 of 3: Finish with comfortable mini squats at your own pace." }
      ]
    };
  }

  async function askGemini(prompt) {
    const key = (localStorage.getItem(API_KEY) || "").trim();
    if (!key) return null;
    for (const model of ["gemini-2.5-flash-lite", "gemini-2.5-flash"]) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `You are Coach Leanne, a warm wellness coach. Reply in 2 short, friendly spoken sentences.

User: ${prompt}` }] }]
          })
        });
        if (!res.ok) continue;
        const data = await res.json();
        const t = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (t && t.trim()) return { text: t.trim(), source: `Gemini (${model})` };
      } catch (_) {}
    }
    return null;
  }

  async function handleSend(raw) {
    const text = (raw || "").trim();
    if (!text) return;
    if (window.CoachVoice) window.CoachVoice.stop();
    const l = text.toLowerCase();
    const isWorkout = ["routine", "workout", "pushup", "push-up", "push up", "plank", "hip", "reach", "squat", "stretch", "exercise", "show me", "guide"].some((k) => l.includes(k));
    if (isWorkout) {
      const c = buildCustomRoutine(text);
      saveCustomRoutine(c);
      renderRoutines();
      startRoutine(c);
      return;
    }
    updateReply("Thinking...", "3D Coach");
    setCamera("closeup");
    const ai = await askGemini(text);
    if (ai) {
      updateReply(ai.text, ai.source);
      speak(ai.text);
      return;
    }
    const fallback = "I'm right here with you, Leanne. Tap any quick-start chip above if you'd like me to demonstrate push-ups, left and right reaches, planks, or hip circles in 3D!";
    updateReply(fallback, "Offline 3D Coach");
    speak(fallback);
  }

  function buildUi(modal) {
    if (!modal || modal.getAttribute("data-cv31") === "1") return;
    modal.setAttribute("data-cv31", "1");
    const closeBtn = Array.from(modal.querySelectorAll("button")).find((b) => ["×", "x"].includes((b.textContent || "").trim().toLowerCase()));

    modal.style.maxWidth = "680px";
    modal.style.width = "95vw";
    modal.style.margin = "8px auto";
    modal.style.borderRadius = "22px";
    modal.style.overflow = "hidden";
    modal.style.background = "#f9fafb";
    modal.style.boxShadow = "0 20px 50px rgba(0,0,0,0.35)";
    modal.style.display = "flex";
    modal.style.flexDirection = "column";
    modal.style.maxHeight = "93vh";

    const savedKey = localStorage.getItem(API_KEY) || "";

    modal.innerHTML = `
      <div style="background:linear-gradient(135deg,#f97316,#ea580c);color:#fff;padding:11px 15px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;">
        <div>
          <div style="font-weight:800;font-size:16.5px;line-height:1.2;">Leanne's 3D Wellness Coach</div>
          <div style="font-size:11.5px;opacity:0.92;">Real-Time 3D Movement & Voice Support</div>
        </div>
        <div style="display:flex;align-items:center;gap:7px;">
          <button id="cv31-tv-btn" style="background:#fff;color:#ea580c;border:none;border-radius:999px;padding:6px 13px;font-weight:700;font-size:12.5px;cursor:pointer;">TV View</button>
          <button id="cv31-close-btn" style="background:rgba(255,255,255,0.22);color:#fff;border:none;border-radius:999px;width:30px;height:30px;font-weight:700;font-size:16px;cursor:pointer;">×</button>
        </div>
      </div>

      <div id="cv31-scroll" style="overflow-y:auto;padding:11px;display:flex;flex-direction:column;gap:10px;flex:1;">
        <div id="cv31-stage" style="position:relative;width:100%;height:250px;background:#eef2f6;border-radius:16px;overflow:hidden;flex-shrink:0;">
          <div id="cv31-canvas-wrap" style="width:100%;height:100%;"></div>
          <div style="position:absolute;top:9px;left:9px;right:9px;display:flex;align-items:center;justify-content:space-between;gap:6px;pointer-events:none;">
            <span style="background:rgba(17,24,39,0.78);color:#fff;font-size:11.5px;font-weight:700;padding:4px 9px;border-radius:999px;white-space:nowrap;"><span style="color:#22c55e;">●</span> 3D LIVE</span>
            <span id="cv31-step-badge" style="display:none;background:rgba(17,24,39,0.86);color:#fff;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px;white-space:nowrap;"></span>
          </div>
          <div style="position:absolute;bottom:9px;left:50%;transform:translateX(-50%);display:flex;gap:5px;background:rgba(17,24,39,0.35);padding:4px;border-radius:999px;">
            <button id="cv31-cam-jacket" style="border:none;border-radius:999px;padding:5px 12px;font-weight:700;font-size:11.5px;cursor:pointer;">Jacket</button>
            <button id="cv31-cam-closeup" style="border:none;border-radius:999px;padding:5px 12px;font-weight:700;font-size:11.5px;cursor:pointer;">Close-Up</button>
            <button id="cv31-cam-full" style="border:none;border-radius:999px;padding:5px 12px;font-weight:700;font-size:11.5px;cursor:pointer;">Full Body</button>
          </div>
        </div>

        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:11px;display:flex;flex-direction:column;gap:8px;flex-shrink:0;">
          <div style="display:flex;gap:7px;align-items:center;">
            <input id="cv31-input" type="text" placeholder="Ask for push-ups, plank, hip circles..." style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:12px;padding:8px 11px;font-size:14px;outline:none;" />
            <button id="cv31-send-btn" style="background:#ea580c;color:#fff;border:none;border-radius:12px;padding:8px 14px;font-weight:700;font-size:14px;cursor:pointer;flex-shrink:0;">Send</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="cv31-chip" data-q="Guide me through pushups" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;">💪 3D Push-Ups</button>
            <button class="cv31-chip" data-q="Reach left and right stretch" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;">🙆 Left & Right Reach</button>
            <button class="cv31-chip" data-q="Slow hip circles" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;">🔄 3D Hip Circles</button>
            <button class="cv31-chip" data-q="Guide me through a plank" style="background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;border-radius:999px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;">🧘 3D Plank</button>
          </div>
          <div style="background:#f9fafb;border-radius:12px;padding:9px 11px;display:flex;align-items:flex-start;justify-content:space-between;gap:9px;">
            <div style="flex:1;min-width:0;">
              <div id="cv31-reply-text" style="font-size:13.5px;color:#1f2937;line-height:1.42;word-break:break-word;">${replyText}</div>
              <div id="cv31-reply-meta" style="font-size:11px;color:#6b7280;margin-top:4px;line-height:1.3;">3D Coach Ready</div>
            </div>
            <button id="cv31-speak-btn" style="background:#fff;border:1px solid #d1d5db;border-radius:999px;padding:6px 11px;font-size:12px;font-weight:700;color:#111827;cursor:pointer;flex-shrink:0;">🔊 Speak</button>
          </div>
        </div>

        <div style="font-size:11.5px;font-weight:800;letter-spacing:0.06em;color:#6b7280;text-transform:uppercase;padding:0 2px;">Guided 3D Movement Routines</div>
        <div id="cv31-routines" style="display:flex;flex-direction:column;gap:8px;"></div>

        <div style="background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:11px 13px;display:flex;flex-direction:column;gap:9px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-weight:700;font-size:14px;color:#111827;">Voice & AI Key Setup</span>
            <span style="font-size:11.5px;font-weight:700;color:#ea580c;">Instant English Ready</span>
          </div>
          <select id="cv31-voice-select" style="width:100%;border:1px solid #d1d5db;border-radius:10px;padding:8px 10px;font-size:13.5px;background:#fff;color:#111827;"></select>
          <div style="display:flex;gap:8px;">
            <input id="cv31-key-input" type="password" value="${savedKey}" placeholder="Optional Gemini API key..." style="flex:1;min-width:0;border:1px solid #d1d5db;border-radius:10px;padding:8px 10px;font-size:13.5px;" />
            <button id="cv31-key-save" style="background:#111827;color:#fff;border:none;border-radius:10px;padding:8px 15px;font-weight:700;font-size:13px;cursor:pointer;">Save</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("cv31-close-btn").onclick = () => {
      stopRoutine(true);
      if (window.CoachVoice) window.CoachVoice.stop();
      if (closeBtn) closeBtn.click();
      else modal.style.display = "none";
    };

    document.getElementById("cv31-tv-btn").onclick = () => {
      isTv = !isTv;
      document.getElementById("cv31-tv-btn").textContent = isTv ? "Exit TV" : "TV View";
      modal.style.maxWidth = isTv ? "96vw" : "680px";
      setCamera(camMode);
    };

    document.getElementById("cv31-cam-jacket").onclick = () => setCamera("jacket");
    document.getElementById("cv31-cam-closeup").onclick = () => setCamera("closeup");
    document.getElementById("cv31-cam-full").onclick = () => setCamera("full");

    const inEl = document.getElementById("cv31-input");
    document.getElementById("cv31-send-btn").onclick = () => {
      const v = inEl.value;
      inEl.value = "";
      handleSend(v);
    };
    inEl.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const v = inEl.value;
        inEl.value = "";
        handleSend(v);
      }
    };

    modal.querySelectorAll(".cv31-chip").forEach((c) => {
      c.onclick = () => handleSend(c.getAttribute("data-q") || "");
    });

    document.getElementById("cv31-speak-btn").onclick = () => speak(replyText);
    document.getElementById("cv31-key-save").onclick = () => {
      const v = document.getElementById("cv31-key-input").value.trim();
      localStorage.setItem(API_KEY, v);
      updateReply(v ? "API key saved!" : "API key cleared.", "Settings Saved");
    };

    if (window.CoachVoice && typeof window.CoachVoice.populateSelects === "function") {
      window.CoachVoice.populateSelects();
    }

    init3DStage(document.getElementById("cv31-canvas-wrap"));
    setCamera("full");
    renderRoutines();
    updateReply(replyText, "3D Coach Ready");
  }

  function scan() {
    for (const el of document.querySelectorAll("div, section")) {
      if (el.getAttribute("data-cv31") === "1") return;
      const t = el.textContent || "";
      if (t.includes("Leanne's Wellness Coach") && (t.includes("GUIDED MOVEMENT ROUTINES") || t.includes("Voice & AI Key Setup")) && el.offsetParent !== null && el.clientHeight > 300) {
        buildUi(el);
        return;
      }
    }
  }

  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(scan, 600);
  scan();
})();
