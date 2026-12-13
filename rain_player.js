/* Injected on demand into any active tab to play the full-screen cat rain
   (used when the tab has no Catlogue content script). Self-contained: reads the
   pet cutout from chrome.storage and uses inline styles, so it works on any
   page. Nothing is uploaded; the overlay is removed when the rain finishes. */
(function () {
  "use strict";
  const runId = (window.__catlogueRainRunId || 0) + 1;
  window.__catlogueRainRunId = runId;
  if (typeof window.__catlogueRainCleanup === "function") window.__catlogueRainCleanup();

  chrome.storage.local.get({ petCutoutSmall: "" }).then(({ petCutoutSmall }) => {
    if (window.__catlogueRainRunId !== runId) return;
    const imageSrc = petCutoutSmall || chrome.runtime.getURL("assets/cat-success.png");
    if (!imageSrc || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      if (window.__catlogueRainRunId === runId) window.__catlogueRainCleanup = null;
      return;
    }

    const overlay = document.createElement("div");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;overflow:hidden;pointer-events:none;";
    document.documentElement.appendChild(overlay);
    let raf = 0;
    const cleanup = () => {
      if (raf) cancelAnimationFrame(raf);
      overlay.remove();
      if (window.__catlogueRainRunId === runId) window.__catlogueRainCleanup = null;
    };
    window.__catlogueRainCleanup = cleanup;

    const count = 48;
    const viewportW = window.innerWidth || 1200;
    const viewportH = window.innerHeight || 800;
    const baseSize = Math.max(42, Math.min(72, Math.min(viewportW, viewportH) * 0.064));
    const slotCount = count;
    const collisionCell = baseSize * 4.8;
    const fragment = document.createDocumentFragment();
    const drops = [];
    const start = typeof performance !== "undefined" ? performance.now() : Date.now();
    const largeCount = Math.round(slotCount * 0.25);
    const mediumCount = Math.round(slotCount * 0.40);
    const sizeTiers = Array.from({ length: slotCount }, (_value, index) => (
      index < largeCount ? "large" : index < largeCount + mediumCount ? "medium" : "small"
    )).sort(() => Math.random() - 0.5);
    const variedSize = (index) => {
      const tier = sizeTiers[index];
      if (tier === "large") return baseSize * (3.50 + Math.random() * 1.10);
      if (tier === "medium") return baseSize * (1.65 + Math.random() * 0.75);
      return baseSize * (0.72 + Math.random() * 0.52);
    };
    const placementOrder = Array.from({ length: slotCount }, (_value, index) => ({
      index,
      size: variedSize(index)
    })).sort((a, b) => b.size - a.size);
    const targetSlots = new Array(slotCount);
    const placed = [];
    for (const item of placementOrder) {
      let best = null;
      let bestClearance = -Infinity;
      const edgeOverflow = item.size * 0.08;
      for (let attempt = 0; attempt < 120; attempt += 1) {
        const x = -edgeOverflow + Math.random() * Math.max(1, viewportW - item.size + edgeOverflow * 2);
        const y = -edgeOverflow + Math.random() * Math.max(1, viewportH - item.size + edgeOverflow * 2);
        const centerX = x + item.size / 2;
        const centerY = y + item.size / 2;
        let clearance = Infinity;
        for (const other of placed) {
          const distance = Math.hypot(centerX - other.centerX, centerY - other.centerY);
          clearance = Math.min(clearance, distance - (item.size + other.size) * 0.5);
        }
        if (clearance > bestClearance) {
          best = { x, y, centerX, centerY, size: item.size };
          bestClearance = clearance;
        }
        if (clearance >= baseSize * 0.18) break;
      }
      targetSlots[item.index] = best;
      placed.push(best);
    }
    for (let index = 0; index < slotCount; index += 1) {
      const target = targetSlots[index];
      const img = document.createElement("img");
      img.src = imageSrc;
      img.alt = "";
      img.style.cssText =
        "position:absolute;top:0;left:0;width:" + target.size.toFixed(1) +
        "px;height:" + target.size.toFixed(1) +
        "px;object-fit:contain;opacity:0;will-change:transform,opacity;";
      fragment.appendChild(img);
      const layer = Math.round((1 - target.centerY / Math.max(1, viewportH)) * 5);
      drops.push({
        el: img,
        index,
        size: target.size,
        x: target.x,
        y: -target.size - 30 - Math.random() * 80,
        targetX: target.x,
        targetY: target.y,
        vx: (Math.random() * 2 - 1) * 0.35,
        vy: 1.5 + Math.random() * 1.2,
        rot: (Math.random() * 2 - 1) * 12,
        rotV: (Math.random() * 2 - 1) * 2.2,
        gravity: 0.2 + Math.random() * 0.08,
        landY: target.y,
        start: start + layer * 170 + Math.random() * 110,
        started: false,
        resting: false,
        opacity: 0
      });
    }
    overlay.appendChild(fragment);

    const resolveCollisions = () => {
      const buckets = new Map();
      for (const d of drops) {
        if (!d.started) continue;
        const cellX = Math.floor((d.x + d.size / 2) / collisionCell);
        const cellY = Math.floor((d.y + d.size / 2) / collisionCell);
        const key = cellX + ":" + cellY;
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(d);
      }
      for (const [key, items] of buckets) {
        const [cellX, cellY] = key.split(":").map(Number);
        for (let ox = -1; ox <= 1; ox += 1) {
          for (let oy = -1; oy <= 1; oy += 1) {
            const neighbors = buckets.get((cellX + ox) + ":" + (cellY + oy)) || [];
            for (const a of items) {
              for (const b of neighbors) {
                if (a === b || a.index >= b.index) continue;
                if (a.resting && b.resting) continue;
                const ax = a.x + a.size / 2;
                const ay = a.y + a.size / 2;
                const bx = b.x + b.size / 2;
                const by = b.y + b.size / 2;
                let dx = bx - ax;
                let dy = by - ay;
                let distance = Math.hypot(dx, dy);
                const minimum = (a.size + b.size) * 0.48;
                if (distance >= minimum) continue;
                if (!distance) { dx = 0.01; dy = -0.01; distance = Math.hypot(dx, dy); }
                const nx = dx / distance;
                const ny = dy / distance;
                const push = (minimum - distance) * 0.52;
                if (!a.resting) { a.x -= nx * push; a.y -= ny * push; }
                if (!b.resting) { b.x += nx * push; b.y += ny * push; }
                if (!a.resting) {
                  const towardB = a.vx * nx + a.vy * ny;
                  if (towardB > 0) { a.vx -= towardB * 1.45 * nx; a.vy -= towardB * 1.45 * ny; }
                }
                if (!b.resting) {
                  const towardA = b.vx * -nx + b.vy * -ny;
                  if (towardA > 0) { b.vx += towardA * 1.45 * nx; b.vy += towardA * 1.45 * ny; }
                }
              }
            }
          }
        }
      }
    };
    let allDoneAt = 0;
    const HOLD_MS = 650;
    const FADE_MS = 350;
    const FORCE_FADE_AFTER_MS = 900;
    const forceFadeAt = Math.max(...drops.map((drop) => drop.start)) + FORCE_FADE_AFTER_MS;
    const frame = (t) => {
      if (window.__catlogueRainRunId !== runId) {
        cleanup();
        return;
      }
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
          d.x = d.targetX;
          d.y = d.targetY;
          d.resting = true;
          d.vy = 0;
          d.vx = 0;
          d.rotV = 0;
        }
        if (!d.resting) allResting = false;
      }
      resolveCollisions();
      for (const d of drops) {
        d.el.style.transform = "translate(" + d.x.toFixed(1) + "px," + d.y.toFixed(1) + "px) rotate(" + d.rot.toFixed(1) + "deg)";
        d.el.style.opacity = d.opacity;
      }
      if (!allDoneAt && (allResting || t >= forceFadeAt)) allDoneAt = t;
      if (allDoneAt) {
        const elapsed = t - allDoneAt;
        const fadeProgress = Math.max(0, elapsed - HOLD_MS) / FADE_MS;
        overlay.style.opacity = String(1 - Math.min(1, fadeProgress));
        if (fadeProgress >= 1) {
          cleanup();
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }).catch(() => {
    if (window.__catlogueRainRunId === runId) window.__catlogueRainCleanup = null;
  });
})();
