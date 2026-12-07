document.addEventListener("DOMContentLoaded", () => {
  const statusPill = document.getElementById("status-pill");
  const infoCard = document.getElementById("info-card");
  const chapterTitle = document.getElementById("chapter-title");
  const chapterDesc = document.getElementById("chapter-desc");
  const replayBtn = document.getElementById("replay-btn");
  const langButtons = document.querySelectorAll(".lang-btn");
  const audioEl = document.getElementById("narration-audio");

  let currentLang = "en";
  let activeChapter = null;

  const chapters = [
    {
      id: "target-0",
      status: "Page 01 Detected",
      title: {
        en: "Chapter 1: The Beginning",
        ms: "Bab 1: Permulaan",
        dtp: "Batos 1: Kopuulon"
      },
      desc: {
        en: "English narration for Chapter 1.",
        ms: "Penceritaan Bahasa Melayu untuk Bab 1.",
        dtp: "Pomorunan boros Dusun montok Batos 1."
      },
      audio: {
        en: "./assets/audio/p1-en.mp3",
        ms: "./assets/audio/p1-ms.mp3",
        dtp: "./assets/audio/p1-dtp.mp3"
      }
    },
    {
      id: "target-1",
      status: "Page 02 Detected",
      title: {
        en: "Chapter 2: The Journey",
        ms: "Bab 2: Pengembaraan",
        dtp: "Batos 2: Pamanahon"
      },
      desc: {
        en: "English narration for Chapter 2.",
        ms: "Penceritaan Bahasa Melayu untuk Bab 2.",
        dtp: "Pomorunan boros Dusun montok Batos 2."
      },
      audio: {
        en: "./assets/audio/p2-en.mp3",
        ms: "./assets/audio/p2-ms.mp3",
        dtp: "./assets/audio/p2-dtp.mp3"
      }
    },
    {
      id: "target-2",
      status: "Page 03 Detected",
      title: {
        en: "Chapter 3: The Finale",
        ms: "Bab 3: Pengakhiran",
        dtp: "Batos 3: Kohompiton"
      },
      desc: {
        en: "English narration for Chapter 3.",
        ms: "Penceritaan Bahasa Melayu untuk Bab 3.",
        dtp: "Pomorunan boros Dusun montok Batos 3."
      },
      audio: {
        en: "./assets/audio/p3-en.mp3",
        ms: "./assets/audio/p3-ms.mp3",
        dtp: "./assets/audio/p3-dtp.mp3"
      }
    }
  ];

  function playChapterAudio(chapter) {
    if (!chapter) return;
    const src = chapter.audio[currentLang];
    if (!src) return;

    audioEl.pause();
    audioEl.src = src;
    audioEl.currentTime = 0;
    audioEl.play().catch(() => {});
  }

  function stopAudio() {
    audioEl.pause();
    audioEl.currentTime = 0;
  }

  function renderChapterInfo(chapter) {
    if (!chapter) return;
    chapterTitle.textContent = chapter.title[currentLang] || chapter.title.en;
    chapterDesc.textContent = chapter.desc[currentLang] || chapter.desc.en;
  }

  langButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      currentLang = btn.dataset.lang;
      langButtons.forEach((b) => b.classList.toggle("active", b === btn));

      if (activeChapter) {
        renderChapterInfo(activeChapter);
        playChapterAudio(activeChapter);
      }
    });
  });

  replayBtn.addEventListener("click", () => {
    if (activeChapter) {
      playChapterAudio(activeChapter);
    }
  });

  chapters.forEach((chapter) => {
    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return;

    targetEl.addEventListener("targetFound", () => {
      activeChapter = chapter;
      statusPill.textContent = chapter.status;
      renderChapterInfo(chapter);
      infoCard.classList.remove("hidden");
      playChapterAudio(chapter);
    });

    targetEl.addEventListener("targetLost", () => {
      if (activeChapter && activeChapter.id === chapter.id) {
        activeChapter = null;
        statusPill.textContent = "Point camera at a page";
        infoCard.classList.add("hidden");
        stopAudio();
      }
    });
  });
});
