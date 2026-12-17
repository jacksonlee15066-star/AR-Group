/*
 * AR Scanner — mobile fix v2 (drop-in replacement for ar-script.js)
 * ---------------------------------------------------------------
 * Self-contained: injects its own status/error UI, so ar.html needs no change.
 *
 * Behaviour:
 * 1. The camera opens BY ITSELF as soon as this page loads — no extra button.
 * 2. All 12 models are loaded in the background after the camera is ready, so
 *    recognized pages can display immediately without blocking scanner startup.
 * 3. Every camera failure is explained on screen with a Retry button.
 * 4. ?debug=1 shows an event log for phone-side troubleshooting.
 * 5. Models stay centered & fixed; initial view starts from above (top-down/俯视),
 *    and user gestures orbit the viewing angle and zoom distance.
 */
(() => {
  "use strict";

  const sceneEl = document.querySelector("a-scene");
  if (!sceneEl) {
    console.error("[AR] no <a-scene> on this page");
    return;
  }

  const DEBUG = new URLSearchParams(location.search).has("debug");

  // Initial top-down (俯视) viewing angle & gesture tuning
  const INITIAL_VIEW_YAW = 0;
  const INITIAL_VIEW_PITCH = 28; // 轻微俯视角度，避免钻到书页下方；若觉得反了可改 -28
  const INITIAL_VIEW_ZOOM = 1;

  const MIN_PITCH = -45;
  const MAX_PITCH = 65;

  const ORBIT_SPEED = 0.45;       // degrees per pixel
  const MIN_ZOOM_FACTOR = 0.45;   // closer view (larger apparent model)
  const MAX_ZOOM_FACTOR = 2.6;    // farther view (smaller apparent model)
  const WHEEL_ZOOM_STEP = 0.1;

  /* ---------- 1. take over MindAR's auto-start ----------
     Editing the mindar-image attribute after A-Frame parsed it breaks the
     component, so we keep its real start() and stop the automatic call that
     MindAR makes on "renderstart". We call the real one ourselves right away. */
  let startArReal = null;
  sceneEl.addEventListener("loaded", () => {
    const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
    if (system && typeof system.start === "function") {
      startArReal = system.start.bind(system);
      system.start = () => log("inner start() suppressed, using controlled start");
    }
    autoStart();
  }, { once: true });

  /* ---------- 2. UI ---------- */
  const style = document.createElement("style");
  style.textContent = `
    .arfix-gate{position:fixed;inset:0;z-index:99990;display:none;align-items:center;
      justify-content:center;padding:24px;color:#fff;text-align:center;
      background:radial-gradient(circle at 50% 30%,#16202c 0%,#070a0e 70%);
      font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
    .arfix-gate.on{display:flex}
    .arfix-card{max-width:420px;width:100%}
    .arfix-card h2{font-size:1.3rem;margin:0 0 10px}
    .arfix-card p{font-size:.95rem;line-height:1.5;color:#b9c4d0;margin:0 0 18px}
    .arfix-btn{width:100%;padding:15px 20px;font-size:1rem;font-weight:600;
      color:#05121a;background:linear-gradient(180deg,#7ce7b3,#38c98a);border:0;
      border-radius:14px;cursor:pointer;box-shadow:0 10px 26px rgba(56,201,138,.28)}
    .arfix-detail{margin-top:14px!important;font-size:.82rem!important;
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
      <h2 class="arfix-title">Camera could not start</h2>
      <p class="arfix-msg"></p>
      <button class="arfix-btn" type="button">Try again</button>
      <p class="arfix-detail"></p>
      <div class="arfix-tips">
- Open this page in Safari (iPhone) or Chrome (Android) — in-app browsers block the camera.<br />
- The page must be on https:// (GitHub Pages is fine).<br />
- First run downloads the compiled target file — keep the page open.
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

  const gateTitle = gate.querySelector(".arfix-title");
  const gateMsg = gate.querySelector(".arfix-msg");
  const gateDetail = gate.querySelector(".arfix-detail");
  const retryBtn = gate.querySelector(".arfix-btn");
  retryBtn.addEventListener("click", () => location.reload());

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
  }

  /* ---------- 3. chapters ---------- */
  const READY_TEXT = "Point the camera at a story page";
  const ALL_SCENES_READY_TEXT = "All 12 scenes ready — point at a story page";

  // Use ?scale=1.6 in the URL to temporarily multiply all model sizes.
  const MODEL_SCALE = (() => {
    const v = parseFloat(new URLSearchParams(location.search).get("scale"));
    return isFinite(v) && v > 0 ? v : 1;
  })();

  // 若某个模型导出朝向与其他模型不同，可在对应项加上 baseRot，例如 baseRot: "180 0 0"
  const chapters = [
    { number: 1, page: 2, targetIndex: 0, model: "Scene 1.glb", scale: 0.1, baseRot: "0 0 0" },
    { number: 2, page: 3, targetIndex: 1, model: "Scene 2.glb", scale: 0.1, baseRot: "0 0 0" },
    { number: 3, page: 4, targetIndex: 2, model: "Scene3.glb", scale: 0.2, baseRot: "0 0 0" },
    { number: 4, page: 5, targetIndex: 3, model: "Scene 4.glb", scale: 0.2, baseRot: "0 0 0" },
    { number: 5, page: 6, targetIndex: 4, model: "scene5.glb", scale: 0.2, baseRot: "0 0 0" },
    { number: 6, page: 7, targetIndex: 5, model: "Scene 6.glb", scale: 0.2, baseRot: "0 0 0" },
    { number: 7, page: 8, targetIndex: 6, model: "scene7.glb", scale: 0.05, baseRot: "0 0 0" },
    { number: 8, page: 9, targetIndex: 7, model: "scene8.glb", scale: 0.05, baseRot: "0 0 0" },
    { number: 9, page: 10, targetIndex: 8, model: "scene9.glb", scale: 0.05, baseRot: "0 0 0" },
    { number: 10, page: 11, targetIndex: 9, model: "Scene 10.glb", scale: 0.05, baseRot: "0 0 0" },
    { number: 11, page: 12, targetIndex: 10, model: "scene 11.glb", scale: 0.08, baseRot: "0 0 0" },
    { number: 12, page: 13, targetIndex: 11, model: "scene 12.glb", scale: 0.05, baseRot: "0 0 0" }
  ].map((chapter) => ({
    ...chapter,
    id: `target-${chapter.targetIndex}`,
    title: `Scene ${chapter.number}`,
    pageLabel: `Page ${String(chapter.page).padStart(2, "0")}`,
    viewYaw: INITIAL_VIEW_YAW,
    viewPitch: INITIAL_VIEW_PITCH,
    viewZoom: INITIAL_VIEW_ZOOM,
    centerOffset: { x: 0, y: 0, z: 0.01 }
  }));

  let currentLang = "en";
  let activeChapter = null;
  let audioRequestId = 0;
  let arReady = false;
  let watchdog = null;
  let prefetchComplete = false;
  const preloadFailures = new Set();

  function assetUrl(relative) {
    return new URL(relative, location.href).href;
  }

  /* ---------- 3.5 center alignment & camera-relative view orbit/zoom ---------- */
  function getBaseScale(chapter) {
    return (chapter ? chapter.scale : 0.1) * MODEL_SCALE;
  }

  function clampPitch(value) {
    return Math.max(MIN_PITCH, Math.min(MAX_PITCH, value));
  }

  function centerModelInRig(chapter, modelEl) {
    if (!chapter || !modelEl || !modelEl.object3D || !window.THREE) return;
    const THREE = window.THREE;
    const obj = modelEl.object3D;

    obj.position.set(0, 0, 0.01);
    obj.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return;

    const center = new THREE.Vector3();
    box.getCenter(center);

    const parent = obj.parent;
    const localCenter = parent ? parent.worldToLocal(center.clone()) : center.clone();

    const offsetX = obj.position.x - localCenter.x;
    const offsetY = obj.position.y - localCenter.y;
    const offsetZ = 0.01 - localCenter.z;

    chapter.centerOffset = { x: offsetX, y: offsetY, z: offsetZ };
    obj.position.set(offsetX, offsetY, offsetZ);
    obj.updateMatrixWorld(true);
  }

  function applyViewTransform(chapter) {
    if (!chapter || !chapter.rigEl || !chapter.el) return;
    const clampedZoom = Math.min(MAX_ZOOM_FACTOR, Math.max(MIN_ZOOM_FACTOR, chapter.viewZoom || 1));
    chapter.viewZoom = clampedZoom;

    chapter.rigEl.setAttribute("position", "0 0 0");

    const baseS = getBaseScale(chapter);
    const off = chapter.centerOffset || { x: 0, y: 0, z: 0.01 };
    const baseRot = chapter.baseRot || "0 0 0";
    chapter.el.setAttribute("position", `${off.x} ${off.y} ${off.z}`);
    chapter.el.setAttribute("rotation", baseRot);
    chapter.el.setAttribute("scale", `${baseS} ${baseS} ${baseS}`);

    const yaw = chapter.viewYaw ?? INITIAL_VIEW_YAW;
    const pitch = clampPitch(chapter.viewPitch ?? INITIAL_VIEW_PITCH);
    chapter.viewPitch = pitch;
    const distScale = 1 / clampedZoom;
    chapter.rigEl.setAttribute("rotation", `${pitch} ${yaw} 0`);
    chapter.rigEl.setAttribute("scale", `${distScale} ${distScale} ${distScale}`);
  }

  function resetViewTransform(chapter) {
    if (!chapter) return;
    chapter.viewYaw = INITIAL_VIEW_YAW;
    chapter.viewPitch = INITIAL_VIEW_PITCH;
    chapter.viewZoom = INITIAL_VIEW_ZOOM;
    applyViewTransform(chapter);
  }

  function getTouchDistance(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  }

  let isOrbiting = false;
  let lastX = 0;
  let lastY = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  function setupViewGestures() {
    const targetArea = sceneEl.canvas || sceneEl;

    targetArea.addEventListener("touchstart", (e) => {
      if (!activeChapter || !activeChapter.rigEl) return;
      if (e.touches.length === 1) {
        isOrbiting = true;
        pinchStartDist = 0;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      } else if (e.touches.length >= 2) {
        isOrbiting = false;
        pinchStartDist = getTouchDistance(e.touches[0], e.touches[1]);
        pinchStartZoom = activeChapter.viewZoom || 1;
      }
    }, { passive: true });

    targetArea.addEventListener("touchmove", (e) => {
      if (!activeChapter || !activeChapter.rigEl) return;
      if (e.touches.length === 1 && isOrbiting) {
        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;
        const dx = x - lastX;
        const dy = y - lastY;
        lastX = x;
        lastY = y;

        activeChapter.viewYaw = ((activeChapter.viewYaw || 0) - dx * ORBIT_SPEED) % 360;
        activeChapter.viewPitch = clampPitch((activeChapter.viewPitch || 0) - dy * ORBIT_SPEED);
        applyViewTransform(activeChapter);
      } else if (e.touches.length >= 2 && pinchStartDist > 0) {
        const dist = getTouchDistance(e.touches[0], e.touches[1]);
        if (dist > 0) {
          activeChapter.viewZoom = pinchStartZoom * (pinchStartDist / dist);
          applyViewTransform(activeChapter);
        }
      }
    }, { passive: true });

    targetArea.addEventListener("touchend", (e) => {
      if (e.touches.length === 0) {
        isOrbiting = false;
        pinchStartDist = 0;
      } else if (e.touches.length === 1) {
        pinchStartDist = 0;
        isOrbiting = true;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      }
    }, { passive: true });

    // Desktop mouse drag to orbit viewing angle
    targetArea.addEventListener("mousedown", (e) => {
      if (!activeChapter || !activeChapter.rigEl || e.button !== 0) return;
      isOrbiting = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    window.addEventListener("mousemove", (e) => {
      if (!isOrbiting || !activeChapter || !activeChapter.rigEl) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      activeChapter.viewYaw = ((activeChapter.viewYaw || 0) - dx * ORBIT_SPEED) % 360;
      activeChapter.viewPitch = clampPitch((activeChapter.viewPitch || 0) - dy * ORBIT_SPEED);
      applyViewTransform(activeChapter);
    });

    window.addEventListener("mouseup", () => {
      isOrbiting = false;
    });

    // Desktop wheel to zoom viewing distance
    targetArea.addEventListener("wheel", (e) => {
      if (!activeChapter || !activeChapter.rigEl) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? -WHEEL_ZOOM_STEP : WHEEL_ZOOM_STEP;
      activeChapter.viewZoom = (activeChapter.viewZoom || 1) + delta;
      applyViewTransform(activeChapter);
    }, { passive: false });
  }

  if (sceneEl.hasLoaded) setupViewGestures();
  else sceneEl.addEventListener("loaded", setupViewGestures, { once: true });

  /* ---------- 4. model loading and background preparation ---------- */
  function createModelRig(chapter, src) {
    const rigEl = document.createElement("a-entity");
    rigEl.classList.add("chapter-view-rig");
    rigEl.setAttribute("position", "0 0 0");
    rigEl.setAttribute("rotation", `${INITIAL_VIEW_PITCH} ${INITIAL_VIEW_YAW} 0`);
    rigEl.setAttribute("scale", "1 1 1");

    const modelEl = document.createElement("a-gltf-model");
    let resolveModelReady;
    let rejectModelReady;
    chapter.modelReady = new Promise((resolve, reject) => {
      resolveModelReady = resolve;
      rejectModelReady = reject;
    });
    modelEl.classList.add("chapter-model");
    modelEl.setAttribute("position", "0 0 0.01");
    modelEl.setAttribute("rotation", chapter.baseRot || "0 0 0");
    const s = getBaseScale(chapter);
    modelEl.setAttribute("scale", `${s} ${s} ${s}`);
    modelEl.setAttribute("animation-mixer", "loop: repeat");
    modelEl.addEventListener("model-loaded", () => {
      chapter.ready = true;
      centerModelInRig(chapter, modelEl);
      applyViewTransform(chapter);
      log(`model loaded & centered: ${chapter.model}`);
      preloadFailures.delete(chapter.model);
      if (chapter.blobUrl) {
        URL.revokeObjectURL(chapter.blobUrl);
        chapter.blobUrl = null;
      }
      resolveModelReady(modelEl);
      if (activeChapter === chapter) setStatus(`${chapter.pageLabel} detected`);
      else if (prefetchComplete && preloadFailures.size === 0) setStatus(ALL_SCENES_READY_TEXT);
    });
    modelEl.addEventListener("model-error", () => {
      chapter.ready = false;
      log(`model failed: ${chapter.model}`);
      if (activeChapter === chapter) setStatus(`${chapter.pageLabel} detected — model failed to load`);
      rejectModelReady(new Error(`Model failed to load: ${chapter.model}`));
    });
    modelEl.setAttribute("src", src);

    rigEl.appendChild(modelEl);
    rigEl.setAttribute("visible", false);
    chapter.el = modelEl;
    return rigEl;
  }

  function loadModel(chapter) {
    if (chapter.loading) return chapter.loading;

    const url = assetUrl(`assets/models/${encodeURIComponent(chapter.model)}`);
    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return null;

    chapter.loading = (async () => {
      log(`model request: ${chapter.model}`);
      const response = await fetch(url, { cache: "force-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const total = Number(response.headers.get("content-length")) || 0;
      let blob;

      if (response.body && typeof response.body.getReader === "function") {
        const reader = response.body.getReader();
        const chunks = [];
        let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value);
          received += value.length;
          if (total && activeChapter === chapter) {
            setStatus(`Downloading ${chapter.title}… ${Math.min(99, Math.round((received / total) * 100))}%`);
          }
        }
        blob = new Blob(chunks, { type: "model/gltf-binary" });
      } else {
        blob = await response.blob();
      }

      chapter.blobUrl = URL.createObjectURL(blob);
      const rigEl = createModelRig(chapter, chapter.blobUrl);
      chapter.rigEl = rigEl;
      targetEl.appendChild(rigEl);
      if (activeChapter === chapter) {
        applyViewTransform(chapter);
        rigEl.setAttribute("visible", true);
      }
      await chapter.modelReady;
      return chapter.el;
    })().catch((error) => {
      chapter.loading = null;
      chapter.ready = false;
      if (chapter.rigEl) {
        chapter.rigEl.remove();
        chapter.rigEl = null;
      }
      chapter.el = null;
      if (chapter.blobUrl) {
        URL.revokeObjectURL(chapter.blobUrl);
        chapter.blobUrl = null;
      }
      log(`model error: ${chapter.model} ${error.message}`);
      if (activeChapter === chapter) setStatus(`${chapter.pageLabel} detected — model failed to load`);
      return null;
    });

    return chapter.loading;
  }

  /* ---------- 5. narration ---------- */
  function stopAudio() {
    if (!audioEl) return;
    audioRequestId++;
    audioEl.pause();
    audioEl.removeAttribute("src");
    audioEl.load();
  }

  function chapterAudioUrl(chapter, lang) {
    const suffix = { en: "E", ms: "M", iba: "I" }[lang];
    if (!suffix) return null;
    return assetUrl(`assets/audio/${encodeURIComponent(`CERITA SCENE ${chapter.number} (${suffix}).mp3`)}`);
  }

  function playChapterAudio(chapter) {
    if (!audioEl || typeof audioEl.play !== "function" || !chapter) return;
    const src = chapterAudioUrl(chapter, currentLang);
    if (!src) {
      stopAudio();
      setStatus(`${chapter.pageLabel} detected — narration is not available`);
      return;
    }
    const requestId = ++audioRequestId;
    const requestedLang = currentLang;
    audioEl.pause();
    audioEl.src = src;
    audioEl.currentTime = 0;
    audioEl.play().catch((error) => {
      if (requestId !== audioRequestId || activeChapter !== chapter || currentLang !== requestedLang) return;
      // iOS blocks audio until the user has touched the screen once.
      if (error.name === "NotAllowedError") {
        log("narration blocked by autoplay policy");
        setStatus(`${chapter.pageLabel} detected — tap the screen to hear the story`);
      } else {
        log(`narration failed: ${error.message}`);
        setStatus(`${chapter.pageLabel} detected — narration failed to play`);
      }
    });
  }

  if (audioEl) {
    audioEl.addEventListener("error", () => {
      if (!activeChapter || !audioEl.currentSrc) return;
      log(`narration failed to load: ${audioEl.currentSrc}`);
      setStatus(`${activeChapter.pageLabel} detected — ${currentLang} narration failed to load`);
    });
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
    if (!targetEl) {
      log(`missing target element ${chapter.id}`);
      return;
    }

    targetEl.addEventListener("targetFound", () => {
      log(`targetFound ${chapter.id} (${chapter.model})`);
      if (activeChapter && activeChapter !== chapter) {
        const previousRig = activeChapter.rigEl;
        if (previousRig) previousRig.setAttribute("visible", false);
        if (audioEl) audioEl.pause();
      }

      const wasActive = activeChapter === chapter;
      activeChapter = chapter;
      if (!wasActive) {
        resetViewTransform(chapter);
      }

      if (chapter.rigEl && chapter.ready) {
        applyViewTransform(chapter);
        chapter.rigEl.setAttribute("visible", true);
        setStatus(`${chapter.pageLabel} detected`);
      } else if (chapter.rigEl) {
        applyViewTransform(chapter);
        chapter.rigEl.setAttribute("visible", true);
        setStatus(`Loading ${chapter.title}…`);
      } else {
        setStatus(`Loading ${chapter.title}…`);
        loadModel(chapter);
      }

      if (!wasActive) playChapterAudio(chapter);
    });

    targetEl.addEventListener("targetLost", () => {
      log(`targetLost ${chapter.id}`);
      if (chapter.rigEl) chapter.rigEl.setAttribute("visible", false);
      if (activeChapter === chapter) {
        activeChapter = null;
        isOrbiting = false;
        pinchStartDist = 0;
        if (audioEl) audioEl.pause();
        setStatus(prefetchComplete
          ? (preloadFailures.size ? `${preloadFailures.size} scene(s) need loading — check connection` : ALL_SCENES_READY_TEXT)
          : READY_TEXT);
      }
    });
  });

  sceneEl.addEventListener("arReady", () => {
    clearTimeout(watchdog);
    arReady = true;
    log("arReady");
    gate.classList.remove("on");
    setStatus(READY_TEXT);
    prefetchAllModels();
  });

  sceneEl.addEventListener("arError", (event) => {
    clearTimeout(watchdog);
    const error = event && event.detail && event.detail.error;
    const detail = typeof error === "string"
      ? error
      : error && error.message
        ? `${error.name || "Error"}: ${error.message}`
        : event && event.detail
          ? String(event.detail)
          : "unknown";
    log(`arError ${detail}`);
    showFailure("The AR engine could not start the camera.", detail);
  });

  function showFailure(title, detail) {
    mount();
    gateTitle.textContent = title;
    gateMsg.textContent = "Allow camera access, then reload the page.";
    gateDetail.textContent = detail || "";
    gate.classList.add("on");
    setStatus("Camera failed — see message");
  }

  /* ---------- 6.5 prepare every model after the camera is ready ---------- */
  let prefetchStarted = false;

  function updatePrefetchStatus(done, total) {
    if (activeChapter) return;
    if (done >= total) {
      prefetchComplete = true;
      setStatus(preloadFailures.size
        ? `${preloadFailures.size} scene(s) failed to preload — scan to retry`
        : ALL_SCENES_READY_TEXT);
      return;
    }
    setStatus(`Preparing 3D scenes… ${done}/${total}`);
  }

  function prefetchAllModels() {
    if (prefetchStarted) return;
    prefetchStarted = true;
    const queue = chapters.slice();
    const total = queue.length;
    let index = 0;
    let done = 0;
    const MAX_CONCURRENT_LOADS = 2;

    async function loadNextModel() {
      while (index < queue.length) {
        const chapter = queue[index++];
        const model = await loadModel(chapter);
        if (!model) preloadFailures.add(chapter.model);
        done++;
        updatePrefetchStatus(done, total);
      }
    }

    if (total) {
      setStatus(`Preparing 3D scenes… 0/${total}`);
      const workers = Math.min(MAX_CONCURRENT_LOADS, total);
      Promise.all(Array.from({ length: workers }, () => loadNextModel()))
        .catch((error) => {
          log(`model preparation failed: ${error.message}`);
          setStatus("Some 3D scenes could not be prepared — scan to retry");
        });
    }
  }

  /* ---------- 7. auto start ---------- */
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

  let started = false;

  function startScanner() {
    if (started) return;
    started = true;

    const problems = environmentProblems();
    if (problems.length) {
      started = false;
      showFailure("The camera cannot be opened here.", problems.join("\n"));
      return;
    }

    setStatus("Opening camera…");

    if (!startArReal) {
      const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
      if (system && typeof system.start === "function") startArReal = system.start.bind(system);
    }
    if (!startArReal) {
      started = false;
      showFailure("The AR engine did not load.", "MindAR failed to initialise. Check your connection and reload.");
      return;
    }

    try {
      startArReal();
    } catch (error) {
      started = false;
      log(`scanner start failed: ${error.message}`);
      showFailure("The AR engine could not start the camera.", error.message);
      return;
    }

    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (!arReady) {
        setStatus("Still starting — waiting for the target file and camera");
        log("watchdog: arReady not fired after 25s");
      }
    }, 25000);
  }

  function autoStart() {
    const kick = () => setTimeout(startScanner, 150);
    if (sceneEl.renderStarted) kick();
    else {
      sceneEl.addEventListener("renderstart", kick, { once: true });
      // Safety net: some builds never emit renderstart on the very first frame.
      setTimeout(() => {
        if (!started && !arReady) kick();
      }, 1200);
    }
  }

  // If the tab was opened in the background, the very first attempt may have
  // been throttled. Try once more when the page becomes visible.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !arReady && !started && !gate.classList.contains("on")) {
      startScanner();
    }
  });

  log(`ready (debug=${DEBUG})`);
})();
