/*
 * AR Scanner — mobile camera fix (drop-in replacement for ar-script.js)
 * ---------------------------------------------------------------
 * This file is self-contained: it injects its own start button and status UI,
 * so NO change to ar.html is required. Just replace ar-script.js in the repo.
 *
 * Fixes:
 * 1. autoStart:false + a real "Start Camera" tap → required by iOS Safari and
 *    Android Chrome before getUserMedia is allowed.
 * 2. Camera permission is requested first; every failure is explained on
 *    screen instead of failing silently to a black screen.
 * 3. Models load only when a page is detected. The old code preloaded all 12
 *    GLB files (~214 MB) on arReady, which froze or killed the tab on phones.
 * 4. arReady watchdog + ?debug=1 event log for phone-side troubleshooting.
 */
(() => {
  "use strict";

  const sceneEl = document.querySelector("a-scene");
  if (!sceneEl) {
    console.error("[AR] no <a-scene> on this page");
    return;
  }

  const DEBUG = new URLSearchParams(location.search).has("debug");

  /* ---------- 1. keep MindAR from auto-starting the camera ----------
     Editing the mindar-image attribute after A-Frame has parsed it breaks the
     component, so instead we hold on to its real start() and stop the
     automatic call that MindAR makes on "renderstart". */
  let arSystem = null;
  let startArReal = null;
  sceneEl.addEventListener("loaded", () => {
    const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
    if (system && typeof system.start === "function") {
      arSystem = system;
      startArReal = system.start.bind(system);
      system.start = () => console.log("[AR] autostart suppressed, waiting for tap");
    }
  }, { once: true });

  /* ---------- 2. build the UI we need, whatever ar.html looks like ---------- */
  const style = document.createElement("style");
  style.textContent = `
    .arfix-gate{position:fixed;inset:0;z-index:99990;display:flex;align-items:center;
      justify-content:center;padding:24px;color:#fff;text-align:center;
      background:radial-gradient(circle at 50% 30%,#16202c 0%,#070a0e 70%);
      font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
    .arfix-gate.hidden{display:none}
    .arfix-card{max-width:420px;width:100%}
    .arfix-card h2{font-size:1.35rem;margin:0 0 10px}
    .arfix-card p{font-size:.95rem;line-height:1.5;color:#b9c4d0;margin:0 0 18px}
    .arfix-btn{width:100%;padding:16px 20px;font-size:1.05rem;font-weight:600;
      color:#05121a;background:linear-gradient(180deg,#7ce7b3,#38c98a);border:0;
      border-radius:14px;cursor:pointer;box-shadow:0 10px 26px rgba(56,201,138,.28)}
    .arfix-btn:disabled{opacity:.55;cursor:progress}
    .arfix-detail{margin-top:16px!important;font-size:.82rem!important;
      color:#ffb3b3!important;white-space:pre-wrap}
    .arfix-tips{margin-top:18px;font-size:.78rem;color:#7e8b99;line-height:1.6;text-align:left}
    #arfix-log{position:fixed;left:8px;right:8px;bottom:8px;z-index:99991;
      max-height:34vh;overflow:auto;margin:0;padding:8px 10px;display:none;
      font:11px/1.45 ui-monospace,"SF Mono",Menlo,monospace;color:#b9f5d8;
      background:rgba(4,10,14,.86);border:1px solid rgba(120,220,180,.25);
      border-radius:10px;white-space:pre-wrap}
    #arfix-log.on{display:block}
  `;
  document.head.appendChild(style);

  const gate = document.createElement("div");
  gate.className = "arfix-gate";
  gate.innerHTML = `
    <div class="arfix-card">
      <h2>Start AR Scanner</h2>
      <p class="arfix-msg">Tap the button, allow camera access, then point the camera at a page of the storybook.</p>
      <button class="arfix-btn" type="button">Start Camera</button>
      <p class="arfix-detail"></p>
      <div class="arfix-tips">
        • Use Safari (iPhone) or Chrome (Android) — in-app browsers block the camera.<br />
        • The page must be on https:// (GitHub Pages is fine).<br />
        • First run downloads a 9.8&nbsp;MB target file — keep the page open.
      </div>
    </div>`;

  const logEl = document.createElement("pre");
  logEl.id = "arfix-log";

  function mount() {
    if (!gate.isConnected) document.body.appendChild(gate);
    if (!logEl.isConnected) document.body.appendChild(logEl);
    if (DEBUG) logEl.classList.add("on");
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);

  const startBtn = gate.querySelector(".arfix-btn");
  const gateMsg = gate.querySelector(".arfix-msg");
  const gateDetail = gate.querySelector(".arfix-detail");

  const statusPill = document.getElementById("status-pill");
  const audioEl = document.getElementById("narration-audio");
  const langButtons = document.querySelectorAll(".lang-btn");

  function log(message) {
    if (DEBUG) {
      const t = new Date().toLocaleTimeString();
      logEl.textContent += `[${t}] ${message}\n`;
      logEl.scrollTop = logEl.scrollHeight;
    }
    console.log("[AR]", message);
  }

  function setStatus(message) {
    if (statusPill) statusPill.textContent = message;
    log(`status: ${message}`);
  }

  /* ---------- 3. chapters ---------- */
  const chapters = [
    { number: 1, page: 2, targetIndex: 0, model: "Scene 1.glb", scale: 0.0011 },
    { number: 2, page: 3, targetIndex: 1, model: "Scene 2.glb", scale: 0.001 },
    { number: 3, page: 4, targetIndex: 2, model: "Scene3.glb", scale: 0.0065 },
    { number: 4, page: 5, targetIndex: 3, model: "Scene 4.glb", scale: 0.009 },
    { number: 5, page: 6, targetIndex: 4, model: "scene5.glb", scale: 0.00075 },
    { number: 6, page: 7, targetIndex: 5, model: "Scene 6.glb", scale: 0.008 },
    { number: 7, page: 8, targetIndex: 6, model: "scene7.glb", scale: 0.00075 },
    { number: 8, page: 9, targetIndex: 7, model: "scene8.glb", scale: 0.00075 },
    { number: 9, page: 10, targetIndex: 8, model: "scene9.glb", scale: 0.00075 },
    { number: 10, page: 11, targetIndex: 11, model: "Scene 10.glb", scale: 0.00011 },
    { number: 11, page: 12, targetIndex: 9, model: "scene 11.glb", scale: 0.00011 },
    { number: 12, page: 13, targetIndex: 10, model: "scene 12.glb", scale: 0.008 }
  ].map((chapter) => ({
    ...chapter,
    id: `target-${chapter.targetIndex}`,
    status: `Page ${String(chapter.page).padStart(2, "0")} detected`,
    title: `Scene ${chapter.number}`
  }));

  const models = new Map();
  let currentLang = "en";
  let activeChapter = null;
  let arReady = false;
  let watchdog = null;

  function assetUrl(relative) {
    return new URL(relative, location.href).href;
  }

  /* ---------- 4. lazy model loading ---------- */
  function ensureModel(chapter) {
    if (models.has(chapter.number)) return models.get(chapter.number);

    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return null;

    const modelEl = document.createElement("a-gltf-model");
    modelEl.classList.add("chapter-model");
    modelEl.setAttribute("src", assetUrl(`assets/models/${encodeURIComponent(chapter.model)}`));
    modelEl.setAttribute("position", "0 0 0.01");
    modelEl.setAttribute("rotation", "0 0 0");
    modelEl.setAttribute("scale", `${chapter.scale} ${chapter.scale} ${chapter.scale}`);
    modelEl.setAttribute("animation-mixer", "loop: repeat");

    modelEl.addEventListener("model-loaded", () => {
      modelEl.hasLoadedModel = true;
      log(`model loaded: ${chapter.model}`);
      if (activeChapter === chapter) setStatus(chapter.status);
    });
    modelEl.addEventListener("model-error", () => {
      log(`model failed: ${chapter.model}`);
      if (activeChapter === chapter) setStatus(`Could not load the 3D model for ${chapter.title}`);
    });

    models.set(chapter.number, modelEl);
    targetEl.appendChild(modelEl);
    log(`model request: ${chapter.model}`);
    return modelEl;
  }

  /* ---------- 5. narration ---------- */
  function stopAudio() {
    if (!audioEl) return;
    audioEl.pause();
    audioEl.removeAttribute("src");
    audioEl.load();
  }

  function chapterAudioUrl(chapter, lang) {
    if (lang === "iba") return null;
    const suffix = lang === "ms" ? "M" : "E";
    return assetUrl(`assets/audio/${encodeURIComponent(`CERITA SCENE ${chapter.number} (${suffix}).mp3`)}`);
  }

  function playChapterAudio(chapter) {
    if (!aplayer() || !chapter) return;
    const src = chapterAudioUrl(chapter, currentLang);
    if (!src) {
      stopAudio();
      setStatus(`${chapter.status} — Iban narration is not available yet`);
      return;
    }
    audioEl.pause();
    audioEl.src = src;
    audioEl.currentTime = 0;
    audioEl.play().then(() => {
      if (activeChapter === chapter) setStatus(chapter.status);
    }).catch((error) => {
      if (activeChapter !== chapter) return;
      if (error.name === "NotAllowedError") setStatus("Narration blocked — tap the page again");
      else setStatus(`Could not play narration for ${chapter.title}`);
    });
  }
  function aplayer() {
    return audioEl && typeof audioEl.play === "function";
  }

  /* ---------- 6. wiring ---------- */
  langButtons.forEach((button) => {
    button.addEventListener("click", () => {
      currentLang = button.dataset.lang;
      langButtons.forEach((item) => item.classList.toggle("active", item === button));
      if (activeChapter) playChapterAudio(activeChapter);
    });
  });

  chapters.forEach((chapter) => {
    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return;

    targetEl.addEventListener("targetFound", () => {
      log(`targetFound ${chapter.id}`);
      const modelEl = ensureModel(chapter);
      if (modelEl) modelEl.setAttribute("visible", true);
      if (activeChapter !== chapter) {
        if (activeChapter) {
          const previous = models.get(activeChapter.number);
          if (previous) previous.setAttribute("visible", false);
        }
        activeChapter = chapter;
        playChapterAudio(chapter);
      }
      if (modelEl && modelEl.hasLoadedModel) setStatus(chapter.status);
      else setStatus(`Loading ${chapter.title}…`);
    });

    targetEl.addEventListener("targetLost", () => {
      log(`targetLost ${chapter.id}`);
      const modelEl = models.get(chapter.number);
      if (modelEl) modelEl.setAttribute("visible", false);
      if (activeChapter === chapter) {
        activeChapter = null;
        setStatus("Camera ready — point at a story page");
      }
    });
  });

  sceneEl.addEventListener("arReady", () => {
    clearTimeout(watchdog);
    arReady = true;
    log("arReady");
    gate.classList.add("hidden");
    setStatus("Camera ready — point at a story page");
  });

  sceneEl.addEventListener("arError", (event) => {
    clearTimeout(watchdog);
    const detail = event && event.detail ? JSON.stringify(event.detail) : "unknown";
    log(`arError ${detail}`);
    showGateError(
      "The AR engine could not start the camera.",
      `MindAR said: ${detail}\nCheck that the page is on https://, that no other app is using the camera, then reload.`
    );
  });

  function showGateError(title, detail) {
    mount();
    gate.classList.remove("hidden");
    startBtn.disabled = false;
    startBtn.textContent = "Try again";
    gateMsg.textContent = title;
    gateDetail.textContent = detail;
    setStatus("Camera failed — see message");
  }

  /* ---------- 7. environment + start ---------- */
  function environmentProblems() {
    const problems = [];
    if (!window.isSecureContext) {
      problems.push("Camera blocked: this page is not a secure context. Open it on https:// — not http:// and not file://.");
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      problems.push("This browser does not expose the camera API. Use Safari (iOS) or Chrome (Android) on an https:// page.");
    }
    return problems;
  }

  function explainCameraError(error) {
    const name = (error && error.name) || "Error";
    switch (name) {
      case "NotAllowedError":
      case "SecurityError":
        return "Camera permission was denied.\niPhone: Settings → Safari → Camera → Allow, then reload.\nAndroid: tap the lock icon in the address bar → Permissions → Camera → Allow.";
      case "NotFoundError":
      case "OverconstrainedError":
        return "No usable camera was found on this device.";
      case "NotReadableError":
        return "The camera is in use by another app. Close Camera / WhatsApp / Instagram and try again.";
      case "AbortError":
        return "The system interrupted the camera. Reload the page and try again.";
      default:
        return `${name}: ${(error && error.message) || "unknown camera error"}`;
    }
  }

  async function startScanner() {
    startBtn.disabled = true;
    gateDetail.textContent = "";

    const problems = environmentProblems();
    if (problems.length) {
      showGateError("The camera cannot be opened here.", problems.join("\n"));
      return;
    }

    setStatus("Requesting camera permission…");
    gateMsg.textContent = "Waiting for camera permission…";

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } }
      });
      stream.getTracks().forEach((track) => track.stop());
      log("permission granted");
    } catch (error) {
      log(`getUserMedia failed: ${error.name}`);
      showGateError("Camera access was blocked.", explainCameraError(error));
      return;
    }

    gateMsg.textContent = "Starting the scanner… this can take a few seconds on mobile data.";
    setStatus("Starting scanner…");

    await new Promise((resolve) => setTimeout(resolve, 350));

    if (!startArReal) {
      const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
      if (system && typeof system.start === "function") startArReal = system.start.bind(system);
    }
    if (!startArReal) {
      showGateError("The AR engine did not load.", "MindAR failed to initialise. Check your connection and reload.");
      return;
    }

    startArReal();

    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (!arReady) {
        setStatus("Still starting — the 9.8 MB target file is downloading");
        log("watchdog: arReady not fired after 20s");
      }
    }, 20000);
  }

  startBtn.addEventListener("click", startScanner);

  const early = environmentProblems();
  if (early.length) gateDetail.textContent = early.join("\n");

  log(`ready (debug=${DEBUG})`);
})();