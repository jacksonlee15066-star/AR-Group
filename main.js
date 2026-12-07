document.addEventListener("DOMContentLoaded", () => {
  const bookPages = [
    {
      pageNumber: 1,
      image: "2.jpg",
      story: "Pada zaman dahulu, terdapat sebuah pokok ajaib yang tumbuh di tengah-tengah lautan. Buah daripada pokok tersebut dipercayai membawa tuah, rezeki dan hasil tanaman yang baik. Menurut cerita orang tua-tua, buah itu juga mempunyai kaitan dengan pengetahuan tentang waktu yang sesuai untuk menanam padi. Lenggai, seorang pemuda dari Kalimantan Barat yang sering mengalami nasib malang, bertekad mencari buah tersebut dengan harapan dapat mengubah nasibnya dan membantu masyarakat."
    },
    {
      pageNumber: 2,
      image: "3.jpg",
      story: "Setelah berbulan-bulan merentasi lautan, dia telah menjumpai pokok ajaib tersebut di tengah-tengah lautan. Tetapi malangnya, terdapat ribut taufan yang membuatkan kapalnya dilanda pusaran air yang kuat sehingga hampir tenggelam dan ribut yang. Dia berjaya menyelamatkan diri dengan berpaut pada sebatang pokok ajaib yang sangat besar dan kemudian dia berpaut pada sebatang dahan sebelum diselamatkan oleh seekor burung sangat besar. Burung tersebut membawanya ke daratan di sebuah tempat yang tidak dikenalinya."
    },
    {
      pageNumber: 3,
      image: "4.jpg",
      story: "Lenggai menemui sebuah rumah panjang yang didiami oleh tujuh orang adik-beradik perempuan. Dia diterima oleh mereka dan dibenarkan untuk tinggal bersama sementara waktu."
    },
    {
      pageNumber: 4,
      image: "5.jpg",
      story: "Secara tidak dijangka selepas tinggal di sana selama tiga bulan, Lenggai semakin rapat dengan adik bungsu bernama Bungsu Bintang Banyak lalu, mereka berkahwin dengan ada nya persetujuan daripada kakak-kakak Bungsu Bintang Banyak."
    },
    {
      pageNumber: 5,
      image: "6.jpg",
      story: "Setelah dua tahun kemudian mereka dikurniakan seorang anak lelaki bernama Selamuda."
    },
    {
      pageNumber: 6,
      image: "7.jpg",
      story: "Namun, sejak awal perkahwinan mereka, Lenggai telah diberi amaran daripada isterinya supaya tidak sekali-kali membuka sebuah tajau yang terletak di sudut rumah. “Wahai suamiku, berjanjilah kepada saya yang kau tidak sama sekali membuka penutup tajau ini. Jikalau kau membukanya juga, maka kejadian buruk akan berlaku nanti.” pesan Bungsu Bintang Banyak."
    },
    {
      pageNumber: 7,
      image: "8.jpg",
      story: "Pada suatu hari, ketika hanya Lenggai dan anaknya berada di rumah, rasa ingin tahu Lenggai yang memuncak mengatasi segala-galanya lalu Lenggai memberanikan diri membuka tajau tersebut dan betapa terkejutnya dia apabila melihat manusia sedang sibuk mengusahakan penanaman padi. Pada saat itu, Lenggai sedar bahawa mereka sebenarnya tinggal di alam lain."
    },
    {
      pageNumber: 8,
      image: "9.jpg",
      story: "Pada hari itu juga, setelah isteri dan keenam-enam kakaknya pulang dari sawah, Bungsu Bintang Banyak tahu Lenggai telah membuka tajau tersebut, kerana wajah Lenggai yang bimbang dan tidak banyak berbicara seperti selalu. “Suamiku, adakah engkau membuka tajau itu?”. Selepas berkali-kali ditanya oleh Bungsu Bintang Banyak untuk mendedahkan perkara sebenar, Lenggai pun memberitahu apa yang telah dia lakukan. “Isteriku, saya telah nampak manusia di bumi sedang mengusahakan penanaman padi melalui tajau itu dan saya telah menyadari yang saya berada di alam lain sekarang” jelas Lenggai."
    },
    {
      pageNumber: 9,
      image: "10.jpg",
      story: "Sebelum berpisah, kakak sulung mendedahkan rahsia besar. “Lengai, ketahuilah kamu bahawa kami ini berasal dari Bintang Tujuh dan tugas kami adalah dengan memberi petunjuk kepada petani tentang waktu yang sesuai untuk menanam padi dan apabila kegelapan sebelum terbitnya fajar, carilah kami. Jika peladang melihat bintang tujuh, mulakan menanam padi. Jika menanam pada waktu bintang tujuh tiada, tanaman peladang akan rosak.” kata kakak sulung isterinya."
    },
    {
      pageNumber: 10,
      image: "11.jpg",
      story: "Setelah diturunkan kembali ke bumi bersama Selamuda melalui tajau, Lenggai menceritakan pengalamannya kepada orang kampung serta menyampaikan pesan tentang Bintang Tujuh dan waktu yang sesuai untuk menanam padi."
    },
    {
      pageNumber: 11,
      image: "12.jpg",
      story: "Sejak itu, masyarakat mula memperhatikan kemunculan Bintang Tujuh sebagai petunjuk untuk memulakan kerja menanam padi dan mendapatkan hasil yang lebih baik. Lenggai akhirnya menyedari bahawa tuah sebenar bukanlah buah ajaib, tetapi ilmu yang dapat membawa rezeki dan manfaat kepada seluruh masyarakat."
    }
  ];

  const pagesGrid = document.getElementById("pages-grid");
  const modal = document.getElementById("reader-modal");
  const backdrop = document.getElementById("reader-backdrop");
  const closeBtn = document.getElementById("close-modal-btn");
  const prevBtn = document.getElementById("prev-page-btn");
  const nextBtn = document.getElementById("next-page-btn");
  const modalIndicator = document.getElementById("modal-page-indicator");
  const modalTitle = document.getElementById("modal-title");
  const modalImg = document.getElementById("modal-img");
  const modalStory = document.getElementById("modal-story");

  let activeIndex = 0;

  function getPageTitle(item, index) {
    const num = item.pageNumber || index + 1;
    if (item.title && typeof item.title === "string" && item.title.trim() && !item.title.includes("undefined")) {
      return item.title.trim();
    }
    return `Page ${num}`;
  }

function openReader(index) {
    activeIndex = index;
    const item = bookPages[activeIndex];
    if (!item) return;

    const pageNum = item.pageNumber || activeIndex + 1;
    const altText = `Story Page ${pageNum}`;

    if (modalIndicator) {
      modalIndicator.textContent = `${pageNum} / ${bookPages.length}`;
    }
    modalImg.src = item.image || "";
    modalImg.alt = altText;
    modalStory.textContent = item.story || "";

    prevBtn.disabled = activeIndex === 0;
    nextBtn.disabled = activeIndex === bookPages.length - 1;

    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeReader() {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
  }

  bookPages.forEach((item, index) => {
    const pageNum = item.pageNumber || index + 1;
    const altText = `Story Page ${pageNum}`;

    const card = document.createElement("article");
    card.className = "page-card";
    card.innerHTML = `
      <img src="${item.image || ""}" alt="${altText}" class="page-photo" loading="lazy" title="点击放大查看" />
      <div class="page-body">
        <p>${item.story || ""}</p>
      </div>
    `;

    const photoEl = card.querySelector(".page-photo");
    photoEl.addEventListener("click", () => openReader(index));

    pagesGrid.appendChild(card);
  });

  closeBtn.addEventListener("click", closeReader);
  backdrop.addEventListener("click", closeReader);

  prevBtn.addEventListener("click", () => {
    if (activeIndex > 0) openReader(activeIndex - 1);
  });

  nextBtn.addEventListener("click", () => {
    if (activeIndex < bookPages.length - 1) openReader(activeIndex + 1);
  });

  document.addEventListener("keydown", (e) => {
    if (modal.classList.contains("hidden")) return;
    if (e.key === "Escape") closeReader();
    if (e.key === "ArrowLeft" && activeIndex > 0) openReader(activeIndex - 1);
    if (e.key === "ArrowRight" && activeIndex < bookPages.length - 1) openReader(activeIndex + 1);
  });

  const sections = document.querySelectorAll("main section[id]");
  const navLinks = document.querySelectorAll(".nav-links a");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const activeId = entry.target.getAttribute("id");
        navLinks.forEach((link) => {
          link.classList.toggle("active", link.getAttribute("href") === `#${activeId}`);
        });
      });
    },
    { rootMargin: "-35% 0px -55% 0px" }
  );

  sections.forEach((section) => observer.observe(section));
});
