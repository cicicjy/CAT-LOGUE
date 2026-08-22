/* Injected on demand into any active tab to play the full-screen cat rain
   (used when the tab has no X-Eagle content script). Self-contained: reads the
   pet cutout from chrome.storage and uses inline styles, so it works on any
   page. Nothing is uploaded; the overlay is removed when the rain finishes. */
(function () {
  "use strict";
  if (window.__xeagleRainInjected) return;
  window.__xeagleRainInjected = true;

  chrome.storage.local.get({ petCutoutSmall: "" }).then(({ petCutoutSmall }) => {
    const imageSrc = petCutoutSmall;
    if (!imageSrc) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const overlay = document.createElement("div");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;overflow:hidden;pointer-events:none;";
    document.documentElement.appendChild(overlay);

    const count = 500;
    const viewportW = window.innerWidth || 1200;
    const viewportH = window.innerHeight || 800;
    const fragment = document.createDocumentFragment();
    const drops = [];
    const pickSize = () => {
      const roll = Math.random();
      if (roll < 0.4) return 16 + Math.random() * 44;
      if (roll < 0.8) return 60 + Math.random() * 60;
      return 120 + Math.random() * 80;
    };
    const waves = [
      { delayMin: 0, delayMax: 900 },
      { delayMin: 900, delayMax: 1900 },
      { delayMin: 1900, delayMax: 2900 }
    ];
    const waveIndex = (i) => (i < 50 ? 0 : i < 400 ? 1 : 2);
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    for (let i = 0; i < count; i += 1) {
      const img = document.createElement("img");
      img.src = imageSrc;
      img.alt = "";
      const size = pickSize();
      img.style.cssText =
        "position:absolute;top:0;left:0;width:" + size.toFixed(1) +
        "px;height:" + size.toFixed(1) +
        "px;object-fit:contain;opacity:0;will-change:transform,opacity;";
      fragment.appendChild(img);
      const wave = waves[waveIndex(i)];
      drops.push({
        el: img,
        size,
        x: Math.random() * viewportW,
        y: -size - 30,
        vx: (Math.random() * 2 - 1) * (0.4 + Math.random() * 1.2),
        vy: 2 + Math.random() * 3,
        rot: 0,
        rotV: (Math.random() * 2 - 1) * (2 + Math.random() * 4),
        gravity: 0.18 + Math.random() * 0.22,
        landY: viewportH - size - 8 - Math.random() * 20,
        start: start + wave.delayMin + Math.random() * (wave.delayMax - wave.delayMin),
        started: false,
        bounce: 0,
        resting: false,
        opacity: 0
      });
    }
    overlay.appendChild(fragment);

    let allDoneAt = 0;
    const FADE_MS = 600;
    const frame = (t) => {
      let allResting = true;
      for (const d of drops) {
        if (!d.started) {
          if (t < d.start) { allResting = false; continue; }
          d.started = true;
        }
        if (d.resting) continue;
        d.opacity = Math.min(1, d.opacity + 0.1);
        d.vy += d.gravity;
        d.x += d.vx;
        d.y += d.vy;
        d.rot += d.rotV;
        if (d.y >= d.landY) {
          d.y = d.landY;
          const maxBounce = d.size > 90 ? 2 : 1;
          if (d.bounce < maxBounce) {
            d.bounce += 1;
            d.vy = -Math.abs(d.vy) * (0.24 + Math.random() * 0.12);
            d.vx = (Math.random() * 2 - 1) * 1.8;
            d.rotV = (Math.random() * 2 - 1) * 10;
          } else {
            d.resting = true;
            d.vy = 0;
            d.vx = 0;
          }
        }
        d.el.style.transform = "translate(" + d.x.toFixed(1) + "px," + d.y.toFixed(1) + "px) rotate(" + d.rot.toFixed(1) + "deg)";
        d.el.style.opacity = d.opacity;
        if (!d.resting) allResting = false;
      }
      if (allResting) {
        if (!allDoneAt) allDoneAt = t;
        overlay.style.opacity = String(1 - Math.min(1, (t - allDoneAt) / FADE_MS));
        if (t - allDoneAt >= FADE_MS) {
          overlay.remove();
          return;
        }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
})();
