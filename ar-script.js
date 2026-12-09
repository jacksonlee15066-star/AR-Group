document.addEventListener("DOMContentLoaded", () => {
  const statusPill = document.getElementById("status-pill");
  const infoCard = document.getElementById("info-card");
  const chapterTitle = document.getElementById("chapter-title");
  const chapterDesc = document.getElementById("chapter-desc");
  const replayBtn = document.getElementById("replay-btn");
  const langButtons = document.querySelectorAll(".lang-btn");
  const audioEl = document.getElementById("narration-audio");
  const sceneEl = document.querySelector("a-scene");

  let currentLang = "en";
  let activeChapter = null;

  const chapters = [
    { number: 1, page: 2, model: "Scene 1.glb", scale: 0.0011 },
    { number: 2, page: 3, model: "Scene 2.glb", scale: 0.001 },
    { number: 3, page: 4, model: "Scene3.glb", scale: 0.13 },
    { number: 4, page: 5, model: "Scene 4.glb", scale: 0.18 },
    { number: 5, page: 6, model: "scene5.glb", scale: 0.015 },
    { number: 6, page: 7, model: "Scene 6.glb", scale: 0.16 },
    { number: 7, page: 8, model: "scene7.glb", scale: 0.015 },
    { number: 8, page: 9, model: "scene8.glb", scale: 0.015 },
    { number: 9, page: 10, model: "scene9.glb", scale: 0.015 },
    { number: 11, page: 11, model: "scene 11.glb", scale: 0.0022 },
    { number: 12, page: 12, model: "scene 12.glb", scale: 0.16 }
  ].map((chapter, index) => ({
    ...chapter,
    id: `target-${index}`,
    status: `Page ${String(chapter.page).padStart(2, "0")} detected`,
    title: `Scene ${chapter.number}`,
    audio: {
      en: `./CERITA%20SCENE%20${chapter.number}%20%28E%29.mp3`,
      ms: `./CERITA%20SCENE%20${chapter.number}%20%28M%29.mp3`
    }
  }));

  function setStatus(message) {
    statusPill.textContent = message;
  }

  function stopAudio() {
    audioEl.pause();
    audioEl.removeAttribute("src");
    audioEl.load();
  }

  function renderChapterInfo(chapter) {
    chapterTitle.textContent = chapter.title;
    chapterDesc.textContent = currentLang === "iba"
      ? "The model is available. Iban narration will be added when the audio is ready."
      : `${currentLang === "en" ? "English" : "Malay"} narration for ${chapter.title}.`;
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
        setStatus("Tap Replay to start narration");
      } else {
        setStatus(`Could not play narration for ${chapter.title}`);
        console.error("Narration playback failed:", error);
      }
    });
  }

  function showChapterModel(chapter) {
    const targetEl = document.getElementById(chapter.id);
    if (targetEl.querySelector(".chapter-model")) return;

    const modelEl = document.createElement("a-gltf-model");
    modelEl.classList.add("chapter-model");
    modelEl.setAttribute("src", `./optimized-models/${encodeURIComponent(chapter.model)}`);
    modelEl.setAttribute("position", "0 0 0.1");
    modelEl.setAttribute("rotation", "0 0 0");
    modelEl.setAttribute("scale", `${chapter.scale} ${chapter.scale} ${chapter.scale}`);
    modelEl.setAttribute("animation-mixer", "loop: repeat");
    modelEl.addEventListener("model-error", (event) => {
      if (activeChapter === chapter) {
        setStatus(`Could not load the model for ${chapter.title}`);
      }
      console.error(`Model loading failed for ${chapter.title}:`, event.detail);
    });
    targetEl.appendChild(modelEl);
  }

  function hideChapterModel(chapter) {
    const targetEl = document.getElementById(chapter.id);
    const modelEl = targetEl.querySelector(".chapter-model");
    if (modelEl) modelEl.remove();
  }

  langButtons.forEach((button) => {
    button.addEventListener("click", () => {
      currentLang = button.dataset.lang;
      langButtons.forEach((item) => item.classList.toggle("active", item === button));

      if (activeChapter) {
        renderChapterInfo(activeChapter);
        playChapterAudio(activeChapter);
      }
    });
  });

  replayBtn.addEventListener("click", () => {
    if (activeChapter) playChapterAudio(activeChapter);
  });

  audioEl.addEventListener("error", () => {
    if (activeChapter && currentLang !== "iba") {
      setStatus(`Could not load narration for ${activeChapter.title}`);
      console.error("Narration audio failed to load:", audioEl.error);
    }
  });

  chapters.forEach((chapter) => {
    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return;

    targetEl.addEventListener("targetFound", () => {
      if (activeChapter && activeChapter !== chapter) {
        stopAudio();
        hideChapterModel(activeChapter);
      }

      activeChapter = chapter;
      setStatus(chapter.status);
      renderChapterInfo(chapter);
      infoCard.classList.remove("hidden");
      showChapterModel(chapter);
      playChapterAudio(chapter);
    });

    targetEl.addEventListener("targetLost", () => {
      if (activeChapter !== chapter) return;

      activeChapter = null;
      setStatus("Scan a story page (2–12)");
      infoCard.classList.add("hidden");
      stopAudio();
      hideChapterModel(chapter);
    });
  });

  sceneEl.addEventListener("arReady", () => {
    setStatus("Camera ready — scan a story page (2–12)");
  });

  sceneEl.addEventListener("arError", (event) => {
    setStatus("Scanner failed to start. Check camera access and scene 1.mind.");
    console.error("MindAR failed to start:", event.detail);
  });

  window.addEventListener("unhandledrejection", (event) => {
    const error = event.reason;
    if (error instanceof TypeError && error.message === "Failed to fetch") {
      setStatus("Could not load scene 1.mind. Ensure it is published with the site.");
      console.error("MindAR could not fetch scene 1.mind:", error);
    } else if (error instanceof RangeError) {
      setStatus("The scene 1.mind file is invalid or incomplete.");
      console.error("MindAR could not decode scene 1.mind:", error);
    } else if (error && error.name === "NotAllowedError") {
      setStatus("Camera access was denied. Allow camera permission and reload.");
      console.error("Camera access was denied:", error);
    }
  });
});
