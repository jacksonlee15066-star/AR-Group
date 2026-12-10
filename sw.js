// ============================================================
//  sw.js — AR Group · 离线 / 秒开缓存
//  第一次打开把识别库、12 个场景模型、旁白、draco 解码器存进手机；
//  之后打开扫描页基本不用再等网络。
//  想强制所有手机重新下载：把 CACHE 的版本号 +1。
// ============================================================

const CACHE = "argroup-ar-v2";

const CORE = [
  "./",
  "./index.html",
  "./ar.html",
  "./main.js",
  "./ar-script.js",
  "./style.css",
  "./ar-style.css",
  "./aframe-extras.min.js",
  "./mindar-image-aframe.prod.js",
  "./draco_decoder.js",
  "./draco_decoder.wasm",
  "./draco_wasm_wrapper.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(CORE.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function cacheable(url, req) {
  if (req.method !== "GET") return false;
  if (req.headers.get("range")) return false;          // 音频分段请求不进缓存
  const p = decodeURIComponent(url.pathname);
  return /(assets\/(models|audio|images|targets)\/|vendor\/)/.test(p);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;      // CDN（A-Frame / MindAR）交给浏览器缓存

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {}); return r; })
        .catch(() => caches.match(req).then((r) => r || caches.match("./ar.html")))
    );
    return;
  }

  if (!cacheable(url, req)) return;

  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((r) => {
        if (r && (r.ok || r.type === "opaque")) {
          const cp = r.clone();
          caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {});
        }
        return r;
      });
    })
  );
});