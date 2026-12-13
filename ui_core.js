(function (root) {
  "use strict";

  const CAT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.3 9.5 5 4.2c.1-.6.7-.8 1.2-.4l3.2 2.4c1.4-.5 3.1-.5 4.6.1l3.9-2.8c.5-.4 1.2-.1 1.2.6l.7 5.8c.7 1.2.9 2.7.6 4.2-.8 4-4 6.2-8.9 6-4.7-.1-8-2.9-8.1-6.8 0-1.4.2-2.7.9-3.8Z"/></svg>';

  function runtimeUrl(path) {
    try {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) return "";
      return chrome.runtime.getURL(path);
    } catch (_error) {
      return "";
    }
  }

  // Custom pet support: users can replace the built-in cat with their own
  // photo (set in the options page). Assets live in chrome.storage.local as
  // data URLs (never uploaded anywhere): the transparent cutout (large/small),
  // the per-platform silhouettes, and the legacy square images. The idle
  // button icon is one of three styles: "cat" (built-in outline), "dog"
  // (built-in dog outline), or "cutout" (the pet's platform-colored outline).
  let petImagesPromise = null;

  function getPetImages() {
    if (petImagesPromise) return petImagesPromise;
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
        petImagesPromise = chrome.storage.local.get({
          petCutoutSmall: "",
          petCutoutLarge: "",
          petSilhouettes: null,
          petIconStyle: ""
        });
      } else {
        petImagesPromise = Promise.resolve({ petCutoutSmall: "", petCutoutLarge: "", petSilhouettes: null, petIconStyle: "" });
      }
    } catch (_error) {
      petImagesPromise = Promise.resolve({ petCutoutSmall: "", petCutoutLarge: "", petSilhouettes: null, petIconStyle: "" });
    }
    return petImagesPromise;
  }

  function platformKey(extraClass) {
    const value = String(extraClass || "");
    if (value.includes("catlogue-x")) return "x";
    if (value.includes("instagram")) return "instagram";
    if (value.includes("xhs")) return "xiaohongshu";
    return "";
  }

  // Resolves which idle icon the button shows: the pet's platform-colored
  // cutout outline ("cutout" or unset) or the built-in default cat outline
  // ("default"; legacy "cat"/"dog" values also fall back to the default cat).
  function applyIdleIcon(outline, silhouette, pet, platform) {
    if (!outline) return;
    const style = pet.petIconStyle;
    const src = pet.petSilhouettes && pet.petSilhouettes[platform];
    const showCutout = !!pet.petCutoutSmall && !!src && (style === "cutout" || !style);
    if (showCutout) {
      silhouette.hidden = false;
      silhouette.src = src;
      const currentSvg = outline.querySelector && outline.querySelector("svg");
      if (currentSvg) currentSvg.style.display = "none";
    } else {
      silhouette.hidden = true;
      const currentSvg = outline.querySelector && outline.querySelector("svg");
      if (currentSvg) currentSvg.style.display = "";
    }
  }

  function refreshPetButtons(pet) {
    if (!document || !document.querySelectorAll) return;
    const fallback = runtimeUrl("assets/cat-success.png");
    for (const button of document.querySelectorAll("button.catlogue-save")) {
      const platform = platformKey(button.className);
      const outline = button.querySelector && button.querySelector(".catlogue-icon-outline");
      const silhouette = button.querySelector && button.querySelector("img.catlogue-icon-silhouette");
      if (outline && silhouette) applyIdleIcon(outline, silhouette, pet, platform);
      const real = button.querySelector && button.querySelector("img.catlogue-icon-real");
      if (real) {
        real.src = pet.petCutoutSmall || fallback;
        if (real.classList && real.classList.toggle) real.classList.toggle("catlogue-pet", !!pet.petCutoutSmall);
      }
    }
  }

  function watchPetChanges() {
    try {
      if (typeof chrome === "undefined" || !chrome.storage || !chrome.storage.onChanged) return;
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || !changes) return;
        if (!(changes.petCutoutSmall || changes.petCutoutLarge || changes.petSilhouettes || changes.petIconStyle)) return;
        petImagesPromise = null;
        getPetImages().then(refreshPetButtons);
      });
    } catch (_error) {}
  }
  watchPetChanges();

  // Full-screen cat rain, triggered from the popup (routed through the service
  // worker): varied cats settle into a dense, staggered pile, then fade together.
  let catRainRunId = 0;
  let catRainCleanup = null;
  function catRain() {
    const runId = ++catRainRunId;
    if (catRainCleanup) catRainCleanup();
    petImagesPromise = null;
    getPetImages().then((pet) => {
      if (runId !== catRainRunId) return;
      const imageSrc = pet.petCutoutSmall || runtimeUrl("assets/cat-success.png");
      if (!imageSrc) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const overlay = document.createElement("div");
      overlay.className = "x-cat-rain";
      overlay.setAttribute("aria-hidden", "true");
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
        img.className = "x-cat-rain-drop";
        img.src = imageSrc;
        img.alt = "";
        img.style.width = target.size.toFixed(1) + "px";
        img.style.height = target.size.toFixed(1) + "px";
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
      document.documentElement.appendChild(overlay);
      let raf = 0;
      const cleanup = () => {
        if (raf) cancelAnimationFrame(raf);
        overlay.remove();
        if (runId === catRainRunId) catRainCleanup = null;
      };
      catRainCleanup = cleanup;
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
        if (runId !== catRainRunId) {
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
    });
  }

  try {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message && message.type === "play-cat-rain") {
        catRain();
        sendResponse({ ok: true });
      }
    });
  } catch (_error) {}

  function toast(message, ok) {
    let element = document.getElementById("catlogue-toast");
    if (!element) {
      element = document.createElement("div");
      element.id = "catlogue-toast";
      document.documentElement.appendChild(element);
    }
    element.textContent = message;
    element.dataset.ok = ok ? "true" : "false";
    element.classList.add("visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove("visible"), 2800);
  }

  function playPop() {
    try {
      const url = runtimeUrl("assets/pop.mp3");
      if (!url) return;
      const audio = new Audio(url);
      audio.volume = 0.8;
      audio.play().catch(() => {});
    } catch (_error) {}
  }

  // Measures the cutout's subject (alpha bounds) and sizes it to ~64% of the
  // viewport (92% target shrunk by 30%), anchored to the top-right of the
  // screen — the success cat pops in the top-right corner, not where the mouse
  // is and not centered.
  function sizeSuccessCat(cat, src) {
    const probe = document.createElement("img");
    probe.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = probe.naturalWidth;
        canvas.height = probe.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(probe, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let minX = canvas.width;
        let minY = canvas.height;
        let maxX = -1;
        let maxY = -1;
        for (let y = 0; y < canvas.height; y += 1) {
          for (let x = 0; x < canvas.width; x += 1) {
            if (data[(y * canvas.width + x) * 4 + 3] > 30) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX < 0) return;
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const vw = window.innerWidth || 1200;
        const vh = window.innerHeight || 800;
        const scale = Math.min((vw * 0.92) / bw, (vh * 0.92) / bh) * 0.7; // 30% smaller
        cat.style.width = Math.round(bw * scale) + "px";
        cat.style.height = Math.round(bh * scale) + "px";
        cat.style.top = "6px";
        cat.style.right = "6px";
        cat.style.left = "auto";
      } catch (_error) {}
    };
    probe.src = src;
  }

  function celebrate() {
    const previous = document.getElementById("catlogue-success-cat");
    if (previous) previous.remove();
    playPop();
    const catUrl = runtimeUrl("assets/cat-success.png");
    const cat = document.createElement("img");
    cat.id = "catlogue-success-cat";
    cat.alt = "";
    cat.setAttribute("aria-hidden", "true");
    getPetImages().then((pet) => {
      const src = pet.petCutoutLarge || catUrl;
      if (!src) return;
      cat.src = src;
      if (pet.petCutoutLarge && cat.classList && cat.classList.add) cat.classList.add("catlogue-pet");
      document.documentElement.appendChild(cat);
      if (pet.petCutoutLarge) sizeSuccessCat(cat, src);
      setTimeout(() => cat.remove(), 1500);
    });
  }

  function setButtonState(button, state) {
    button.dataset.state = state;
    button.disabled = state === "busy";
  }

  function bindButton(button, onClick) {
    button.addEventListener("pointerdown", (event) => event.stopPropagation());
    button.addEventListener("mousedown", (event) => event.stopPropagation());
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick(button, event);
    });
    return button;
  }

  function createButton(onClick, extraClass = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "catlogue-save" + (extraClass ? " " + extraClass : "");
    button.title = "Save all media to Eagle";
    button.setAttribute("aria-label", "Save all media to Eagle");
    button.innerHTML = CAT_ICON + "<span>Eagle</span>";
    return bindButton(button, onClick);
  }

  function createIconButton(onClick, extraClass = "") {
    const button = document.createElement("button");
    const catUrl = runtimeUrl("assets/cat-success.png");
    button.type = "button";
    button.className = "catlogue-save catlogue-icon-only" + (extraClass ? " " + extraClass : "");
    button.title = "Save all media to Eagle";
    button.setAttribute("aria-label", "Save all media to Eagle");
    const real = document.createElement("img");
    real.className = "catlogue-icon-real";
    real.alt = "";
    // The idle icon: cat outline / dog outline / the pet's platform-colored
    // cutout outline (choose in Settings).
    const outline = document.createElement("span");
    outline.className = "catlogue-icon-outline";
    outline.innerHTML = CAT_ICON;
    const silhouette = document.createElement("img");
    silhouette.className = "catlogue-icon-silhouette";
    silhouette.alt = "";
    silhouette.hidden = true;
    outline.appendChild(silhouette);
    button.appendChild(outline);
    const platform = platformKey(extraClass);
    getPetImages().then((pet) => {
      applyIdleIcon(outline, silhouette, pet, platform);
      const src = pet.petCutoutSmall || catUrl;
      if (src) {
        real.src = src;
        if (pet.petCutoutSmall && real.classList && real.classList.add) real.classList.add("catlogue-pet");
      }
    });
    button.appendChild(real);
    if (!catUrl) {
      button.disabled = true;
      button.title = "Refresh this page to reconnect Catlogue";
      button.setAttribute("aria-label", "Refresh this page to reconnect Catlogue");
    }
    return bindButton(button, onClick);
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function currentVideoTime(container) {
    let best = 0;
    const root = container || document;
    for (const video of root.querySelectorAll("video")) {
      const time = Number(video && video.currentTime) || 0;
      if (time > best) best = time;
    }
    return best;
  }

  // Orchestrates the inspiration flow for a post:
  // - Image-only posts save immediately without the panel (original default).
  // - Posts with video/GIF save immediately to Eagle's Unsorted area (button
  //   turns into the cat + corner cat right away), then the panel opens as a
  //   3-second "name and organize" step. Organizing applies the note and moves
  //   the save into a recently-used folder; timeout keeps the Unsorted save;
  //   cancel deletes it.
  async function startInspiration(payload, button, container, event) {
    const media = Array.isArray(payload.media) ? payload.media : [];
    const hasMotion = media.some((item) => item && (item.kind === "video" || item.kind === "gif"));
    const safe = (task) => task().catch((error) => {
      toast(error && error.message ? error.message : "Could not update the saved media", false);
    });
    if (!hasMotion) {
      // Image-only posts keep the original default behavior (no panel, no
      // folders) but support an undo toggle: once saved, the button turns into
      // the cat; clicking it again deletes that save and flips it back. No
      // time limit — the button state itself drives the behavior.
      if (button.dataset && button.dataset.pendingWebsite) {
        const website = button.dataset.pendingWebsite;
        delete button.dataset.pendingWebsite;
        setButtonState(button, "");
        safe(() => discardByWebsite(website));
        return;
      }
      const result = await sendToEagle(payload, button);
      if (!result || !result.ok) return;
      // The undo toggle only applies to Eagle imports — a download has no
      // Eagle item to discard.
      if (!result.downloaded && button.dataset) button.dataset.pendingWebsite = payload.website || "";
      return;
    }
    const time = formatTime(currentVideoTime(container));
    const result = await sendToEagle({
      ...payload,
      inspiration: true,
      time,
      note: time
    }, button);
    if (!result || !result.token) return;

    // Clicking the Eagle button again while the panel is open cancels the
    // save (same as the 取消 button): deletes the item, flips the cat back.
    let panelControl = null;
    let buttonCancelHandler = null;
    const detach = () => {
      if (buttonCancelHandler) button.removeEventListener("click", buttonCancelHandler, true);
      buttonCancelHandler = null;
    };

    panelControl = showInspirationPanel({
      x: event && event.clientX,
      y: event && event.clientY,
      initialNote: time,
      onClosed: detach,
      onSubmit: (note, folderId) => safe(() => inspirationUpdate(result.token, note, folderId)),
      onCancel: () => {
        // Undo the save: delete the item and flip the button back to the
        // empty outline cat.
        setButtonState(button, "");
        safe(() => inspirationDiscard(result.token));
      },
      onTimeout: () => safe(() => inspirationFinalize(result.token, time, payload.platform, true))
    });

    buttonCancelHandler = (event) => {
      event.preventDefault();
      event.stopPropagation();
      detach();
      panelControl && panelControl.close();
    };
    button.addEventListener("click", buttonCancelHandler, true);
  }

  // Sends an archive message for the given payload and reflects the result on
  // the clicked button (busy/done/error + toast + cat animation). Resolves
  // with the worker's result (which includes the locate token for
  // inspiration saves).
  async function sendToEagle(payload, button) {
    setButtonState(button, "busy");
    try {
      const result = await chrome.runtime.sendMessage({ type: "archive-post", payload });
      if (!result || !result.ok) throw new Error(result && result.message || "Could not save this media");
      if (result.downloaded) {
        // No-Eagle mode: media was downloaded instead of imported.
        setButtonState(button, "done");
        celebrate();
        const failed = result.queued ? " · " + result.queued + " failed" : "";
        toast("Downloaded" + (result.count > 1 ? " · " + result.count + " items" : "") + failed, true);
      } else if (result.queued) {
        setButtonState(button, "error");
        toast("Eagle is unavailable. The import has been queued", false);
      } else {
        setButtonState(button, "done");
        celebrate();
        toast("Saved to Eagle" + (result.count > 1 ? " · " + result.count + " items" : ""), true);
      }
      return result;
    } catch (error) {
      setButtonState(button, "error");
      toast(error && error.message ? error.message : "Could not save this media", false);
      return null;
    }
  }

  // Reads Eagle's own recently-used folders (or the full tree) through the
  // service worker — content scripts cannot reach localhost directly (CORS).
  async function listFolders(recent) {
    const result = await chrome.runtime.sendMessage({ type: "list-folders", recent: recent === true });
    if (!result || !result.ok) throw new Error(result && result.message || "Could not read folders from Eagle");
    return Array.isArray(result.data) ? result.data : [];
  }

  // Inspiration quick-capture panel.
  // The media is saved to Eagle's Unsorted area immediately when the Eagle
  // button is clicked; this panel is the "name and organize" step. It shows
  // Eagle's own recently-used folders (isRecent) so the user can move the
  // save into a folder, with a lazily-loaded full folder tree behind the
  // "全部文件夹" entry. No interaction within the window keeps the save in
  // Unsorted; Esc / 取消 deletes it.
  function showInspirationPanel(options) {
    const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 3000;
    let submitted = false;
    let interacted = false;
    let selectedFolderId = "";
    let selectedFolderName = "";
    let timer = null;

    const panel = document.createElement("div");
    panel.className = "catlogue-inspiration";
    panel.setAttribute("role", "dialog");
    panel.innerHTML =
      '<input class="catlogue-inspiration-note" type="text" autocomplete="off" maxlength="220" ' +
      'placeholder="手法 @ 时间点 · 为什么好" aria-label="吸引你的点（可选）">' +
      '<div class="catlogue-inspiration-recents">' +
      '<span class="catlogue-inspiration-label">最近文件夹</span>' +
      '<div class="catlogue-inspiration-recents-grid" data-role="recents"></div>' +
      '<span class="catlogue-inspiration-empty" data-role="recents-loading">Reading your folders…</span>' +
      '<button type="button" class="catlogue-inspiration-more-toggle" data-role="toggle" hidden>全部文件夹</button>' +
      '<div class="catlogue-inspiration-tree" data-role="tree" hidden></div>' +
      "</div>" +
      '<div class="catlogue-inspiration-actions">' +
      '<button type="button" class="catlogue-inspiration-cancel" data-action="cancel">取消</button>' +
      '<button type="button" class="catlogue-inspiration-ok" data-action="confirm">确认</button>' +
      "</div>";
    document.documentElement.appendChild(panel);

    const input = panel.querySelector(".catlogue-inspiration-note");
    const recentsGrid = panel.querySelector('[data-role="recents"]');
    const recentsLoading = panel.querySelector('[data-role="recents-loading"]');
    const toggle = panel.querySelector('[data-role="toggle"]');
    const treeBox = panel.querySelector('[data-role="tree"]');
    input.value = String(options.initialNote || "");
    input.focus();
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (_error) {}

    function position() {
      const rect = panel.getBoundingClientRect();
      const gap = 14;
      let left = Number(options.x) + gap;
      let top = Number(options.y) + gap;
      if (left + rect.width > window.innerWidth - gap) left = window.innerWidth - rect.width - gap;
      if (top + rect.height > window.innerHeight - gap) top = window.innerHeight - rect.height - gap;
      panel.style.left = Math.max(gap, left) + "px";
      panel.style.top = Math.max(gap, top) + "px";
    }

    function close(silent) {
      if (submitted) return;
      submitted = true;
      if (timer) clearTimeout(timer);
      panel.remove();
      options.onClosed && options.onClosed();
      silent && options.onTimeout && options.onTimeout();
    }

    function finish(note, folderId) {
      if (submitted) return;
      submitted = true;
      if (timer) clearTimeout(timer);
      panel.remove();
      options.onClosed && options.onClosed();
      options.onSubmit && options.onSubmit(String(note || ""), String(folderId || ""));
    }

    function cancel() {
      if (submitted) return;
      submitted = true;
      if (timer) clearTimeout(timer);
      panel.remove();
      options.onClosed && options.onClosed();
      options.onCancel && options.onCancel();
    }

    function pauseTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }

    function resumeTimer() {
      if (submitted || timer || interacted) return;
      timer = setTimeout(() => close(true), timeoutMs);
    }

    function selectFolder(id, name, row) {
      selectedFolderId = String(id || "");
      selectedFolderName = String(name || "");
      for (const el of panel.querySelectorAll(".catlogue-inspiration-recent, .catlogue-tree-row")) {
        el.classList.toggle("active", el === row);
      }
      interacted = true;
      pauseTimer();
    }

    function renderRecents(folders) {
      recentsGrid.innerHTML = "";
      const visible = (Array.isArray(folders) ? folders : []).filter((folder) => folder && folder.name);
      if (!visible.length) {
        recentsGrid.innerHTML = '<span class="catlogue-inspiration-empty">No recent folders yet</span>';
        return;
      }
      for (const folder of visible) {
        const name = String(folder.name).trim();
        const button = document.createElement("button");
        button.type = "button";
        button.className = "catlogue-inspiration-recent" + (folder.id === selectedFolderId ? " active" : "");
        button.title = name;
        button.textContent = name;
        button.addEventListener("click", () => selectFolder(folder.id, name, button));
        recentsGrid.appendChild(button);
      }
    }

    function buildTreeRow(folder, depth) {
      const children = Array.isArray(folder && folder.children) ? folder.children : [];
      const wrap = document.createElement("div");
      const row = document.createElement("div");
      row.className = "catlogue-tree-row" + (folder.id === selectedFolderId ? " active" : "");
      row.style.paddingLeft = (8 + depth * 14) + "px";
      row.innerHTML =
        '<span class="catlogue-tree-caret' + (children.length ? "" : " leaf") + '">▸</span>' +
        '<span class="catlogue-tree-name">' + escapeHtml(folder.name || "") + "</span>";
      row.addEventListener("click", () => selectFolder(folder.id, folder.name, row));
      wrap.appendChild(row);
      if (children.length) {
        // All subfolders render expanded by default so nested folders are
        // visible right away; the caret collapses/expands on demand.
        const childBox = document.createElement("div");
        childBox.className = "catlogue-tree-children";
        for (const child of children) childBox.appendChild(buildTreeRow(child, depth + 1));
        row.classList.add("expanded");
        const caret = row.querySelector(".catlogue-tree-caret");
        caret.addEventListener("click", (event) => {
          event.stopPropagation();
          childBox.hidden = !childBox.hidden;
          row.classList.toggle("expanded", !childBox.hidden);
        });
        wrap.appendChild(childBox);
      }
      return wrap;
    }

    function renderTree(folders) {
      treeBox.innerHTML = "";
      for (const folder of Array.isArray(folders) ? folders : []) {
        treeBox.appendChild(buildTreeRow(folder, 0));
      }
    }

    function loadRecents() {
      recentsLoading.hidden = false;
      toggle.hidden = true;
      treeBox.hidden = true;
      listFolders(true)
        .then((folders) => {
          recentsLoading.hidden = true;
          renderRecents(folders);
          toggle.hidden = false;
          requestAnimationFrame(position);
        })
        .catch(() => {
          recentsLoading.textContent = "Couldn't read folders. Click to retry";
          recentsLoading.addEventListener("click", () => {
            recentsLoading.textContent = "Reading your folders…";
            loadRecents();
          });
        });
    }

    function loadTree() {
      if (treeBox.dataset.loading) return;
      if (treeBox.dataset.loaded) {
        treeBox.hidden = !treeBox.hidden;
        requestAnimationFrame(position);
        return;
      }
      treeBox.dataset.loading = "1";
      treeBox.hidden = false;
      treeBox.innerHTML = '<span class="catlogue-inspiration-empty">Reading your folders…</span>';
      listFolders(false)
        .then((folders) => {
          treeBox.dataset.loaded = "1";
          delete treeBox.dataset.loading;
          renderTree(folders);
          requestAnimationFrame(position);
        })
        .catch(() => {
          delete treeBox.dataset.loading;
          treeBox.innerHTML = '<span class="catlogue-inspiration-empty">Couldn\'t read folders.</span>';
        });
    }

    input.addEventListener("input", () => {
      interacted = true;
      pauseTimer();
    });
    panel.addEventListener("mouseenter", pauseTimer);
    panel.addEventListener("mouseleave", resumeTimer);
    panel.addEventListener("click", (event) => {
      const target = event.target && event.target.closest ? event.target.closest("button") : null;
      if (!target) return;
      if (target.dataset && target.dataset.role === "toggle") {
        interacted = true;
        pauseTimer();
        loadTree();
        return;
      }
      if (target.classList.contains("catlogue-inspiration-recent")) return; // own listener
      if (target.dataset && target.dataset.action === "confirm") {
        finish(input.value, selectedFolderId);
        return;
      }
      if (target.dataset && target.dataset.action === "cancel") {
        cancel();
      }
    });
    panel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      } else if (event.key === "Enter") {
        event.preventDefault();
        finish(input.value, selectedFolderId);
      }
    });

    // Silent fallback: no interaction at all within the window -> keep the
    // save in Unsorted and close. Moving the mouse into the panel pauses the
    // countdown; leaving it resumes a fresh one until the user interacts.
    resumeTimer();
    requestAnimationFrame(position);
    loadRecents();
    return { close: cancel };
  }

  async function inspirationMessage(type, payload) {
    const result = await chrome.runtime.sendMessage({ type, payload });
    if (!result || !result.ok) throw new Error(result && result.message || "Could not update the saved media");
    return result;
  }

  // Apply the user's note and chosen folder to the items that were just
  // saved (located by `token`). An empty folderId keeps them in Unsorted.
  async function inspirationUpdate(token, note, folderId) {
    return inspirationMessage("inspiration-update", { token, note, folderId: folderId || "" });
  }

  // The user cancelled: delete the items that were just saved.
  async function inspirationDiscard(token) {
    return inspirationMessage("inspiration-discard", { token });
  }

  // Image undo toggle: delete the most recent item with this source website.
  async function discardByWebsite(website) {
    return inspirationMessage("inspiration-discard-website", { website });
  }

  // Silent timeout (or image undo-window end): keep the save, restore the
  // annotation from the locate token to its real content.
  async function inspirationFinalize(token, note, platform, inspiration) {
    return inspirationMessage("inspiration-finalize", { token, note, platform, inspiration: inspiration === true });
  }

  root.CatlogueUI = {
    CAT_ICON,
    celebrate,
    createButton,
    createIconButton,
    currentVideoTime,
    discardByWebsite,
    escapeHtml,
    formatTime,
    inspirationDiscard,
    inspirationFinalize,
    inspirationUpdate,
    sendToEagle,
    setButtonState,
    showInspirationPanel,
    startInspiration,
    toast
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
