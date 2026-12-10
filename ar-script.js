document.addEventListener("DOMContentLoaded", () => {
  const statusPill = document.getElementById("status-pill");
  const langButtons = document.querySelectorAll(".lang-btn");
  const audioEl = document.getElementById("narration-audio");
  const sceneEl = document.querySelector("a-scene");
  const modelCache = document.getElementById("model-cache");

  let currentLang = "en";
  let activeChapter = null;
  let cameraReady = false;
  let modelsStarted = false;
  let loadedModelCount = 0;
  let failedChapter = null;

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
    title: `Scene ${chapter.number}`,
    audio: {
      en: `./assets/audio/CERITA%20SCENE%20${chapter.number}%20%28E%29.mp3`,
      ms: `./assets/audio/CERITA%20SCENE%20${chapter.number}%20%28M%29.mp3`
    }
  }));
  const models = new Map();

  function setStatus(message) {
    statusPill.textContent = message;
  }

  function updateReadyStatus() {
    if (activeChapter) return;

    if (failedChapter) {
      setStatus(`Could not load the model for ${failedChapter.title}`);
    } else if (cameraReady && loadedModelCount === chapters.length) {
      setStatus("Ready — scan a story target");
    } else if (cameraReady) {
      setStatus(`Camera ready — preparing models ${loadedModelCount}/${chapters.length}`);
    } else {
      setStatus("Starting camera and preparing models");
    }
  }

  function stopAudio() {
    audioEl.pause();
    audioEl.removeAttribute("src");
    audioEl.load();
  }

  function playChapterAudio(chapter) {
    if (!chapter) return;

    if (currentLang === "iba") {
      stopAudio();
      setStatus(`${chapter.status} — Iban narration is not available yet`);
      return;
    }

    const requestedLang = currentLang;
    const src = chapter.audio[requestedLang];
    if (!src) {
      setStatus(`No ${requestedLang} narration is available for ${chapter.title}`);
      return;
    }

    audioEl.pause();
    audioEl.src = src;
    audioEl.currentTime = 0;
    audioEl.play().then(() => {
      if (activeChapter === chapter && currentLang === requestedLang) {
        setStatus(chapter.status);
      }
    }).catch((error) => {
      if (activeChapter !== chapter || currentLang !== requestedLang) return;

      if (error.name === "NotAllowedError") {
        setStatus("Tap the scanned target again to start narration");
      } else {
        setStatus(`Could not play narration for ${chapter.title}`);
        console.error("Narration playback failed:", error);
      }
    });
  }

  function showChapterModel(chapter) {
    const targetEl = document.getElementById(chapter.id);
    const modelEl = models.get(chapter.number);
    if (!modelEl || !modelEl.hasLoaded) return false;
    if (modelEl.parentElement !== targetEl) targetEl.appendChild(modelEl);

    modelEl.setAttribute("visible", true);
    return true;
  }

  function hideChapterModel(chapter) {
    const modelEl = models.get(chapter.number);
    if (!modelEl || modelEl.parentElement === modelCache) return;

    modelEl.setAttribute("visible", false);
    modelCache.appendChild(modelEl);
  }

  function preloadChapterModel(chapter) {
    const modelEl = document.createElement("a-gltf-model");
    modelEl.classList.add("chapter-model");
    modelEl.setAttribute("src", `./assets/models/${encodeURIComponent(chapter.model)}`);
    modelEl.setAttribute("position", "0 0 0.01");
    modelEl.setAttribute("rotation", "0 0 0");
    modelEl.setAttribute("scale", `${chapter.scale} ${chapter.scale} ${chapter.scale}`);
    modelEl.setAttribute("visible", false);
    modelEl.setAttribute("animation-mixer", "loop: repeat");
    models.set(chapter.number, modelEl);

    modelEl.addEventListener("model-loaded", () => {
      modelEl.hasLoaded = true;
      loadedModelCount += 1;
      updateReadyStatus();
      if (activeChapter === chapter && showChapterModel(chapter)) {
        setStatus(currentLang === "iba"
          ? `${chapter.status} — Iban narration is not available yet`
          : chapter.status);
      }
    });
    modelEl.addEventListener("model-error", (event) => {
      failedChapter = chapter;
      if (activeChapter === chapter) {
        setStatus(`Could not load the model for ${chapter.title}`);
      } else {
        updateReadyStatus();
      }
      console.error(`Model loading failed for ${chapter.title}:`, event.detail);
    });

    modelCache.appendChild(modelEl);
  }

  audioEl.loop = true;
  audioEl.preload = "auto";

  langButtons.forEach((button) => {
    button.addEventListener("click", () => {
      currentLang = button.dataset.lang;
      langButtons.forEach((item) => item.classList.toggle("active", item === button));

      if (activeChapter) {
        playChapterAudio(activeChapter);
      }
    });
  });

  audioEl.addEventListener("error", () => {
    if (activeChapter && currentLang !== "iba") {
      setStatus(`Could not load narration for ${activeChapter.title}`);
      console.error("Narration audio failed to load:", audioEl.error);
    }
  });

  chapters.forEach((chapter) => {
    const targetEl = document.getElementById(chapter.id);
    targetEl.addEventListener("targetFound", () => {
      if (!models.has(chapter.number)) preloadChapterModel(chapter);

      if (activeChapter !== chapter) {
        if (activeChapter) {
          stopAudio();
          hideChapterModel(activeChapter);
        }

        activeChapter = chapter;
        playChapterAudio(chapter);
      }

      setStatus(chapter.status);
      if (!showChapterModel(chapter)) setStatus(`Preparing ${chapter.title}...`);
    });

    targetEl.addEventListener("targetLost", () => {
      if (activeChapter === chapter) {
        hideChapterModel(chapter);
      }
    });
  });

  sceneEl.addEventListener("arReady", () => {
    cameraReady = true;
    updateReadyStatus();
    if (modelsStarted) return;

    modelsStarted = true;
    chapters.forEach(preloadChapterModel);
  });

  sceneEl.addEventListener("arError", (event) => {
    setStatus("Scanner failed to start. Check camera access and the target file.");
    console.error("MindAR failed to start:", event.detail);
  });

  window.addEventListener("unhandledrejection", (event) => {
    const error = event.reason;
    if (error instanceof TypeError && error.message === "Failed to fetch") {
      setStatus("Could not load a scanner asset. Ensure all project assets are published.");
      console.error("Scanner asset fetch failed:", error);
    } else if (error instanceof RangeError) {
      setStatus("A scanner asset is invalid or incomplete.");
      console.error("Scanner asset could not be decoded:", error);
    } else if (error && error.name === "NotAllowedError") {
      setStatus("Camera access was denied. Allow camera permission and reload.");
      console.error("Camera access was denied:", error);
    }
  });
});
