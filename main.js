<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AR Book — Interactive Storytelling</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>

  <header>
    <div class="nav-container">
      <a href="#" class="logo">AR Book Studio</a>
      <nav class="nav-links">
        <a href="#how-it-works">How It Works</a>
        <a href="#chapters">Book Pages</a>
        <a href="#about">About</a>
      </nav>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="hero-content">
        <span class="badge">Augmented Reality Group Assignment · 11 Pages</span>
        <h1>Bring Every Page of Our Book to Life</h1>
        <p>
          Point your phone camera at the illustrated pages of our physical book to unlock interactive 3D models, animations, and EN / BM / Dusun narration. Don't have the book? Download the PDF to scan or print.
        </p>
        <div class="cta-group">
          <a href="ar.html" class="btn-primary">Launch AR Scanner</a>
          <a href="Storybook TUJUH PERAWAN (A5) (1).pdf" download="AR-Storybook.pdf" class="btn-secondary">Download PDF</a>
          <a href="#how-it-works" class="btn-secondary">How to Use</a>
        </div>
      </div>

      <div class="hero-cover">
        <img src="1.jpg" alt="AR Storybook Cover" class="book-cover-img" />
      </div>
    </section>

    <section id="how-it-works">
      <h2 class="section-title">How It Works</h2>
      <p class="section-subtitle">Three simple steps to experience the AR book</p>
      <div class="steps-grid">
        <div class="card">
          <div class="step-num">1</div>
          <h3>Open the AR Scanner</h3>
          <p>Tap <strong>Launch AR Scanner</strong> on your phone and allow camera access, or tap <strong>Download PDF</strong> if you need a copy to scan.</p>
        </div>
        <div class="card">
          <div class="step-num">2</div>
          <h3>Choose Language &amp; Scan</h3>
          <p>Select <strong>EN</strong>, <strong>BM</strong>, or <strong>Dusun</strong> in the scanner and hold your camera steady over a storybook page.</p>
        </div>
        <div class="card">
          <div class="step-num">3</div>
          <h3>Preview, Read &amp; Explore</h3>
          <p>Click any page image below to zoom in and read the story, or scan the page to see 3D models and hear narration.</p>
        </div>
      </div>
    </section>

    <section id="chapters">
      <h2 class="section-title">Book Pages &amp; Story Preview</h2>
      <p class="section-subtitle">Click any page image below to zoom in and read the story</p>

      <div id="pages-grid" class="pages-grid"></div>
    </section>

    <section id="about">
      <div class="card about-card">
        <h2>About This Project</h2>
        <p>
          Created by our group using HTML5, CSS3, JavaScript, and WebAR technology to combine illustrated storytelling, interactive 3D scenes, and trilingual narration (EN / BM / Dusun).
        </p>
      </div>
    </section>
  </main>

  <footer>
    <p>&copy; 2026 AR Group Assignment. Built for WebAR.</p>
  </footer>

  <!-- 点击放大预览与阅读弹窗 -->
  <div id="reader-modal" class="reader-modal hidden" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="reader-backdrop" id="reader-backdrop"></div>
    <div class="reader-dialog">
      <button type="button" id="close-modal-btn" class="close-modal-btn" aria-label="Close preview">&times;</button>

      <div class="reader-layout">
        <div class="reader-image-box">
          <img id="modal-img" src="" alt="" />
        </div>

       <div class="reader-story-box">
          <p id="modal-story" class="modal-story-text"></p>
        </div>
      </div>

      <!-- 底部翻页控件：< 1 / 11 > -->
      <div class="reader-pager">
        <button type="button" id="prev-page-btn" class="pager-arrow" aria-label="Previous page">&lt;</button>
        <span id="modal-page-indicator" class="pager-indicator">1 / 11</span>
        <button type="button" id="next-page-btn" class="pager-arrow" aria-label="Next page">&gt;</button>
      </div>
    </div>
  </div>

  <script src="main.js"></script>
</body>
</html>
