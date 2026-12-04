document.addEventListener("DOMContentLoaded", () => {
  const statusPill = document.getElementById("status-pill");
  const infoCard = document.getElementById("info-card");
  const chapterTitle = document.getElementById("chapter-title");
  const chapterDesc = document.getElementById("chapter-desc");

  const chapters = [
    {
      id: "target-0",
      status: "Page 01 Detected",
      title: "Chapter 1: The Beginning",
      desc: "Move your phone around the page to inspect the 3D scene from different angles."
    },
    {
      id: "target-1",
      status: "Page 02 Detected",
      title: "Chapter 2: The Journey",
      desc: "Explore the landmark and its interactive elements."
    },
    {
      id: "target-2",
      status: "Page 03 Detected",
      title: "Chapter 3: The Finale",
      desc: "Final chapter scene unlocked."
    }
  ];

  chapters.forEach((chapter) => {
    const targetEl = document.getElementById(chapter.id);
    if (!targetEl) return;

    targetEl.addEventListener("targetFound", () => {
      statusPill.textContent = chapter.status;
      chapterTitle.textContent = chapter.title;
      chapterDesc.textContent = chapter.desc;
      infoCard.classList.remove("hidden");
    });

    targetEl.addEventListener("targetLost", () => {
      statusPill.textContent = "Point camera at a book page";
      infoCard.classList.add("hidden");
    });
  });
});