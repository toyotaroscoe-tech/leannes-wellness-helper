// coach.js — Gentle Coach & Movement Add-on for Leanne's Wellness Helper
// Features:
// 1. Live Talking Avatar (blinking, gentle breathing motion, real-time lip-sync mouth movement + equalizer)
// 2. Animated Exercise Demonstrations (step-by-step moving SVG coach figure for every movement)
// 3. TV Workout Mode (full-screen split-view layout built for casting to a living room TV)
// 4. Hybrid Voice Integration via window.FamilyVoice (with offline fallback)

(function () {
  'use strict';

  const ROUTINES = [
    {
      id: 'morning-wake',
      title: 'Morning Gentle Wake-Up',
      duration: '4 min',
      category: 'Mobility',
      tag: 'Low Impact • Seated or Standing',
      summary: 'Ease morning stiffness with slow neck rolls, shoulder openers, and deep ribcage breathing.',
      steps: [
        {
          name: 'Deep Ribcage Breath',
          seconds: 40,
          anim: 'breathe',
          cue: 'Sit or stand tall with soft shoulders. Inhale slowly through your nose for 4 seconds, feeling your ribs expand wide, then sigh out gently.',
          posture: 'Hands resting lightly on lower ribs • Shoulders relaxed down'
        },
        {
          name: 'Slow Neck Tilts',
          seconds: 45,
          anim: 'neck',
          cue: 'Gently tilt your right ear toward your right shoulder and hold for a slow breath. Roll chin across chest to the left side. Never force the range.',
          posture: 'Keep jaw unclenched • Move at 50% speed'
        },
        {
          name: 'Shoulder Rolls & Chest Open',
          seconds: 50,
          anim: 'shoulder',
          cue: 'Roll both shoulders up, back, and down five times. Then clasp your hands behind your back or rest them on your hips to open your collarbone.',
          posture: 'Heart lifted • Belly gently supported'
        },
        {
          name: 'Gentle Spine Twist',
          seconds: 50,
          anim: 'twist',
          cue: 'Place your right hand on your left knee or hip, sit tall, and rotate gently to the left for two slow breaths. Switch sides smoothly.',
          posture: 'Hips facing forward • Twist from mid-back'
        },
        {
          name: 'Ankle & Wrist Circles',
          seconds: 45,
          anim: 'circles',
          cue: 'Circle both wrists and one ankle slowly in each direction to wake up circulation before you start your day.',
          posture: 'Hold a chair or counter for balance if standing'
        }
      ]
    },
    {
      id: 'afternoon-reset',
      title: 'Afternoon Energy & Posture Reset',
      duration: '5 min',
      category: 'Energy',
      tag: 'Joint-Friendly • No Floor Work',
      summary: 'Shake off midday fatigue and screen tension without draining your battery.',
      steps: [
        {
          name: 'Wall or Counter Push-Away',
          seconds: 50,
          anim: 'wallpush',
          cue: 'Place palms on a wall or kitchen counter at chest height. Bend elbows slowly to lean in, then press back smoothly to wake up upper-body blood flow.',
          posture: 'Body in one straight line • Elbows angled slightly down'
        },
        {
          name: 'Seated or Standing March',
          seconds: 60,
          anim: 'march',
          cue: 'Lift one knee at a time at a comfortable, steady rhythm while swinging your arms naturally. Keep it light and energizing.',
          posture: 'Tall spine • Soft landing on each foot'
        },
        {
          name: 'Reach & Side Bend',
          seconds: 50,
          anim: 'sidebend',
          cue: 'Reach your right arm up and gently arc over to the left, lengthening your side waist. Inhale back to center and switch sides.',
          posture: 'Both feet planted evenly • Keep chest open'
        },
        {
          name: 'Calf Raises with Support',
          seconds: 50,
          anim: 'calfraise',
          cue: 'Rest fingertips on a counter or chair back. Rise slowly onto the balls of your feet for 2 seconds, then lower your heels with control.',
          posture: 'Ankles straight • Smooth up-and-down tempo'
        },
        {
          name: 'Resetting Exhale',
          seconds: 40,
          anim: 'breathe',
          cue: 'Drop your shoulders away from your ears. Inhale for 4 counts, exhale for 6 counts, and notice your energy feeling steadier.',
          posture: 'Relaxed face and hands'
        }
      ]
    },
    {
      id: 'evening-unwind',
      title: 'Evening Calm & Sleep Wind-Down',
      duration: '5 min',
      category: 'Relaxation',
      tag: 'Bedtime Ready • Nervous System Reset',
      summary: 'Release the day from your hips, lower back, and nervous system before sleep.',
      steps: [
        {
          name: '4-7-8 Calming Breath',
          seconds: 60,
          anim: 'breathe',
          cue: 'Inhale quietly through your nose for 4 seconds, pause softly for 4 to 7 seconds, and exhale through pursed lips for 8 slow seconds.',
          posture: 'Dim lights if possible • Let belly soften'
        },
        {
          name: 'Seated Cat-Cow',
          seconds: 60,
          anim: 'catcow',
          cue: 'Hands on knees. Inhale as you arch your chest forward and lift your gaze slightly; exhale as you round your upper back and tuck your chin.',
          posture: 'Move like a slow wave with every breath'
        },
        {
          name: 'Figure-Four Hip Release',
          seconds: 60,
          anim: 'hiprelease',
          cue: 'Seated in a chair, rest your right ankle across your left knee (or cross at the ankles) and hinge forward just until you feel a gentle hip stretch. Switch halfway.',
          posture: 'Foot flexed gently • No sharp pinching'
        },
        {
          name: 'Forward Fold Ragdoll',
          seconds: 50,
          anim: 'ragdoll',
          cue: 'Seated with feet wide, drape your torso forward over your thighs and let your head, neck, and arms hang heavy.',
          posture: 'Support elbows on knees if that feels better'
        },
        {
          name: 'Gratitude & Stillness',
          seconds: 40,
          anim: 'breathe',
          cue: 'Rest one hand on your heart and one on your belly. Whisper one thing your body carried you through today, and let your whole weight settle.',
          posture: 'Eyes closed or soft gaze downward'
        }
      ]
    },
    {
      id: 'flare-relief',
      title: 'Low-Spoon Flare & Ache Relief',
      duration: '3 min',
      category: 'Gentle Care',
      tag: 'Ultra-Gentle • Chair or Bed',
      summary: 'Zero-strain micro-movements designed for heavy, tired, or flared-up days.',
      steps: [
        {
          name: 'Warm Palm Eye & Jaw Rest',
          seconds: 45,
          anim: 'breathe',
          cue: 'Rub your palms together until warm, cup them lightly over closed eyes, and let your jaw drop slightly loose while breathing slowly.',
          posture: 'Zero effort • Let elbows rest on a pillow or table'
        },
        {
          name: 'Micro Shoulder & Scapula Glide',
          seconds: 45,
          anim: 'shoulder',
          cue: 'Gently slide your shoulder blades together by half an inch, then release. Tiny, painless movement brings fresh warmth without fatigue.',
          posture: 'Keep range small and comfortable'
        },
        {
          name: 'Slow Hand & Finger Openers',
          seconds: 45,
          anim: 'circles',
          cue: 'Open your fingers wide like a starfish for 3 seconds, then curl into a soft, loose fist. Repeat slowly to ease hand stiffness.',
          posture: 'Wrists supported on lap or pillow'
        },
        {
          name: 'Long Exhale Cooldown',
          seconds: 45,
          anim: 'breathe',
          cue: 'You showed up for yourself today, and that is enough. Take three unhurried breaths with long, quiet exhales.',
          posture: 'Fully supported back and neck'
        }
      ]
    }
  ];

  let state = {
    open: false,
    tab: 'routines', // 'routines' | 'active'
    tvMode: false,
    routine: ROUTINES[0],
    stepIdx: 0,
    remaining: ROUTINES[0].steps[0].seconds,
    running: false,
    timerId: null,
    voiceEnabled: localStorage.getItem('leanne_coach_voice_on') !== 'false',
    speaking: false,
    mouthOpen: 0,
    mouthTimerId: null
  };

  function injectStyles() {
    if (document.getElementById('gentle-coach-styles')) return;
    const style = document.createElement('style');
    style.id = 'gentle-coach-styles';
    style.textContent = `
      /* Floating Launcher */
      .gc-fab {
        position: fixed;
        right: 16px;
        bottom: 18px;
        z-index: 900;
        display: flex;
        align-items: center;
        gap: 10px;
        background: linear-gradient(135deg, #F37021 0%, #D95B10 100%);
        color: #FFFFFF;
        border: 2px solid #FFFFFF;
        border-radius: 999px;
        padding: 7px 16px 7px 8px;
        box-shadow: 0 8px 24px rgba(243, 112, 33, 0.38);
        font-family: inherit;
        font-weight: 800;
        font-size: 0.92rem;
        cursor: pointer;
        transition: transform 0.14s ease;
      }
      .gc-fab:active { transform: scale(0.96); }
      .gc-fab-avatar {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid #78BE20;
        background: #FFF;
      }

      /* Backdrop & Drawer */
      .gc-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(18, 22, 20, 0.62);
        z-index: 950;
        display: none;
        align-items: flex-end;
        justify-content: center;
        backdrop-filter: blur(3px);
      }
      .gc-backdrop.open { display: flex; }

      .gc-sheet {
        width: 100%;
        max-width: 540px;
        max-height: 92vh;
        background: #F6F5F0;
        border-radius: 24px 24px 0 0;
        overflow-y: auto;
        box-shadow: 0 -10px 35px rgba(0,0,0,0.25);
        display: flex;
        flex-direction: column;
        transition: all 0.2s ease;
      }

      /* TV Workout Mode — Full-screen widescreen layout for casting to TV */
      .gc-backdrop.tv-mode {
        align-items: stretch;
        background: #121614;
      }
      .gc-backdrop.tv-mode .gc-sheet {
        max-width: 100%;
        width: 100%;
        height: 100vh;
        max-height: 100vh;
        border-radius: 0;
        background: #161B18;
        color: #F8FAF9;
      }

      /* Header */
      .gc-header {
        background: linear-gradient(135deg, #F37021 0%, #E06114 100%);
        color: #FFFFFF;
        padding: 14px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 4px solid #78BE20;
        position: sticky;
        top: 0;
        z-index: 10;
      }
      .gc-header-left {
        display: flex;
        align-items: center;
        gap: 11px;
      }
      .gc-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .gc-pill-btn {
        background: rgba(255,255,255,0.2);
        border: 1px solid rgba(255,255,255,0.45);
        color: #FFFFFF;
        border-radius: 999px;
        padding: 6px 12px;
        font-size: 0.8rem;
        font-weight: 700;
        cursor: pointer;
      }
      .gc-pill-btn.active {
        background: #78BE20;
        border-color: #FFFFFF;
        color: #161B18;
      }
      .gc-close-btn {
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: none;
        background: rgba(0,0,0,0.22);
        color: #FFFFFF;
        font-size: 1.15rem;
        font-weight: 700;
        cursor: pointer;
      }

      /* Animated Talking Coach Portrait */
      .gc-avatar-stage {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        flex-shrink: 0;
      }
      .gc-avatar-stage.sm { width: 48px; height: 48px; }
      .gc-avatar-stage.lg { width: 118px; height: 118px; }
      .gc-backdrop.tv-mode .gc-avatar-stage.lg { width: 170px; height: 170px; }

      .gc-avatar-ring {
        position: absolute;
        inset: -4px;
        border-radius: 50%;
        border: 3px solid #78BE20;
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }
      .gc-avatar-stage.speaking .gc-avatar-ring {
        border-color: #A3E635;
        box-shadow: 0 0 0 6px rgba(120, 190, 32, 0.28);
        animation: gcPulseRing 1s infinite ease-in-out;
      }
      .gc-avatar-wrap {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        position: relative;
        background: #FFF;
        animation: gcCoachBreathe 4.2s infinite ease-in-out;
      }
      .gc-avatar-stage.speaking .gc-avatar-wrap {
        animation: gcCoachTalkBob 0.55s infinite ease-in-out;
      }
      .gc-avatar-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      /* Interactive Facial Overlay (Blinking + Lip-Sync Mouth Overlay) */
      .gc-face-overlay {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      .gc-eyelid {
        fill: #E7B392;
        opacity: 0;
        animation: gcBlink 5.4s infinite;
      }
      .gc-mouth-group {
        transform-origin: 50% 63.5%;
        transition: transform 0.06s linear;
      }
      .gc-eq-badge {
        position: absolute;
        bottom: -6px;
        left: 50%;
        transform: translateX(-50%);
        background: #1F2421;
        color: #FFFFFF;
        border: 1.5px solid #78BE20;
        border-radius: 999px;
        padding: 2px 9px;
        font-size: 0.7rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 4px;
        white-space: nowrap;
      }
      .gc-eq-bars {
        display: inline-flex;
        align-items: flex-end;
        gap: 2px;
        height: 10px;
      }
      .gc-eq-bars span {
        width: 2.5px;
        height: 3px;
        background: #78BE20;
        border-radius: 2px;
      }
      .gc-avatar-stage.speaking .gc-eq-bars span:nth-child(1) { animation: gcEq 0.45s infinite alternate; }
      .gc-avatar-stage.speaking .gc-eq-bars span:nth-child(2) { animation: gcEq 0.32s 0.1s infinite alternate; }
      .gc-avatar-stage.speaking .gc-eq-bars span:nth-child(3) { animation: gcEq 0.4s 0.2s infinite alternate; }

      @keyframes gcPulseRing {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.05); }
      }
      @keyframes gcCoachBreathe {
        0%, 100% { transform: translateY(0) scale(1); }
        50% { transform: translateY(-1.5px) scale(1.015); }
      }
      @keyframes gcCoachTalkBob {
        0%, 100% { transform: translateY(0) rotate(0deg); }
        50% { transform: translateY(-2px) rotate(0.6deg); }
      }
      @keyframes gcBlink {
        0%, 92%, 100% { opacity: 0; }
        94%, 97% { opacity: 0.88; }
      }
      @keyframes gcEq {
        0% { height: 3px; }
        100% { height: 10px; }
      }

      /* Body & Cards */
      .gc-body {
        padding: 16px;
        flex: 1;
      }
      .gc-tabs {
        display: flex;
        gap: 8px;
        margin-bottom: 14px;
      }
      .gc-tab {
        flex: 1;
        padding: 10px;
        border-radius: 12px;
        border: 1.5px solid #E5E3DC;
        background: #FFFFFF;
        font-weight: 700;
        font-size: 0.9rem;
        color: #1F2421;
        cursor: pointer;
      }
      .gc-tab.active {
        background: #FFF0E6;
        border-color: #F37021;
        color: #D95B10;
      }
      .gc-routine-card {
        background: #FFFFFF;
        border: 1px solid #E5E3DC;
        border-radius: 16px;
        padding: 14px;
        margin-bottom: 12px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.04);
      }
      .gc-routine-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 6px;
      }
      .gc-badge {
        display: inline-block;
        background: #EEF7E1;
        color: #46780C;
        font-size: 0.74rem;
        font-weight: 700;
        padding: 3px 9px;
        border-radius: 999px;
      }
      .gc-start-btn {
        width: 100%;
        margin-top: 10px;
        padding: 11px;
        border: none;
        border-radius: 12px;
        background: #78BE20;
        color: #FFFFFF;
        font-weight: 800;
        font-size: 0.95rem;
        cursor: pointer;
      }

      /* Active Workout Stage */
      .gc-active-grid {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .gc-backdrop.tv-mode .gc-active-grid {
        display: grid;
        grid-template-columns: 1.15fr 1fr;
        gap: 24px;
        max-width: 1280px;
        margin: 0 auto;
        align-items: center;
        height: calc(100vh - 105px);
      }

      .gc-demo-box {
        background: #FFFFFF;
        border: 1px solid #E5E3DC;
        border-radius: 20px;
        padding: 14px;
        text-align: center;
      }
      .gc-backdrop.tv-mode .gc-demo-box {
        background: #222925;
        border-color: #343E38;
        padding: 24px;
      }
      .gc-demo-stage {
        width: 100%;
        height: 185px;
        background: radial-gradient(circle at 50% 85%, #EEF7E1 0%, #F9F8F4 72%);
        border-radius: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
        overflow: hidden;
        margin-bottom: 8px;
      }
      .gc-backdrop.tv-mode .gc-demo-stage {
        height: 360px;
        background: radial-gradient(circle at 50% 85%, #2C3A29 0%, #1B211E 75%);
      }
      .gc-demo-label {
        position: absolute;
        top: 10px;
        left: 10px;
        background: rgba(31, 36, 33, 0.78);
        color: #FFFFFF;
        font-size: 0.72rem;
        font-weight: 700;
        padding: 3px 9px;
        border-radius: 999px;
      }
      .gc-posture-tip {
        font-size: 0.82rem;
        font-weight: 600;
        color: #46780C;
      }
      .gc-backdrop.tv-mode .gc-posture-tip {
        color: #A3E635;
        font-size: 1.05rem;
      }

      .gc-coach-panel {
        background: #FFFFFF;
        border: 1px solid #E5E3DC;
        border-radius: 20px;
        padding: 16px;
        text-align: center;
      }
      .gc-backdrop.tv-mode .gc-coach-panel {
        background: #222925;
        border-color: #343E38;
        padding: 26px;
      }
      .gc-step-title {
        font-size: 1.18rem;
        font-weight: 800;
        margin: 8px 0 4px;
      }
      .gc-backdrop.tv-mode .gc-step-title {
        font-size: 1.85rem;
      }
      .gc-timer-num {
        font-size: 2.35rem;
        font-weight: 900;
        color: #F37021;
        font-variant-numeric: tabular-nums;
        margin: 4px 0 8px;
      }
      .gc-backdrop.tv-mode .gc-timer-num {
        font-size: 3.4rem;
      }
      .gc-cue-text {
        font-size: 0.94rem;
        line-height: 1.48;
        color: #333A36;
        margin-bottom: 14px;
      }
      .gc-backdrop.tv-mode .gc-cue-text {
        color: #E5ECE8;
        font-size: 1.25rem;
      }
      .gc-controls {
        display: grid;
        grid-template-columns: 1fr 1.3fr 1fr;
        gap: 8px;
        margin-bottom: 10px;
      }
      .gc-ctrl-btn {
        padding: 11px 8px;
        border-radius: 12px;
        border: 1.5px solid #E5E3DC;
        background: #F6F5F0;
        color: #1F2421;
        font-weight: 700;
        font-size: 0.88rem;
        cursor: pointer;
      }
      .gc-ctrl-btn.primary {
        background: #F37021;
        border-color: #F37021;
        color: #FFFFFF;
      }
      .gc-replay-btn {
        width: 100%;
        padding: 10px;
        border-radius: 12px;
        border: 1.5px solid #78BE20;
        background: #EEF7E1;
        color: #365E09;
        font-weight: 700;
        font-size: 0.88rem;
        cursor: pointer;
      }

      /* Exercise Demo Figure Animations */
      .fig-torso { transform-origin: 100px 115px; }
      .fig-head { transform-origin: 100px 58px; }
      .fig-arm-l { transform-origin: 84px 72px; }
      .fig-arm-r { transform-origin: 116px 72px; }
      .fig-leg-l { transform-origin: 90px 116px; }
      .fig-leg-r { transform-origin: 110px 116px; }
      .fig-breath-ring { transform-origin: 100px 85px; }

      .anim-breathe .fig-breath-ring { animation: demoBreatheRing 5s infinite ease-in-out; }
      .anim-breathe .fig-torso { animation: demoBreatheTorso 5s infinite ease-in-out; }
      .anim-neck .fig-head { animation: demoNeckTilt 4.5s infinite ease-in-out; }
      .anim-shoulder .fig-arm-l { animation: demoShoulderL 3.2s infinite ease-in-out; }
      .anim-shoulder .fig-arm-r { animation: demoShoulderR 3.2s infinite ease-in-out; }
      .anim-twist .fig-torso { animation: demoTwist 4.4s infinite ease-in-out; }
      .anim-circles .fig-arm-r { animation: demoCircleArm 2.4s infinite linear; }
      .anim-circles .fig-leg-r { animation: demoCircleLeg 2.4s infinite linear; }
      .anim-wallpush .fig-torso { animation: demoWallPush 3.4s infinite ease-in-out; }
      .anim-march .fig-leg-l { animation: demoMarchL 1.8s infinite ease-in-out; }
      .anim-march .fig-leg-r { animation: demoMarchR 1.8s infinite ease-in-out; }
      .anim-march .fig-arm-l { animation: demoMarchR 1.8s infinite ease-in-out; }
      .anim-march .fig-arm-r { animation: demoMarchL 1.8s infinite ease-in-out; }
      .anim-sidebend .fig-torso { animation: demoSideBend 4.5s infinite ease-in-out; }
      .anim-sidebend .fig-arm-r { animation: demoSideBendArm 4.5s infinite ease-in-out; }
      .anim-calfraise .fig-body-all { animation: demoCalfRaise 3s infinite ease-in-out; }
      .anim-catcow .fig-torso { animation: demoCatCow 4.2s infinite ease-in-out; }
      .anim-hiprelease .fig-torso { animation: demoHipLean 4.5s infinite ease-in-out; }
      .anim-ragdoll .fig-torso { animation: demoRagdoll 5s infinite ease-in-out; }

      @keyframes demoBreatheRing {
        0%, 100% { transform: scale(0.75); opacity: 0.35; }
        50% { transform: scale(1.25); opacity: 0.85; }
      }
      @keyframes demoBreatheTorso {
        0%, 100% { transform: scaleY(1); }
        50% { transform: scaleY(1.05); }
      }
      @keyframes demoNeckTilt {
        0%, 100% { transform: rotate(0deg); }
        30% { transform: rotate(22deg); }
        70% { transform: rotate(-22deg); }
      }
      @keyframes demoShoulderL {
        0%, 100% { transform: rotate(8deg); }
        50% { transform: rotate(38deg) translateY(-4px); }
      }
      @keyframes demoShoulderR {
        0%, 100% { transform: rotate(-8deg); }
        50% { transform: rotate(-38deg) translateY(-4px); }
      }
      @keyframes demoTwist {
        0%, 100% { transform: scaleX(1) skewX(0deg); }
        30% { transform: scaleX(0.86) skewX(10deg); }
        70% { transform: scaleX(0.86) skewX(-10deg); }
      }
      @keyframes demoCircleArm {
        0% { transform: rotate(-25deg); }
        50% { transform: rotate(-55deg); }
        100% { transform: rotate(-25deg); }
      }
      @keyframes demoCircleLeg {
        0% { transform: rotate(0deg); }
        50% { transform: rotate(-16deg); }
        100% { transform: rotate(0deg); }
      }
      @keyframes demoWallPush {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(15deg); }
      }
      @keyframes demoMarchL {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(-26deg) translateY(-6px); }
      }
      @keyframes demoMarchR {
        0%, 100% { transform: rotate(-26deg) translateY(-6px); }
        50% { transform: rotate(0deg); }
      }
      @keyframes demoSideBend {
        0%, 100% { transform: rotate(0deg); }
        30% { transform: rotate(-18deg); }
        70% { transform: rotate(18deg); }
      }
      @keyframes demoSideBendArm {
        0%, 100% { transform: rotate(-15deg); }
        30% { transform: rotate(-145deg); }
        70% { transform: rotate(-15deg); }
      }
      @keyframes demoCalfRaise {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-14px); }
      }
      @keyframes demoCatCow {
        0%, 100% { transform: skewX(0deg); }
        30% { transform: skewX(-12deg) translateY(-2px); }
        70% { transform: skewX(14deg) translateY(3px); }
      }
      @keyframes demoHipLean {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(18deg); }
      }
      @keyframes demoRagdoll {
        0%, 100% { transform: rotate(26deg); }
        50% { transform: rotate(38deg); }
      }
    `;
    document.head.appendChild(style);
  }

  function renderAvatarHTML(sizeClass) {
    const isSpeaking = state.speaking;
    const mouthScaleY = isSpeaking ? (0.35 + state.mouthOpen * 1.15).toFixed(2) : '0.18';
    return `
      <div class="gc-avatar-stage ${sizeClass} ${isSpeaking ? 'speaking' : ''}">
        <div class="gc-avatar-ring"></div>
        <div class="gc-avatar-wrap">
          <img class="gc-avatar-img" src="./coach-avatar.png" alt="Coach" onerror="this.style.display='none'" />
          <svg class="gc-face-overlay" viewBox="0 0 100 100" aria-hidden="true">
            <!-- Natural Eyelid Blink Overlay -->
            <ellipse class="gc-eyelid" cx="43.5" cy="46.5" rx="4.2" ry="2.6" />
            <ellipse class="gc-eyelid" cx="56.5" cy="46.5" rx="4.2" ry="2.6" />
            <!-- Lip-Sync Mouth Overlay -->
            <g class="gc-mouth-group" style="transform: scaleY(${mouthScaleY});">
              <ellipse cx="50" cy="63.5" rx="4.6" ry="2.4" fill="#8C362C" opacity="${isSpeaking ? '0.72' : '0'}" />
              <ellipse cx="50" cy="64.2" rx="3.1" ry="1.2" fill="#E68A7E" opacity="${isSpeaking ? '0.65' : '0'}" />
            </g>
          </svg>
        </div>
        ${
          sizeClass === 'lg'
            ? `<div class="gc-eq-badge">
                <span class="gc-eq-bars"><span></span><span></span><span></span></span>
                <span>${isSpeaking ? 'Speaking…' : 'Ready'}</span>
              </div>`
            : ''
        }
      </div>
    `;
  }

  function renderExerciseDemoSVG(animType) {
    const showWall = animType === 'wallpush';
    const showChair = animType === 'hiprelease' || animType === 'catcow' || animType === 'ragdoll';
    const crossLeg = animType === 'hiprelease';
    return `
      <svg class="anim-${animType || 'breathe'}" width="100%" height="100%" viewBox="0 0 200 175" aria-label="Movement demonstration">
        <!-- Floor Line -->
        <line x1="25" y1="158" x2="175" y2="158" stroke="#CBD5C0" stroke-width="3" stroke-linecap="round" />

        ${
          showWall
            ? `<rect x="148" y="24" width="10" height="134" rx="4" fill="#D95B10" opacity="0.35" />`
            : ''
        }
        ${
          showChair
            ? `<path d="M68 118 H108 V158 M72 118 V158 M72 78 V118" stroke="#8C6D53" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.55" />`
            : ''
        }

        <!-- Breathing Aura Ring -->
        <circle class="fig-breath-ring" cx="100" cy="84" r="34" fill="none" stroke="#78BE20" stroke-width="3" stroke-dasharray="6 5" />

        <g class="fig-body-all">
          <!-- Legs -->
          <g class="fig-leg-l">
            <path d="${showChair ? 'M92 116 L116 116 L116 155' : 'M92 116 L86 155'}" stroke="#1F2421" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          </g>
          <g class="fig-leg-r">
            <path d="${
              crossLeg
                ? 'M102 116 L122 112 L106 124'
                : showChair
                ? 'M100 116 L122 116 L122 155'
                : 'M108 116 L114 155'
            }" stroke="#38423B" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none" />
          </g>

          <!-- Torso & Arms & Head -->
          <g class="fig-torso">
            <!-- Jacket / Torso in Signature Orange & Lime -->
            <rect x="86" y="68" width="28" height="50" rx="13" fill="#F37021" />
            <line x1="100" y1="71" x2="100" y2="115" stroke="#78BE20" stroke-width="3" />

            <!-- Left Arm -->
            <g class="fig-arm-l">
              <path d="${
                showWall
                  ? 'M88 76 L124 78 L148 76'
                  : showChair
                  ? 'M88 76 L108 98 L118 112'
                  : 'M88 76 L72 104'
              }" stroke="#F37021" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none" />
              <circle cx="${showWall ? '148' : showChair ? '118' : '72'}" cy="${
                showWall ? '76' : showChair ? '112' : '104'
              }" r="4.5" fill="#E7B392" />
            </g>

            <!-- Right Arm -->
            <g class="fig-arm-r">
              <path d="${
                showWall
                  ? 'M112 76 L132 82 L148 80'
                  : animType === 'sidebend'
                  ? 'M112 76 L126 42'
                  : 'M112 76 L128 104'
              }" stroke="#D95B10" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none" />
              <circle cx="${showWall ? '148' : animType === 'sidebend' ? '126' : '128'}" cy="${
                showWall ? '80' : animType === 'sidebend' ? '42' : '104'
              }" r="4.5" fill="#E7B392" />
            </g>

            <!-- Head -->
            <g class="fig-head">
              <circle cx="100" cy="48" r="14" fill="#E7B392" />
              <!-- Blonde Ponytail & Visor Accent -->
              <path d="M86 46 C86 35, 114 35, 114 46" fill="#E8C97A" />
              <circle cx="85" cy="43" r="5" fill="#E8C97A" />
              <path d="M88 42 H113" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" />
            </g>
          </g>
        </g>
      </svg>
    `;
  }

  function startMouthMotion() {
    stopMouthMotion();
    state.mouthTimerId = setInterval(() => {
      if (!state.speaking) {
        state.mouthOpen = 0;
        updateAvatarDOM();
        return;
      }
      // Natural syllabic cadence between 0.15 and 0.95
      state.mouthOpen = 0.15 + Math.random() * 0.8;
      updateAvatarDOM();
    }, 95);
  }

  function stopMouthMotion() {
    if (state.mouthTimerId) {
      clearInterval(state.mouthTimerId);
      state.mouthTimerId = null;
    }
    state.mouthOpen = 0;
    updateAvatarDOM();
  }

  function updateAvatarDOM() {
    document.querySelectorAll('.gc-avatar-stage').forEach((stage) => {
      stage.classList.toggle('speaking', state.speaking);
      const mouth = stage.querySelector('.gc-mouth-group');
      const ellipses = stage.querySelectorAll('.gc-mouth-group ellipse');
      if (mouth) {
        const scaleY = state.speaking ? (0.35 + state.mouthOpen * 1.15).toFixed(2) : '0.18';
        mouth.style.transform = `scaleY(${scaleY})`;
      }
      ellipses.forEach((el, idx) => {
        el.setAttribute('opacity', state.speaking ? (idx === 0 ? '0.72' : '0.65') : '0');
      });
    });
    const eqText = document.querySelector('.gc-eq-badge span:last-child');
    if (eqText) {
      eqText.textContent = state.speaking ? 'Speaking…' : 'Ready';
    }
  }

  function getSavedApiKey() {
    const keys = ['gemini_api_key', 'GEMINI_API_KEY', 'wellness_gemini_key', 'apiKey', 'google_api_key'];
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v && v.trim().startsWith('AIza')) return v.trim();
    }
    return '';
  }

  function speakText(text) {
    if (!state.voiceEnabled || !text) return;
    const apiKey = getSavedApiKey();

    if (window.FamilyVoice && typeof window.FamilyVoice.speak === 'function') {
      window.FamilyVoice.speak(text, { apiKey });
      return;
    }

    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = 0.95;
        u.onstart = () => {
          state.speaking = true;
          startMouthMotion();
        };
        u.onend = u.onerror = () => {
          state.speaking = false;
          stopMouthMotion();
        };
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  }

  function stopSpeech() {
    if (window.FamilyVoice && typeof window.FamilyVoice.stop === 'function') {
      window.FamilyVoice.stop();
    } else if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {}
    }
    state.speaking = false;
    stopMouthMotion();
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function startRoutine(routineId) {
    const found = ROUTINES.find((r) => r.id === routineId) || ROUTINES[0];
    state.routine = found;
    state.stepIdx = 0;
    state.remaining = found.steps[0].seconds;
    state.tab = 'active';
    state.running = true;
    renderDrawer();
    startTimerLoop();
    const step = found.steps[0];
    speakText(`${found.title}. Step 1: ${step.name}. ${step.cue}`);
  }

  function startTimerLoop() {
    clearInterval(state.timerId);
    state.timerId = setInterval(() => {
      if (!state.running || !state.open || state.tab !== 'active') return;
      if (state.remaining > 1) {
        state.remaining--;
        const tEl = document.getElementById('gc-timer-display');
        if (tEl) tEl.textContent = formatTime(state.remaining);
      } else {
        nextStep(true);
      }
    }, 1000);
  }

  function togglePause() {
    state.running = !state.running;
    if (!state.running) {
      stopSpeech();
    } else {
      const step = state.routine.steps[state.stepIdx];
      speakText(`Resuming ${step.name}. ${step.cue}`);
    }
    renderDrawer();
  }

  function prevStep() {
    if (state.stepIdx > 0) {
      state.stepIdx--;
    }
    const step = state.routine.steps[state.stepIdx];
    state.remaining = step.seconds;
    state.running = true;
    renderDrawer();
    speakText(`Step ${state.stepIdx + 1}: ${step.name}. ${step.cue}`);
  }

  function nextStep(autoAdvance) {
    if (state.stepIdx < state.routine.steps.length - 1) {
      state.stepIdx++;
      const step = state.routine.steps[state.stepIdx];
      state.remaining = step.seconds;
      state.running = true;
      renderDrawer();
      speakText(`Next up: ${step.name}. ${step.cue}`);
    } else {
      state.running = false;
      clearInterval(state.timerId);
      renderDrawer();
      if (autoAdvance) {
        speakText(`Wonderful job finishing ${state.routine.title}. Take a slow breath and enjoy how your body feels.`);
      }
    }
  }

  function replayCurrentStep() {
    const step = state.routine.steps[state.stepIdx];
    speakText(`${step.name}. ${step.cue}`);
  }

  function toggleTvMode() {
    state.tvMode = !state.tvMode;
    renderDrawer();
  }

  function renderDrawer() {
    const backdrop = document.getElementById('gc-backdrop');
    if (!backdrop) return;
    backdrop.classList.toggle('open', state.open);
    backdrop.classList.toggle('tv-mode', state.tvMode);

    const sheet = document.getElementById('gc-sheet');
    if (!sheet) return;

    const step = state.routine.steps[state.stepIdx];
    const isFinished =
      state.tab === 'active' &&
      !state.running &&
      state.stepIdx === state.routine.steps.length - 1 &&
      state.remaining <= 1;

    sheet.innerHTML = `
      <div class="gc-header">
        <div class="gc-header-left">
          ${renderAvatarHTML('sm')}
          <div>
            <div style="font-weight:800;font-size:1.02rem;line-height:1.15;">Gentle Coach &amp; Movement</div>
            <div style="font-size:0.76rem;opacity:0.92;">One More Chance • ${state.tvMode ? 'TV Widescreen View' : 'Phone & TV Ready'}</div>
          </div>
        </div>
        <div class="gc-header-actions">
          <button type="button" class="gc-pill-btn ${state.tvMode ? 'active' : ''}" id="gc-tv-toggle" title="Switch to full-screen TV Workout View">
            📺 ${state.tvMode ? 'Exit TV' : 'TV View'}
          </button>
          <button type="button" class="gc-close-btn" id="gc-close-btn" aria-label="Close">✕</button>
        </div>
      </div>

      <div class="gc-body">
        ${
          state.tvMode
            ? ''
            : `<div class="gc-tabs">
                <button type="button" class="gc-tab ${state.tab === 'routines' ? 'active' : ''}" id="gc-tab-routines">🌿 Routines &amp; Voice</button>
                <button type="button" class="gc-tab ${state.tab === 'active' ? 'active' : ''}" id="gc-tab-active">▶ Guided Coach</button>
              </div>`
        }

        ${
          state.tab === 'routines' && !state.tvMode
            ? `
              <div style="margin-bottom:14px;">
                ${ROUTINES.map(
                  (r) => `
                  <div class="gc-routine-card">
                    <div class="gc-routine-top">
                      <div>
                        <div style="font-weight:800;font-size:1rem;color:#1F2421;">${r.title}</div>
                        <div style="font-size:0.78rem;color:#666B68;margin-top:2px;">${r.tag}</div>
                      </div>
                      <span class="gc-badge">${r.duration}</span>
                    </div>
                    <div style="font-size:0.86rem;color:#444A47;line-height:1.4;">${r.summary}</div>
                    <button type="button" class="gc-start-btn" data-start-routine="${r.id}">
                      ▶ Start with Animated Coach
                    </button>
                  </div>
                `
                ).join('')}
              </div>

              <div class="gc-routine-card">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                  <strong style="font-size:0.95rem;">🔊 Coach Voice Guidance</strong>
                  <label style="display:flex;align-items:center;gap:6px;font-size:0.85rem;font-weight:700;cursor:pointer;">
                    <input type="checkbox" id="gc-voice-toggle" ${state.voiceEnabled ? 'checked' : ''} />
                    <span>Read steps aloud</span>
                  </label>
                </div>
                <div id="gc-voice-picker-slot"></div>
              </div>
            `
            : `
              <div class="gc-active-grid">
                <!-- Left / Top: Animated Exercise Demonstration -->
                <div class="gc-demo-box">
                  <div class="gc-demo-stage">
                    <span class="gc-demo-label">LIVE MOVE DEMO • STEP ${state.stepIdx + 1} OF ${state.routine.steps.length}</span>
                    ${renderExerciseDemoSVG(step.anim)}
                  </div>
                  <div class="gc-posture-tip">✓ Form Focus: ${step.posture}</div>
                </div>

                <!-- Right / Bottom: Talking Coach Portrait + Timer + Cues -->
                <div class="gc-coach-panel">
                  ${renderAvatarHTML('lg')}
                  <div style="font-size:0.78rem;font-weight:700;color:#78BE20;margin-top:10px;text-transform:uppercase;letter-spacing:0.04em;">
                    ${state.routine.title}
                  </div>
                  <div class="gc-step-title">${isFinished ? 'Routine Complete!' : step.name}</div>
                  <div class="gc-timer-num" id="gc-timer-display">${isFinished ? '0:00' : formatTime(state.remaining)}</div>
                  <div class="gc-cue-text">${step.cue}</div>

                  <div class="gc-controls">
                    <button type="button" class="gc-ctrl-btn" id="gc-prev-btn" ${state.stepIdx === 0 ? 'disabled' : ''}>⏮ Prev</button>
                    <button type="button" class="gc-ctrl-btn primary" id="gc-pause-btn">${state.running ? '⏸ Pause' : '▶ Resume'}</button>
                    <button type="button" class="gc-ctrl-btn" id="gc-next-btn">Next ⏭</button>
                  </div>

                  <button type="button" class="gc-replay-btn" id="gc-replay-btn">
                    🔊 Hear Coach Explain Move Again
                  </button>
                </div>
              </div>
            `
        }
      </div>
    `;

    // Bind events
    const closeBtn = document.getElementById('gc-close-btn');
    if (closeBtn) {
      closeBtn.onclick = () => {
        state.open = false;
        state.running = false;
        stopSpeech();
        renderDrawer();
      };
    }

    const tvBtn = document.getElementById('gc-tv-toggle');
    if (tvBtn) {
      tvBtn.onclick = () => {
        if (!state.tvMode) state.tab = 'active';
        toggleTvMode();
      };
    }

    const tabR = document.getElementById('gc-tab-routines');
    const tabA = document.getElementById('gc-tab-active');
    if (tabR) tabR.onclick = () => { state.tab = 'routines'; renderDrawer(); };
    if (tabA) tabA.onclick = () => { state.tab = 'active'; renderDrawer(); };

    document.querySelectorAll('[data-start-routine]').forEach((btn) => {
      btn.onclick = () => startRoutine(btn.getAttribute('data-start-routine'));
    });

    const voiceChk = document.getElementById('gc-voice-toggle');
    if (voiceChk) {
      voiceChk.onchange = () => {
        state.voiceEnabled = voiceChk.checked;
        localStorage.setItem('leanne_coach_voice_on', state.voiceEnabled ? 'true' : 'false');
        if (!state.voiceEnabled) stopSpeech();
      };
    }

    const pickerSlot = document.getElementById('gc-voice-picker-slot');
    if (pickerSlot && window.FamilyVoice && typeof window.FamilyVoice.renderPicker === 'function') {
      window.FamilyVoice.renderPicker(pickerSlot, {
        apiKey: getSavedApiKey(),
        sampleText: "Hey Leanne! Take a slow, gentle breath with me—we'll go at your pace today."
      });
    }

    const prevBtn = document.getElementById('gc-prev-btn');
    const pauseBtn = document.getElementById('gc-pause-btn');
    const nextBtn = document.getElementById('gc-next-btn');
    const replayBtn = document.getElementById('gc-replay-btn');
    if (prevBtn) prevBtn.onclick = prevStep;
    if (pauseBtn) pauseBtn.onclick = togglePause;
    if (nextBtn) nextBtn.onclick = () => nextStep(false);
    if (replayBtn) replayBtn.onclick = replayCurrentStep;
  }

  function init() {
    injectStyles();

    if (!document.getElementById('gc-fab')) {
      const fab = document.createElement('button');
      fab.id = 'gc-fab';
      fab.type = 'button';
      fab.className = 'gc-fab';
      fab.innerHTML = `
        <img class="gc-fab-avatar" src="./coach-avatar.png" alt="" onerror="this.style.display='none'" />
        <span>Gentle Coach</span>
      `;
      fab.onclick = () => {
        state.open = true;
        renderDrawer();
      };
      document.body.appendChild(fab);
    }

    if (!document.getElementById('gc-backdrop')) {
      const backdrop = document.createElement('div');
      backdrop.id = 'gc-backdrop';
      backdrop.className = 'gc-backdrop';
      backdrop.innerHTML = `<div class="gc-sheet" id="gc-sheet"></div>`;
      backdrop.onclick = (e) => {
        if (e.target === backdrop) {
          state.open = false;
          state.running = false;
          stopSpeech();
          renderDrawer();
        }
      };
      document.body.appendChild(backdrop);
    }

    // Subscribe to FamilyVoice speaking state so mouth & ring sync automatically
    if (window.FamilyVoice && typeof window.FamilyVoice.onSpeakingChange === 'function') {
      window.FamilyVoice.onSpeakingChange((isSpeaking) => {
        state.speaking = isSpeaking;
        if (isSpeaking) startMouthMotion();
        else stopMouthMotion();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
