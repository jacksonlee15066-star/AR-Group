/*
 * AR Scanner — mobile fix v2 (drop-in replacement for ar-script.js)
 * ---------------------------------------------------------------
 * Self-contained: injects its own status/error UI, so ar.html needs no change.
 *
 * Behaviour:
 * 1. The camera opens BY ITSELF as soon as this page loads — no extra button.
 *    (MindAR's own auto-start is replaced by a version that first asks for the
 *    camera permission, so a denial produces a readable message instead of a
 *    silent black screen.)
 * 2. 3D models are downloaded only for the page that was actually recognised,
 *    with a live percentage in the status pill. The old code queued all 12 GLB
 *    files (~214 MB) the moment the camera came up, which froze/killed the tab.
 * 3. Every camera failure is explained on screen with a Retry button.
 * 4. ?debug=1 shows an event log for phone-side troubleshooting.
 */
(() => {
  "use strict";

  const sceneEl = document.querySelector("a-scene");
  if (!sceneEl) {
    console.error("[AR] no <a-scene> on this page");
    return;
  }

  const DEBUG = new URLSearchParams(location.search).has("debug");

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
        • Open this page in Safari (iPhone) or Chrome (Android) — in-app browsers block the camera.<br />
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

  // Global size multiplier applied on top of each chapter's calibrated scale.
  // Use ?scale=1.6 in the URL to temporarily override it.
  const MODEL_SCALE = (() => {
    const v = parseFloat(new URLSearchParams(location.search).get("scale"));
    return isFinite(v) && v > 0 ? v : 0.5;
  })();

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
    title: `Scene ${chapter.number}`,
    pageLabel: `Page ${String(chapter.page).padStart(2, "0")}`
  }));

  let currentLang = "en";
  let activeChapter = null;
  let arReady = false;
  let watchdog = null;

  function assetUrl(relative) {
    return new URL(relative, location.href).href;
  }

  /* ---------- 4. on-demand model loading with progress ---------- */
  function createModelEl(chapter, src) {
    const modelEl = document.createElement("a-gltf-model");
    modelEl.classList.add("chapter-model");
    modelEl.setAttribute("position", "0 0 0.01");
    modelEl.setAttribute("rotation", "0 0 0");
    const s = chapter.scale * MODEL_SCALE;
    modelEl.setAttribute("scale", `${s} ${s} ${s}`);
    modelEl.setAttribute("animation-mixer", "loop: repeat");
    modelEl.addEventListener("model-loaded", () => {
      chapter.ready = true;
      log(`model loaded: ${chapter.model}`);
      if (activeChapter === chapter) setStatus(`${chapter.pageLabel} detected`);
    });
    modelEl.addEventListener("model-error", () => {
      chapter.ready = false;
      chapter.loading = null;
      if (chapter.el === modelEl) chapter.el = null;
      log(`model failed: ${chapter.model}`);
      if (activeChapter === chapter) setStatus(`${chapter.pageLabel} detected — model failed to load`);
      modelEl.remove();
      if (chapter.blobUrl) {
        URL.revokeObjectURL(chapter.blobUrl);
        chapter.blobUrl = null;
      }
    });
    modelEl.setAttribute("src", src);
    modelEl.setAttribute("visible", false);
    return modelEl;
  }

  function loadModel(chapter) {
    if (chapter.loading) return chapter.loading;

    const url = assetUrl(`assets/models/${encodeURIComponent(chapter.model)}`);
    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return null;

    chapter.loading = (async () => {
      if (chapter.bytes) {
        log(`model from cache: ${chapter.model}`);
        chapter.blobUrl = URL.createObjectURL(new Blob([chapter.bytes], { type: "model/gltf-binary" }));
        const modelEl = createModelEl(chapter, chapter.blobUrl);
        chapter.el = modelEl;
        targetEl.appendChild(modelEl);
        if (activeChapter === chapter) modelEl.setAttribute("visible", true);
        return modelEl;
      }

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
      const modelEl = createModelEl(chapter, chapter.blobUrl);
      chapter.el = modelEl;
      targetEl.appendChild(modelEl);
      if (activeChapter === chapter) modelEl.setAttribute("visible", true);
      return modelEl;
    })().catch((error) => {
      chapter.loading = null;
      log(`model error: ${chapter.model} ${error.message}`);
      if (activeChapter === chapter) setStatus(`${chapter.pageLabel} detected — model failed to load`);
      return null;
    });

    return chapter.loading;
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
    if (!audioEl || typeof audioEl.play !== "function" || !chapter) return;
    const src = chapterAudioUrl(chapter, currentLang);
    if (!src) {
      stopAudio();
      setStatus(`${chapter.pageLabel} detected — Iban narration is not available yet`);
      return;
    }
    audioEl.pause();
    audioEl.src = src;
    audioEl.currentTime = 0;
    audioEl.play().catch((error) => {
      // iOS blocks audio until the user has touched the screen once.
      if (error.name === "NotAllowedError") {
        log("narration blocked by autoplay policy");
        setStatus(`${chapter.pageLabel} detected — tap the screen to hear the story`);
      }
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
        const previous = activeChapter.el;
        if (previous) previous.setAttribute("visible", false);
        if (audioEl) audioEl.pause();
      }

      const wasActive = activeChapter === chapter;
      activeChapter = chapter;

      if (chapter.el && chapter.ready) {
        chapter.el.setAttribute("visible", true);
        setStatus(`${chapter.pageLabel} detected`);
      } else if (chapter.el) {
        chapter.el.setAttribute("visible", true);
        setStatus(`Loading ${chapter.title}…`);
      } else {
        setStatus(`Loading ${chapter.title}…`);
        loadModel(chapter);
      }

      if (!wasActive) playChapterAudio(chapter);
    });

    targetEl.addEventListener("targetLost", () => {
      log(`targetLost ${chapter.id}`);
      if (chapter.el) chapter.el.setAttribute("visible", false);
      if (activeChapter === chapter) {
        activeChapter = null;
        if (audioEl) audioEl.pause();
        setStatus(READY_TEXT);
      }
    });
  });

  sceneEl.addEventListener("arReady", () => {
    clearTimeout(watchdog);
    arReady = true;
    log("arReady");
    gate.classList.remove("on");
    setStatus(READY_TEXT);
    prefetchAllModels();          // 相机好了就悄悄预取 12 个场景
  });

  sceneEl.addEventListener("arError", (event) => {
    clearTimeout(watchdog);
    let detail = "unknown";
    try {
      if (event && event.detail && event.detail.error) {
        const err = event.detail.error;
        detail = `${err.name || "Error"}: ${err.message || ""}`;
      } else if (event && event.detail) {
        detail = JSON.stringify(event.detail);
      }
    } catch (error) {
      detail = "unknown";
    }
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

  /* ---------- 6.5 后台预热全部模型 ----------
     相机一就绪就按 3 路并发把 12 个 GLB 悄悄拉到内存 + 浏览器缓存，
     扫到哪一页都直接秒出，不用等下载。 */
  let prefetchStarted = false;

  function updatePrefetchStatus(done, total) {
    if (activeChapter) return;                 // 已经在显示某一页，别抢文案
    if (done >= total) { setStatus(READY_TEXT); return; }
    setStatus(`Preparing 3D scenes… ${done}/${total}`);
  }

  function prefetchAllModels() {
    if (prefetchStarted) return;
    prefetchStarted = true;
    const queue = chapters.filter((c) => !c.bytes && c.model);
    const total = queue.length;
    let active = 0;
    let index = 0;
    let done = 0;
    const MAX = 3;

    function pump() {
      while (active < MAX && index < queue.length) {
        const chapter = queue[index++];
        active++;
        const url = assetUrl(`assets/models/${encodeURIComponent(chapter.model)}`);
        fetch(url, { cache: "force-cache", priority: "low" })
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
          .then((buf) => {
            chapter.bytes = buf;
            // 预取到的模型也让加载走内存，不再重复请求
            if (chapter.el && !chapter.ready) return;
          })
          .catch(() => {})
          .then(() => {
            active--;
            done++;
            updatePrefetchStatus(done, total);
            pump();
          });
      }
    }
    if (total) {
      setStatus(`Preparing 3D scenes… 0/${total}`);
      pump();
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

  let started = false;

  async function startScanner() {
    if (started) return;
    started = true;

    const problems = environmentProblems();
    if (problems.length) {
      started = false;
      showFailure("The camera cannot be opened here.", problems.join("\n"));
      return;
    }

    setStatus("Opening camera…");

    // Ask for the camera ourselves first: this is what turns a silent black
    // screen into a readable message, and it pre-grants the permission MindAR
    // is about to need.
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } }
      });
      stream.getTracks().forEach((track) => track.stop());
      log("permission granted");
    } catch (error) {
      started = false;
      log(`getUserMedia failed: ${error.name}`);
      showFailure("Camera access was blocked.", explainCameraError(error));
      return;
    }

    if (!startArReal) {
      const system = sceneEl.systems && sceneEl.systems["mindar-image-system"];
      if (system && typeof system.start === "function") startArReal = system.start.bind(system);
    }
    if (!startArReal) {
      started = false;
      showFailure("The AR engine did not load.", "MindAR failed to initialise. Check your connection and reload.");
      return;
    }

    setStatus("Starting scanner…");
    startArReal();

    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (!arReady) {
        setStatus("Still starting — the 9.8 MB target file is downloading");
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