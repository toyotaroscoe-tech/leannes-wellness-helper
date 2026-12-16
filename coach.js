/* coach.js v35 - Fix Outer Wrapper Width & Eliminate Narrow Column Squeeze */
(function () {
  "use strict";

  const VERSION = "v35";
  const STORAGE_KEY_API = "leannes_gemini_api_key";
  const STORAGE_KEY_CUSTOM = "leannes_custom_routines_v33";
  const STORAGE_KEY_CAMERA = "leannes_coach_camera_v33";

  const VIDEOS = {
    idle: "coach-idle.mp4",
    talk: "coach-talk.mp4",
    arms: "coach-arms.mp4",
    squat: "coach-squat.mp4",
    breathe: "coach-breathe.mp4"
  };

  const GREETING_TEXT =
    "Hi there! I'm right here with you. Tap Start on any routine, try a quick-start chip, or ask me for any custom exercise whenever you're ready.";

  const BASE_ROUTINES = [
    {
      id: "morning-wakeup",
      title: "Gentle Morning Wake-Up",
      duration: "2.5 min",
      summary: "Slow belly breathing, left & right side reaches, overhead arm reaches & shallow mini squats",
      steps: [
        {
          name: "Slow Belly Breathing",
          seconds: 35,
          video: "breathe",
          camera: "closeup",
          cue: "Step 1 of 4: Begin with slow, steady belly breathing. Inhale gently through your nose for four counts, and exhale smoothly for six."
        },
        {
          name: "Reach Left & Right Side Stretch",
          seconds: 40,
          video: "arms",
          camera: "full",
          cue: "Step 2 of 4: Reach one arm up and gently stretch to the left, then switch sides and reach smoothly to the right to lengthen your waist and ribs."
        },
        {
          name: "Overhead Arm Reaches",
          seconds: 40,
          video: "arms",
          camera: "full",
          cue: "Step 3 of 4: Float both arms slowly overhead as you breathe in, then lower them smoothly back to your sides."
        },
        {
          name: "Shallow Mini Squats",
          seconds: 35,
          video: "squat",
          camera: "full",
          cue: "Step 4 of 4: Finish with shallow, comfortable mini squats. Keep your chest tall and only dip as far as feels easy."
        }
      ]
    },
    {
      id: "side-hip-back",
      title: "Side Reach, Hip & Lower Back Ease",
      duration: "2.5 min",
      summary: "Left & right side stretches, slow hip circles & standing breath recovery",
      steps: [
        {
          name: "Left & Right Side Reaches",
          seconds: 45,
          video: "arms",
          camera: "full",
          cue: "Step 1 of 3: Stand tall and reach slowly overhead to the left for a gentle side stretch, then switch and reach smoothly to the right."
        },
        {
          name: "Slow Hip Circles",
          seconds: 50,
          video: "squat",
          camera: "full",
          cue: "Step 2 of 3: Rest your hands on your hips and make slow, gentle hip circles in one direction, then reverse to release lower back stiffness."
        },
        {
          name: "Standing Breath Recovery",
          seconds: 45,
          video: "breathe",
          camera: "closeup",
          cue: "Step 3 of 3: Stand tall with soft knees and take slow, grounding breaths, letting your shoulders and lower back relax completely."
        }
      ]
    },
    {
      id: "energy-lift",
      title: "3-Minute Energy Lift",
      duration: "3 min",
      summary: "Overhead arm sweeps, left & right reaches, shallow mini squats & energizing breaths",
      steps: [
        {
          name: "Overhead Arm Sweeps",
          seconds: 45,
          video: "arms",
          camera: "full",
          cue: "Step 1 of 4: Reach both arms wide and overhead in a smooth, unhurried rhythm to open your chest and wake up your upper body."
        },
        {
          name: "Alternating Left & Right Reach",
          seconds: 45,
          video: "arms",
          camera: "full",
          cue: "Step 2 of 4: Reach upward and slightly across to the left, then smoothly reach to the right at your own comfortable pace."
        },
        {
          name: "Gentle Mini Squats",
          seconds: 45,
          video: "squat",
          camera: "full",
          cue: "Step 3 of 4: Move into gentle mini squats. Press evenly through your heels and stand tall with each breath."
        },
        {
          name: "Deep Energizing Breaths",
          seconds: 45,
          video: "breathe",
          camera: "closeup",
          cue: "Step 4 of 4: Stand tall with feet hip-width apart and take four deep, energizing breaths to finish strong."
        }
      ]
    },
    {
      id: "calm-reset",
      title: "Calm & Reset Breathwork",
      duration: "2 min",
      summary: "Paced 4-6 breathing, breath-synced arm raises & quiet stillness",
      steps: [
        {
          name: "Paced 4-6 Breathing",
          seconds: 40,
          video: "breathe",
          camera: "closeup",
          cue: "Step 1 of 3: Let your shoulders drop away from your ears. Breathe in slowly for four seconds, and exhale softly for six."
        },
        {
          name: "Breath-Synced Arm Raises",
          seconds: 40,
          video: "arms",
          camera: "full",
          cue: "Step 2 of 3: Match your breath to slow overhead arm raises. Inhale as your arms lift up, and exhale as they float down."
        },
        {
          name: "Quiet Stillness Breaths",
          seconds: 40,
          video: "breathe",
          camera: "closeup",
          cue: "Step 3 of 3: Settle back into stillness for five quiet, unhurried breaths, letting your jaw and hands soften completely."
        }
      ]
    },
    {
      id: "lower-body",
      title: "Lower Body & Leg Strength",
      duration: "2.5 min",
      summary: "Two gentle sets of shallow mini squats with standing breath recovery",
      steps: [
        {
          name: "Shallow Mini Squats (Set 1)",
          seconds: 50,
          video: "squat",
          camera: "full",
          cue: "Step 1 of 3: Start with slow, shallow mini squats. Keep your weight balanced in your heels and move within a comfortable range."
        },
        {
          name: "Standing Recovery Breaths",
          seconds: 40,
          video: "breathe",
          camera: "closeup",
          cue: "Step 2 of 3: Pause standing tall and take three slow, steady recovery breaths."
        },
        {
          name: "Shallow Mini Squats (Set 2)",
          seconds: 50,
          video: "squat",
          camera: "full",
          cue: "Step 3 of 3: One more gentle set of mini squats at your own pace, keeping your chest lifted and breath smooth."
        }
      ]
    }
  ];

  const QUICK_CHIPS = [
    { label: "💪 Push-Ups", prompt: "Guide me through a gentle push-up routine" },
    { label: "🙆 Side Reach", prompt: "Build a left and right side reach routine" },
    { label: "🧘 Gentle Plank", prompt: "Guide me through a gentle plank and core routine" },
    { label: "✨ Neck & Shoulders", prompt: "Create a neck and shoulder release routine" }
  ];

  let state = {
    isOpen: false,
    isTv: false,
    showSettings: false,
    showAllRoutines: false,
    camera: localStorage.getItem(STORAGE_KEY_CAMERA) || "full",
    activeRoutine: null,
    stepIndex: 0,
    secondsLeft: 0,
    timerId: null,
    isTalking: false,
    currentClip: "idle",
    lastReply: GREETING_TEXT,
    lastMeta: "Ready",
    customRoutines: loadCustomRoutines(),
    greetedThisOpen: false
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadCustomRoutines() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomRoutines() {
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(state.customRoutines.slice(0, 6)));
    } catch (_) {}
  }

  function injectStyles() {
    if (document.getElementById("coach-v35-styles")) return;
    const style = document.createElement("style");
    style.id = "coach-v35-styles";
    style.textContent = `
      /* Ensure the outer modal container never gets squeezed into a narrow column */
      .c35-modal-shell {
        width: min(940px, 94vw) !important;
        max-width: min(940px, 94vw) !important;
        max-height: 92vh !important;
        border-radius: 22px !important;
        box-sizing: border-box !important;
      }
      @media (max-width: 820px) {
        .c35-modal-shell {
          width: min(460px, 95vw) !important;
          max-width: min(460px, 95vw) !important;
        }
      }

      #coach-v35-root {
        width: 100%;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #1f2937;
        box-sizing: border-box;
      }
      #coach-v35-root *, #coach-v35-root *::before, #coach-v35-root *::after {
        box-sizing: border-box;
      }

      /* Clean 2-column workspace on desktop (>= 760px), compact single stack on mobile */
      .c35-layout {
        display: grid;
        grid-template-columns: 1fr;
        gap: 14px;
        width: 100%;
      }
      @media (min-width: 760px) {
        .c35-layout {
          grid-template-columns: 330px minmax(0, 1fr);
          gap: 18px;
          align-items: start;
        }
        .c35-tv .c35-layout {
          grid-template-columns: 420px minmax(0, 1fr);
        }
      }

      .c35-left-col {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
      }
      .c35-right-col {
        display: flex;
        flex-direction: column;
        gap: 12px;
        min-width: 0;
      }

      .c35-stage {
        position: relative;
        width: 100%;
        height: 290px;
        background: #e5e7eb;
        border-radius: 18px;
        overflow: hidden;
        box-shadow: inset 0 0 0 1px rgba(0,0,0,0.06);
      }
      @media (min-width: 760px) {
        .c35-stage { height: 390px; }
        .c35-tv .c35-stage { height: 470px; }
      }

      .c35-video {
        width: 100%;
        height: 100%;
        display: block;
        transition: transform 0.35s ease, object-fit 0.2s ease;
        background: #dcdcdc;
      }
      .c35-cam-full {
        object-fit: contain;
        transform: scale(1);
      }
      .c35-cam-jacket {
        object-fit: cover;
        object-position: center 22%;
        transform: scale(1.06);
      }
      .c35-cam-closeup {
        object-fit: cover;
        object-position: center 14%;
        transform: scale(1.42);
      }

      .c35-top-bar {
        position: absolute;
        top: 10px;
        left: 10px;
        right: 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        pointer-events: none;
        z-index: 4;
      }
      .c35-live-pill {
        background: rgba(17, 24, 39, 0.84);
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
        backdrop-filter: blur(4px);
      }
      .c35-live-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #22c55e;
        flex-shrink: 0;
      }
      .c35-timer-pill {
        background: rgba(17, 24, 39, 0.88);
        color: #fff;
        font-size: 11px;
        font-weight: 700;
        padding: 4px 11px;
        border-radius: 999px;
        white-space: nowrap;
        backdrop-filter: blur(4px);
      }
      .c35-step-banner-wrap {
        position: absolute;
        left: 12px;
        right: 12px;
        bottom: 50px;
        display: flex;
        justify-content: center;
        pointer-events: none;
        z-index: 4;
      }
      .c35-step-banner {
        background: rgba(234, 88, 12, 0.94);
        color: #fff;
        font-size: 12px;
        font-weight: 700;
        padding: 4px 12px;
        border-radius: 999px;
        max-width: 92%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-shadow: 0 2px 8px rgba(0,0,0,0.22);
      }
      .c35-cam-bar {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 10px;
        display: flex;
        justify-content: center;
        gap: 6px;
        z-index: 5;
        padding: 0 10px;
      }
      .c35-cam-btn {
        border: none;
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        background: rgba(255, 255, 255, 0.92);
        color: #1f2937;
        box-shadow: 0 2px 6px rgba(0,0,0,0.16);
        transition: all 0.15s ease;
      }
      .c35-cam-btn.active {
        background: #ea580c;
        color: #fff;
      }

      /* Single Unified Prompt & Reply Card */
      .c35-qa-card {
        background: #f9fafb;
        border: 1px solid #e5e7eb;
        border-radius: 16px;
        padding: 12px;
      }
      .c35-input-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }
      .c35-input {
        flex: 1;
        min-width: 0;
        border: 1px solid #d1d5db;
        border-radius: 12px;
        padding: 9px 12px;
        font-size: 14px;
        background: #fff;
        color: #111827;
        outline: none;
      }
      .c35-input:focus {
        border-color: #ea580c;
      }
      .c35-mic-btn, .c35-gear-btn {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        border: 1px solid #d1d5db;
        background: #fff;
        font-size: 15px;
        cursor: pointer;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .c35-mic-btn.listening {
        background: #fee2e2;
        border-color: #ef4444;
      }
      .c35-gear-btn.active {
        background: #fff7ed;
        border-color: #ea580c;
      }
      .c35-send-btn {
        background: #ea580c;
        color: #fff;
        border: none;
        border-radius: 12px;
        padding: 9px 15px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }

      .c35-chips {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 4px;
        margin-bottom: 8px;
        scrollbar-width: none;
      }
      .c35-chips::-webkit-scrollbar {
        display: none;
      }
      @media (min-width: 760px) {
        .c35-chips {
          flex-wrap: wrap;
          overflow-x: visible;
        }
      }
      .c35-chip {
        background: #fff7ed;
        border: 1px solid #fed7aa;
        color: #9a3412;
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
      }

      .c35-reply-box {
        background: #fff;
        border: 1px solid #e5e7eb;
        border-radius: 12px;
        padding: 10px 12px;
      }
      .c35-reply-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
      }
      .c35-reply-text {
        font-size: 14px;
        line-height: 1.45;
        color: #1f2937;
        margin: 0;
        flex: 1;
        word-break: normal;
        overflow-wrap: break-word;
      }
      .c35-speak-btn {
        background: #fff;
        border: 1px solid #d1d5db;
        border-radius: 999px;
        padding: 4px 10px;
        font-size: 12px;
        font-weight: 700;
        color: #1f2937;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .c35-meta {
        margin-top: 6px;
        font-size: 11px;
        color: #6b7280;
      }

      .c35-settings-drawer {
        background: #fff;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
        padding: 12px;
        margin-top: 8px;
      }
      .c35-field-label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        color: #4b5563;
        margin: 6px 0 4px 0;
      }
      .c35-select {
        width: 100%;
        border: 1px solid #d1d5db;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 13px;
        background: #fff;
        color: #111827;
      }
      .c35-key-row {
        display: flex;
        gap: 8px;
        margin-top: 4px;
      }
      .c35-save-btn {
        background: #111827;
        color: #fff;
        border: none;
        border-radius: 10px;
        padding: 8px 14px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }

      .c35-section-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin: 2px 2px 6px 2px;
      }
      .c35-section-label {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.06em;
        color: #6b7280;
        text-transform: uppercase;
      }
      .c35-toggle-link {
        background: none;
        border: none;
        color: #ea580c;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        padding: 0;
      }

      .c35-routine-card {
        background: #fff;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
        padding: 10px 12px;
        margin-bottom: 8px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .c35-routine-card.active {
        border-color: #ea580c;
        background: #fff7ed;
      }
      .c35-routine-info {
        flex: 1;
        min-width: 0;
      }
      .c35-routine-title {
        font-size: 14px;
        font-weight: 700;
        color: #111827;
        margin: 0 0 2px 0;
      }
      .c35-routine-title span {
        font-weight: 500;
        color: #6b7280;
        font-size: 12px;
      }
      .c35-routine-desc {
        font-size: 12px;
        color: #4b5563;
        margin: 0;
        line-height: 1.35;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .c35-start-btn {
        background: #ea580c;
        color: #fff;
        border: none;
        border-radius: 999px;
        padding: 7px 15px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }
      .c35-start-btn.stop {
        background: #dc2626;
      }
    `;
    document.head.appendChild(style);
  }

  /* Find the true outer dialog/modal shell (containing the orange header + close button) */
  function findCoachDialogShell() {
    const closeBtns = Array.from(document.querySelectorAll("button")).filter((b) => {
      const t = (b.textContent || "").trim();
      return t === "×" || t === "✕" || t === "X" || /close/i.test(b.getAttribute("aria-label") || "");
    });

    for (const btn of closeBtns) {
      let cur = btn.parentElement;
      while (cur && cur !== document.body) {
        const txt = cur.textContent || "";
        if (txt.includes("Leanne's Wellness Coach") && txt.includes("Gentle Movement")) {
          const rect = cur.getBoundingClientRect();
          if (rect.width >= 300 && rect.height >= 350 && rect.width <= window.innerWidth) {
            return cur;
          }
        }
        cur = cur.parentElement;
      }
    }
    return null;
  }

  function buildOfflineWorkout(promptText) {
    const q = promptText.toLowerCase();
    if (q.includes("push")) {
      return {
        id: "custom-" + Date.now(),
        title: "Guided Wall or Floor Push-Ups",
        duration: "2 min",
        summary: "Shoulder warm-up, controlled push-up sets & recovery breathing",
        steps: [
          {
            name: "Shoulder & Arm Warm-Up",
            seconds: 30,
            video: "arms",
            camera: "full",
            cue: "Step 1 of 3: Reach both arms smoothly overhead and wide to warm up your chest, shoulders, and upper back before your push-up set."
          },
          {
            name: "Guided Push-Up Set",
            seconds: 50,
            video: "arms",
            camera: "full",
            cue: "Step 2 of 3: Place your hands shoulder-width apart on a wall, sturdy counter, or floor mat. Keep your body straight, bend your elbows slowly to lower your chest, and press smoothly back up for eight to ten steady reps."
          },
          {
            name: "Standing Recovery Breathing",
            seconds: 40,
            video: "breathe",
            camera: "closeup",
            cue: "Step 3 of 3: Stand tall, shake out your arms, and take slow, steady recovery breaths."
          }
        ]
      };
    }
    if (q.includes("plank") || q.includes("core") || q.includes("ab")) {
      return {
        id: "custom-" + Date.now(),
        title: "Gentle Plank & Core Stability",
        duration: "2 min",
        summary: "Breath brace, incline or floor plank hold & standing reset",
        steps: [
          {
            name: "Core Breath Activation",
            seconds: 35,
            video: "breathe",
            camera: "closeup",
            cue: "Step 1 of 3: Stand tall and practice gently drawing your belly button inward as you exhale for six counts."
          },
          {
            name: "Incline or Floor Plank Hold",
            seconds: 45,
            video: "arms",
            camera: "full",
            cue: "Step 2 of 3: Place forearms or palms on a sturdy counter, bench, or mat. Keep your ribs tucked, glutes gently engaged, and breathe steadily while holding a straight line."
          },
          {
            name: "Overhead Stretch & Reset",
            seconds: 40,
            video: "arms",
            camera: "full",
            cue: "Step 3 of 3: Stand back up, reach both arms overhead for a gentle stretch, and let your shoulders soften."
          }
        ]
      };
    }
    if (q.includes("neck") || q.includes("shoulder") || q.includes("upper")) {
      return {
        id: "custom-" + Date.now(),
        title: "Neck & Shoulder Release",
        duration: "2 min",
        summary: "Slow breath release, overhead arm sweeps & left/right side reaches",
        steps: [
          {
            name: "Shoulder Drop Breathing",
            seconds: 40,
            video: "breathe",
            camera: "closeup",
            cue: "Step 1 of 3: Inhale gently, then exhale and let your shoulders melt away from your ears while unclenching your jaw."
          },
          {
            name: "Slow Overhead Arm Sweeps",
            seconds: 40,
            video: "arms",
            camera: "full",
            cue: "Step 2 of 3: Sweep both arms slowly overhead as you breathe in, then float them down wide as you exhale."
          },
          {
            name: "Left & Right Side Reach",
            seconds: 40,
            video: "arms",
            camera: "full",
            cue: "Step 3 of 3: Reach gently to the left and then smoothly to the right to release upper back and neck tension."
          }
        ]
      };
    }
    if (q.includes("left") || q.includes("right") || q.includes("side") || q.includes("hip") || q.includes("back")) {
      return {
        id: "custom-" + Date.now(),
        title: "Custom Left & Right Reach + Hip Flow",
        duration: "2 min",
        summary: "Left & right side stretches, slow hip circles & grounding breathwork",
        steps: [
          {
            name: "Left & Right Side Reaches",
            seconds: 40,
            video: "arms",
            camera: "full",
            cue: "Step 1 of 3: Reach one arm overhead and lean gently to the left, then switch sides and reach smoothly to the right."
          },
          {
            name: "Slow Hip Circles",
            seconds: 40,
            video: "squat",
            camera: "full",
            cue: "Step 2 of 3: Rest your hands on your hips and make slow, comfortable hip circles to ease lower back tightness."
          },
          {
            name: "Grounding Breath Cool-Down",
            seconds: 40,
            video: "breathe",
            camera: "closeup",
            cue: "Step 3 of 3: Finish standing tall with slow, calm breaths."
          }
        ]
      };
    }
    return {
      id: "custom-" + Date.now(),
      title: "Custom Guided Movement Flow",
      duration: "2 min",
      summary: "Personalized breathwork, overhead & side reaches, and gentle lower-body movement",
      steps: [
        {
          name: "Centering Breathwork",
          seconds: 35,
          video: "breathe",
          camera: "closeup",
          cue: "Step 1 of 3: Start with slow, steady breathing to center your focus and warm up gently."
        },
        {
          name: "Overhead & Side Reaches",
          seconds: 45,
          video: "arms",
          camera: "full",
          cue: "Step 2 of 3: Reach smoothly overhead, then stretch gently to the left and right with controlled breathing."
        },
        {
          name: "Gentle Mini Squats",
          seconds: 40,
          video: "squat",
          camera: "full",
          cue: "Step 3 of 3: Finish with slow, controlled mini squats within a comfortable range."
        }
      ]
    };
  }

  function isWorkoutRequest(text) {
    return /\b(routine|workout|exercise|push[\s-]?up|plank|squat|stretch|reach|hip|shoulder|neck|back|leg|core|yoga|guide me|build|make me|create)\b/i.test(
      text
    );
  }

  async function generateAiReplyOrWorkout(promptText) {
    const apiKey = (localStorage.getItem(STORAGE_KEY_API) || "").trim();
    const wantsWorkout = isWorkoutRequest(promptText);

    if (!apiKey || !navigator.onLine) {
      if (wantsWorkout) {
        const w = buildOfflineWorkout(promptText);
        return { workout: w, text: w.steps[0].cue, source: "Offline Guided Coach" };
      }
      return {
        workout: null,
        text: "I'm right here with you! Take two slow breaths—inhale for four counts and exhale for six—or tap any routine or quick-start chip to move together.",
        source: "Offline Coach"
      };
    }

    const models = ["gemini-3-flash-preview", "gemini-2.5-flash-lite"];
    const systemPrompt = wantsWorkout
      ? `You are a warm, encouraging personal wellness coach. Create a gentle 3-step guided routine for the user's request. Return ONLY valid JSON with keys: "title" (string), "duration" (string like "2 min"), "summary" (short string), and "steps" (array of 3 objects, each with "name", "seconds" integer 30-50, "video" one of "arms"|"squat"|"breathe", "camera" one of "full"|"closeup", and "cue" spoken instruction starting with "Step 1 of 3: " etc.). Never refuse any exercise; adapt it safely.`
      : `You are a warm, practical personal wellness coach. Answer concisely in 2-3 supportive sentences suitable for reading aloud.`;

    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: systemPrompt + "\n\nUser request: " + promptText }] }]
            })
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (!raw) continue;

        if (wantsWorkout) {
          const cleaned = raw.replace(/```json|```/gi, "").trim();
          const parsed = JSON.parse(cleaned);
          if (parsed && Array.isArray(parsed.steps) && parsed.steps.length > 0) {
            const workout = {
              id: "custom-" + Date.now(),
              title: parsed.title || "Custom Guided Routine",
              duration: parsed.duration || "2 min",
              summary: parsed.summary || "Personalized voice & movement routine",
              steps: parsed.steps.slice(0, 4).map((s, idx, arr) => ({
                name: s.name || `Step ${idx + 1}`,
                seconds: Math.min(60, Math.max(20, Number(s.seconds) || 40)),
                video: ["arms", "squat", "breathe"].includes(s.video) ? s.video : "arms",
                camera: s.camera === "closeup" ? "closeup" : "full",
                cue: s.cue || `Step ${idx + 1} of ${arr.length}: Move smoothly with steady breathing.`
              }))
            };
            return { workout, text: workout.steps[0].cue, source: `Gemini AI (${model})` };
          }
        }
        return { workout: null, text: raw.trim(), source: `Gemini AI (${model})` };
      } catch (_) {}
    }

    if (wantsWorkout) {
      const w = buildOfflineWorkout(promptText);
      return { workout: w, text: w.steps[0].cue, source: "Guided Coach" };
    }
    return {
      workout: null,
      text: "Let's take a steady breath together and move gently at your own pace. Tap any quick-start workout chip if you'd like a timed routine.",
      source: "Guided Coach"
    };
  }

  function speakText(text, onStart, onEnd) {
    state.isTalking = true;
    updateVideoSource();
    const finish = () => {
      state.isTalking = false;
      updateVideoSource();
      if (typeof onEnd === "function") onEnd();
    };

    if (window.CoachVoice && typeof window.CoachVoice.speak === "function") {
      if (typeof onStart === "function") onStart();
      window.CoachVoice.speak(text, { onEnd: finish, onError: finish });
      return;
    }

    if ("speechSynthesis" in window) {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = "en-US";
        u.onend = finish;
        u.onerror = finish;
        if (typeof onStart === "function") onStart();
        window.speechSynthesis.speak(u);
        return;
      } catch (_) {}
    }
    finish();
  }

  function updateVideoSource() {
    const vid = document.getElementById("c35-video-el");
    if (!vid) return;

    let desired = "idle";
    if (state.activeRoutine) {
      const step = state.activeRoutine.steps[state.stepIndex];
      desired = step ? step.video : "idle";
    } else if (state.isTalking) {
      desired = "talk";
    }

    const file = VIDEOS[desired] || VIDEOS.idle;
    if (state.currentClip !== desired || !vid.getAttribute("src")) {
      state.currentClip = desired;
      vid.src = file;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      const p = vid.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    }

    vid.className = "c35-video c35-cam-" + state.camera;
    document.querySelectorAll(".c35-cam-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.cam === state.camera);
    });
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  function stopRoutine(silent) {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    state.activeRoutine = null;
    state.stepIndex = 0;
    state.secondsLeft = 0;
    if (!silent && window.CoachVoice && typeof window.CoachVoice.stop === "function") {
      window.CoachVoice.stop();
    }
    state.isTalking = false;
    renderAll();
  }

  function runCurrentStep() {
    const routine = state.activeRoutine;
    if (!routine) return;
    const step = routine.steps[state.stepIndex];
    if (!step) {
      stopRoutine(true);
      state.lastReply = "Wonderful job finishing your routine! Take a sip of water and enjoy how good you feel.";
      state.lastMeta = `Completed: ${routine.title}`;
      renderAll();
      speakText(state.lastReply);
      return;
    }

    state.secondsLeft = step.seconds;
    if (step.camera) {
      state.camera = step.camera;
    }
    state.lastReply = step.cue;
    state.lastMeta = `Guided: ${routine.title}`;
    renderAll();
    speakText(step.cue);

    if (state.timerId) clearInterval(state.timerId);
    state.timerId = setInterval(() => {
      if (!state.activeRoutine) {
        clearInterval(state.timerId);
        return;
      }
      state.secondsLeft -= 1;
      const pill = document.getElementById("c35-timer-pill");
      if (pill) {
        pill.textContent = `Step ${state.stepIndex + 1}/${state.activeRoutine.steps.length} • ${formatTime(state.secondsLeft)}`;
      }
      if (state.secondsLeft <= 0) {
        clearInterval(state.timerId);
        state.stepIndex += 1;
        runCurrentStep();
      }
    }, 1000);
  }

  function startRoutine(routine) {
    stopRoutine(true);
    state.activeRoutine = routine;
    state.stepIndex = 0;
    runCurrentStep();
  }

  async function handlePromptSubmit(rawText) {
    const promptText = (rawText || "").trim();
    if (!promptText) return;

    const inputEl = document.getElementById("c35-prompt-input");
    if (inputEl) inputEl.value = "";

    state.lastReply = "Putting that together for you...";
    state.lastMeta = "Thinking...";
    renderReplyOnly();

    const result = await generateAiReplyOrWorkout(promptText);
    if (result.workout) {
      state.customRoutines = [result.workout, ...state.customRoutines.filter((r) => r.title !== result.workout.title)].slice(0, 5);
      saveCustomRoutines();
      startRoutine(result.workout);
    } else {
      stopRoutine(true);
      state.lastReply = result.text;
      state.lastMeta = result.source;
      renderAll();
      speakText(result.text);
    }
  }

  function startVoiceInput() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      state.lastMeta = "Voice typing not supported in this browser — type your request above.";
      renderReplyOnly();
      return;
    }
    const micBtn = document.getElementById("c35-mic-btn");
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    if (micBtn) micBtn.classList.add("listening");
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || "";
      if (spoken) handlePromptSubmit(spoken);
    };
    rec.onend = () => {
      if (micBtn) micBtn.classList.remove("listening");
    };
    rec.onerror = () => {
      if (micBtn) micBtn.classList.remove("listening");
    };
    rec.start();
  }

  function getVoiceStatusLabel() {
    if (window.CoachVoice && typeof window.CoachVoice.getStatusLabel === "function") {
      return window.CoachVoice.getStatusLabel();
    }
    return "English Voice Ready";
  }

  function renderReplyOnly() {
    const replyTextEl = document.getElementById("c35-reply-text");
    const metaEl = document.getElementById("c35-meta-text");
    if (replyTextEl) replyTextEl.textContent = state.lastReply;
    if (metaEl) metaEl.textContent = `${state.lastMeta} • ${getVoiceStatusLabel()}`;
  }

  function renderAll() {
    const root = document.getElementById("coach-v35-root");
    if (!root) return;

    root.classList.toggle("c35-tv", state.isTv);

    const activeStep = state.activeRoutine ? state.activeRoutine.steps[state.stepIndex] : null;
    const allRoutines = [...state.customRoutines, ...BASE_ROUTINES];
    const isDesktop = window.innerWidth >= 760;
    const visibleRoutines =
      state.showAllRoutines || isDesktop ? allRoutines : allRoutines.slice(0, 3);

    const voiceOptions =
      window.CoachVoice && typeof window.CoachVoice.getVoiceOptions === "function"
        ? window.CoachVoice.getVoiceOptions()
        : [{ id: "auto", label: "Auto Best English Female" }];
    const currentVoiceMode =
      window.CoachVoice && typeof window.CoachVoice.getMode === "function"
        ? window.CoachVoice.getMode()
        : "auto";
    const savedKey = localStorage.getItem(STORAGE_KEY_API) || "";

    root.innerHTML = `
      <div class="c35-layout">
        <div class="c35-left-col">
          <div class="c35-stage">
            <video id="c35-video-el" class="c35-video c35-cam-${state.camera}" autoplay loop muted playsinline></video>
            <div class="c35-top-bar">
              <div class="c35-live-pill"><span class="c35-live-dot"></span><span>LIVE</span></div>
              ${
                activeStep
                  ? `<div id="c35-timer-pill" class="c35-timer-pill">Step ${state.stepIndex + 1}/${state.activeRoutine.steps.length} • ${formatTime(state.secondsLeft)}</div>`
                  : `<div class="c35-timer-pill">Coach Ready</div>`
              }
            </div>
            ${
              activeStep
                ? `<div class="c35-step-banner-wrap"><div class="c35-step-banner">${escapeHtml(activeStep.name)}</div></div>`
                : ""
            }
            <div class="c35-cam-bar">
              <button type="button" class="c35-cam-btn ${state.camera === "jacket" ? "active" : ""}" data-cam="jacket">Jacket</button>
              <button type="button" class="c35-cam-btn ${state.camera === "closeup" ? "active" : ""}" data-cam="closeup">Close-Up</button>
              <button type="button" class="c35-cam-btn ${state.camera === "full" ? "active" : ""}" data-cam="full">Full Body</button>
            </div>
          </div>
        </div>

        <div class="c35-right-col">
          <div class="c35-qa-card">
            <div class="c35-input-row">
              <input id="c35-prompt-input" class="c35-input" type="text" placeholder="Ask anything or request a routine..." />
              <button type="button" id="c35-mic-btn" class="c35-mic-btn" title="Speak request">🎤</button>
              <button type="button" id="c35-gear-btn" class="c35-gear-btn ${state.showSettings ? "active" : ""}" title="Voice & AI Key Settings">⚙️</button>
              <button type="button" id="c35-send-btn" class="c35-send-btn">Send</button>
            </div>
            <div class="c35-chips">
              ${QUICK_CHIPS.map(
                (c, i) => `<button type="button" class="c35-chip" data-chip-idx="${i}">${escapeHtml(c.label)}</button>`
              ).join("")}
            </div>
            <div class="c35-reply-box">
              <div class="c35-reply-top">
                <p id="c35-reply-text" class="c35-reply-text">${escapeHtml(state.lastReply)}</p>
                <button type="button" id="c35-speak-btn" class="c35-speak-btn">🔊 Speak</button>
              </div>
              <div id="c35-meta-text" class="c35-meta">${escapeHtml(state.lastMeta)} • ${escapeHtml(getVoiceStatusLabel())}</div>
            </div>

            ${
              state.showSettings
                ? `
              <div class="c35-settings-drawer">
                <label class="c35-field-label" for="c35-voice-select">Coach Voice Mode</label>
                <select id="c35-voice-select" class="c35-select">
                  ${voiceOptions
                    .map(
                      (o) =>
                        `<option value="${escapeHtml(o.id)}" ${o.id === currentVoiceMode ? "selected" : ""}>${escapeHtml(o.label)}</option>`
                    )
                    .join("")}
                </select>
                <label class="c35-field-label" for="c35-api-input">Optional Gemini API Key (For Open-Ended Online Chat)</label>
                <div class="c35-key-row">
                  <input id="c35-api-input" class="c35-input" type="password" placeholder="Paste Gemini API key..." value="${escapeHtml(savedKey)}" />
                  <button type="button" id="c35-save-key-btn" class="c35-save-btn">Save</button>
                </div>
              </div>
              `
                : ""
            }
          </div>

          <div>
            <div class="c35-section-head">
              <span class="c35-section-label">Guided Movement Routines</span>
              ${
                !isDesktop && allRoutines.length > 3
                  ? `<button type="button" id="c35-more-routines-btn" class="c35-toggle-link">${
                      state.showAllRoutines ? "Show less" : `Show all (${allRoutines.length})`
                    }</button>`
                  : ""
              }
            </div>
            <div>
              ${visibleRoutines
                .map((r) => {
                  const isRunning = state.activeRoutine && state.activeRoutine.id === r.id;
                  return `
                    <div class="c35-routine-card ${isRunning ? "active" : ""}">
                      <div class="c35-routine-info">
                        <h4 class="c35-routine-title">${escapeHtml(r.title)} <span>• ${escapeHtml(r.duration)}</span></h4>
                        <p class="c35-routine-desc">${escapeHtml(r.summary)}</p>
                      </div>
                      <button type="button" class="c35-start-btn ${isRunning ? "stop" : ""}" data-routine-id="${escapeHtml(r.id)}">
                        ${isRunning ? "Stop" : "Start"}
                      </button>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>
        </div>
      </div>
    `;

    bindEvents(allRoutines);
    updateVideoSource();
  }

  function bindEvents(allRoutines) {
    document.querySelectorAll(".c35-cam-btn").forEach((btn) => {
      btn.onclick = () => {
        state.camera = btn.dataset.cam;
        localStorage.setItem(STORAGE_KEY_CAMERA, state.camera);
        updateVideoSource();
      };
    });

    const sendBtn = document.getElementById("c35-send-btn");
    const inputEl = document.getElementById("c35-prompt-input");
    if (sendBtn && inputEl) {
      sendBtn.onclick = () => handlePromptSubmit(inputEl.value);
      inputEl.onkeydown = (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          handlePromptSubmit(inputEl.value);
        }
      };
    }

    const micBtn = document.getElementById("c35-mic-btn");
    if (micBtn) micBtn.onclick = startVoiceInput;

    const gearBtn = document.getElementById("c35-gear-btn");
    if (gearBtn) {
      gearBtn.onclick = () => {
        state.showSettings = !state.showSettings;
        renderAll();
      };
    }

    const moreBtn = document.getElementById("c35-more-routines-btn");
    if (moreBtn) {
      moreBtn.onclick = () => {
        state.showAllRoutines = !state.showAllRoutines;
        renderAll();
      };
    }

    const speakBtn = document.getElementById("c35-speak-btn");
    if (speakBtn) {
      speakBtn.onclick = () => speakText(state.lastReply);
    }

    document.querySelectorAll(".c35-chip").forEach((chip) => {
      chip.onclick = () => {
        const idx = Number(chip.dataset.chipIdx);
        if (QUICK_CHIPS[idx]) handlePromptSubmit(QUICK_CHIPS[idx].prompt);
      };
    });

    document.querySelectorAll(".c35-start-btn").forEach((btn) => {
      btn.onclick = () => {
        const id = btn.dataset.routineId;
        if (state.activeRoutine && state.activeRoutine.id === id) {
          stopRoutine(false);
          return;
        }
        const found = allRoutines.find((r) => r.id === id);
        if (found) startRoutine(found);
      };
    });

    const voiceSelect = document.getElementById("c35-voice-select");
    if (voiceSelect) {
      voiceSelect.onchange = () => {
        if (window.CoachVoice && typeof window.CoachVoice.setMode === "function") {
          window.CoachVoice.setMode(voiceSelect.value);
        }
        renderReplyOnly();
      };
    }

    const saveKeyBtn = document.getElementById("c35-save-key-btn");
    const apiInput = document.getElementById("c35-api-input");
    if (saveKeyBtn && apiInput) {
      saveKeyBtn.onclick = () => {
        localStorage.setItem(STORAGE_KEY_API, apiInput.value.trim());
        state.lastMeta = apiInput.value.trim() ? "Gemini API key saved" : "Gemini API key cleared";
        state.showSettings = false;
        renderAll();
      };
    }
  }

  function mountIntoModal() {
    const dialogShell = findCoachDialogShell();
    if (!dialogShell) {
      if (state.isOpen) {
        state.isOpen = false;
        state.greetedThisOpen = false;
        stopRoutine(true);
      }
      return;
    }

    injectStyles();
    dialogShell.classList.add("c35-modal-shell");
    dialogShell.style.width = "";
    dialogShell.style.maxWidth = "";

    /* Find the orange header bar inside the dialog shell */
    const headerBar = Array.from(dialogShell.children).find((el) =>
      (el.textContent || "").includes("Leanne's Wellness Coach")
    );

    /* Ensure every direct child inside dialogShell spans full width */
    Array.from(dialogShell.children).forEach((child) => {
      if (child !== headerBar && child.id !== "coach-v35-root") {
        child.style.display = "none";
      }
    });

    if (!document.getElementById("coach-v35-root")) {
      const root = document.createElement("div");
      root.id = "coach-v35-root";
      root.style.padding = "14px 18px 18px 18px";
      root.style.overflowY = "auto";
      root.style.maxHeight = "calc(92vh - 76px)";
      dialogShell.appendChild(root);

      const tvBtn = Array.from(dialogShell.querySelectorAll("button")).find((b) =>
        /TV View|Exit TV/i.test(b.textContent || "")
      );
      if (tvBtn && !tvBtn.dataset.c35Bound) {
        tvBtn.dataset.c35Bound = "1";
        tvBtn.addEventListener("click", () => {
          setTimeout(() => {
            state.isTv = /Exit TV/i.test(tvBtn.textContent || "");
            const r = document.getElementById("coach-v35-root");
            if (r) r.classList.toggle("c35-tv", state.isTv);
          }, 40);
        });
      }

      renderAll();
    }

    if (!state.isOpen) {
      state.isOpen = true;
      if (!state.greetedThisOpen) {
        state.greetedThisOpen = true;
        setTimeout(() => {
          if (state.isOpen && !state.activeRoutine) {
            speakText(GREETING_TEXT);
          }
        }, 450);
      }
    }
  }

  window.addEventListener("resize", () => {
    if (document.getElementById("coach-v35-root")) renderAll();
  });

  const observer = new MutationObserver(() => mountIntoModal());
  observer.observe(document.documentElement, { childList: true, subtree: true });
  setInterval(mountIntoModal, 600);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountIntoModal);
  } else {
    mountIntoModal();
  }
})();
