const DEFAULT_SETTINGS = {
  namePrefix: "Untitled",
  tags: ["Unsorted"],
  downloadMode: "auto",
  saveLocation: "folder"
};

const SAVE_DIR_DB = "catlogue-save-dir";
const SAVE_DIR_STORE = "dirs";
const SAVE_DIR_KEY = "main";

function dirDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SAVE_DIR_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SAVE_DIR_STORE)) {
        req.result.createObjectStore(SAVE_DIR_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getDirHandle() {
  const db = await dirDb();
  return new Promise((resolve) => {
    const tx = db.transaction(SAVE_DIR_STORE, "readonly");
    const get = tx.objectStore(SAVE_DIR_STORE).get(SAVE_DIR_KEY);
    get.onsuccess = () => resolve(get.result || null);
    get.onerror = () => resolve(null);
  });
}

async function setDirHandle(handle) {
  const db = await dirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE_DIR_STORE, "readwrite");
    tx.objectStore(SAVE_DIR_STORE).put(handle, SAVE_DIR_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function updateFolderRow() {
  const isFolder = document.querySelector('input[name="noEagle"]:checked').value === "folder";
  const card = document.getElementById("folderSetupCard");
  card.classList.toggle("inactive", !isFolder);
  card.dataset.active = String(isFolder);
}

function syncRadioActive() {
  document.querySelectorAll(".download-option").forEach((card) => {
    card.classList.toggle("active", card.querySelector("input").checked);
  });
}

// One visible choice ("no Eagle" scenario) maps onto the two stored settings:
// folder/ask are auto-download destinations, queue is the old off behavior.
function radioValue(settings) {
  if (settings.downloadMode === "off") return "queue";
  if (settings.saveLocation === "ask") return "ask";
  return "folder";
}

function settingsFromRadio(value, current) {
  if (value === "queue") {
    return { downloadMode: "off", saveLocation: current.saveLocation || "folder" };
  }
  return { downloadMode: "auto", saveLocation: value === "ask" ? "ask" : "folder" };
}

async function refreshFolderName() {
  const name = document.getElementById("folderName");
  try {
    const handle = await getDirHandle();
    name.textContent = handle
      ? "Saving to “" + handle.name + "”"
      : "Using Downloads";
  } catch (_error) {
    name.textContent = "Using Downloads";
  }
}

async function load() {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  document.getElementById("namePrefix").value = settings.namePrefix;
  document.getElementById("tags").value = settings.tags.join(", ");
  const radio = document.querySelector('input[name="noEagle"][value="' + radioValue(settings) + '"]');
  if (radio) radio.checked = true;
  syncRadioActive();
  updateFolderRow();
  refreshFolderName();
}

document.querySelectorAll('input[name="noEagle"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    syncRadioActive();
    updateFolderRow();
  });
});

document.getElementById("pickFolder").addEventListener("click", async () => {
  if (typeof window.showDirectoryPicker !== "function") {
    petFlash("This browser cannot pick a folder", true);
    return;
  }
  try {
    const handle = await window.showDirectoryPicker();
    await setDirHandle(handle);
    document.querySelector('input[name="noEagle"][value="folder"]').checked = true;
    syncRadioActive();
    updateFolderRow();
    refreshFolderName();
    petFlash("Folder saved");
  } catch (error) {
    if (error && error.name === "AbortError") return; // user cancelled
    petFlash("Could not choose that folder", true);
  }
});

document.getElementById("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const tags = document.getElementById("tags").value
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
  const current = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const noEagle = document.querySelector('input[name="noEagle"]:checked').value;
  await chrome.storage.sync.set({
    namePrefix: document.getElementById("namePrefix").value.trim(),
    tags,
    ...settingsFromRadio(noEagle, current)
  });
  const saved = document.getElementById("saved");
  saved.textContent = "Saved";
  setTimeout(() => { saved.textContent = ""; }, 1800);
});

load();

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !cutModal.hidden) closeCutModal();
});

// --- Your pet -----------------------------------------------------------------
// Users replace the built-in cat with their own photo. The photo is cropped to
// a fixed square (drag to pan, scroll/slider to zoom), processed locally into
// 512px (large: success animation, popup, settings) and 128px (small: button)
// WebP data URLs, and stored in chrome.storage.local only — nothing is
// uploaded. Content scripts pick the images up live via storage.onChanged.

let petSource = null; // ImageBitmap or HTMLImageElement
let petSourceW = 0;
let petSourceH = 0;
let petObjectUrl = "";

function petFlash(message, error) {
  const saved = document.getElementById("saved");
  saved.textContent = message;
  saved.style.color = error ? "#9f2f2d" : "#346538";
  setTimeout(() => { saved.textContent = ""; saved.style.color = ""; }, 2200);
}

async function onPetFile(file) {
  if (!file) return;
  petFlash("Processing…");
  try {
    if (!/^image\//.test(file.type || "")) throw new Error("Please choose an image file");
    if (file.size > 20 * 1024 * 1024) throw new Error("That image is too large (max 20 MB)");
    let source = null;
    let w = 0;
    let h = 0;
    petObjectUrl = URL.createObjectURL(file);
    try {
      if (typeof createImageBitmap === "function") {
        source = await createImageBitmap(file, { imageOrientation: "from-image" });
        w = source.width;
        h = source.height;
      }
    } catch (_error) { /* fall back to an <img> load */ }
    if (!source) {
      const img = new Image();
      img.src = petObjectUrl;
      await Promise.race([
        new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 8000))
      ]);
      source = img;
      w = img.naturalWidth;
      h = img.naturalHeight;
    }
    if (!w || !h) throw new Error("Couldn't read that image");
    cutOpenFrom(source, w, h);
  } catch (error) {
    petFlash(error && error.message ? error.message : "Couldn't read that image", true);
  }
}

async function petResetNow() {
  await chrome.storage.local.remove([
    "petImageLarge", "petImageSmall",
    "petCutoutLarge", "petCutoutSmall", "petSilhouettes", "petIconScale", "petIconStyle"
  ]);
  petPreview.src = "assets/cat-success.png";
  petIconRow.hidden = true;
  petStyleBlock.hidden = true;
  petAdvanced.hidden = true;
  petEdit.hidden = true;
  petFlash("Default cat restored");
}

petUpload.addEventListener("click", () => petFile.click());
petFile.addEventListener("change", () => {
  onPetFile(petFile.files && petFile.files[0]);
  petFile.value = "";
});
petReset.addEventListener("click", petResetNow);

// --- Cutout editor -----------------------------------------------------------
// Removes the background locally (flood-fill from a clicked background seed +
// erase/restore brushes + undo), then generates the transparent cutout and the
// per-platform solid silhouettes. Nothing is uploaded.
const CUT_SIZE = 640;

const cutModal = document.getElementById("cutModal");
const cutCanvas = document.getElementById("cutCanvas");
const cutBrushSize = document.getElementById("cutBrushSize");
const cutTolerance = document.getElementById("cutTolerance");
const cutZoomInput = document.getElementById("cutZoom");
const cutCancel = document.getElementById("cutCancel");
const cutUse = document.getElementById("cutUse");
const cutAiButton = cutModal.querySelector('[data-tool="ai"]');
const petEdit = document.getElementById("petEdit");
const petIconRow = document.getElementById("petIconRow");
const petIconPreview = document.getElementById("petIconPreview");
const petIconScaleInput = document.getElementById("petIconScale");
const petAdvanced = document.getElementById("petAdvanced");

let editCanvas = null; // 640x640 editing target (the cutout result lives here)
let cutCtx = null; // editCanvas 2d context
let cutOriginalCanvas = null; // pristine crop, used by the restore brush
let cutStack = []; // undo snapshots (stroke/fill granularity)
let cutTool = "wand"; // wand (click to erase / drag to pan) | erase | restore
let cutDrawing = false;
let cutPointer = null;
let cutViewZoom = 1;
let cutViewPanX = 0;
let cutViewPanY = 0;
let aiBusy = false;

function aiSetBusy(busy) {
  aiBusy = Boolean(busy);
  cutModal.setAttribute("aria-busy", String(aiBusy));
  for (const control of cutModal.querySelectorAll("button, input")) {
    control.disabled = aiBusy;
  }
  if (cutAiButton) cutAiButton.textContent = aiBusy ? "AI cutting…" : "AI cut";
}

function cutPushState() {
  if (cutStack.length >= 10) cutStack.shift();
  cutStack.push(cutCtx.getImageData(0, 0, CUT_SIZE, CUT_SIZE));
}

function cutApplyState() {
  cutMutate(() => cutCtx.putImageData(cutStack[cutStack.length - 1], 0, 0), false);
}

function cutReset() {
  cutMutate(() => {
    cutCtx.clearRect(0, 0, CUT_SIZE, CUT_SIZE);
    cutCtx.drawImage(cutOriginalCanvas, 0, 0);
    cutStack = [cutCtx.getImageData(0, 0, CUT_SIZE, CUT_SIZE)];
  });
}

function syncCutTools() {
  for (const tool of cutModal.querySelectorAll(".x-cut-tool")) {
    tool.classList.toggle("active", tool.dataset.tool === cutTool);
  }
  const hint = document.getElementById("cutHint");
  if (hint) {
    const hints = {
      wand: "Click a background area to erase it · drag to pan · raise Tolerance for a wider range",
      erase: "Erase brush — drag over the canvas to remove",
      restore: "Restore brush — drag to bring back what you erased"
    };
    hint.textContent = hints[cutTool] || hint.textContent;
  }
}

// Opens the editor with the photo fitted (contain) into the editing canvas,
// so the smallest view never crops the original.
function cutOpenFrom(source, w, h) {
  editCanvas = document.createElement("canvas");
  editCanvas.width = CUT_SIZE;
  editCanvas.height = CUT_SIZE;
  cutCtx = editCanvas.getContext("2d", { willReadFrequently: true });
  cutCtx.imageSmoothingEnabled = true;
  cutCtx.imageSmoothingQuality = "high";
  const base = Math.min(CUT_SIZE / w, CUT_SIZE / h);
  const rw = w * base;
  const rh = h * base;
  cutCtx.drawImage(source, (CUT_SIZE - rw) / 2, (CUT_SIZE - rh) / 2, rw, rh);
  cutOriginalCanvas = document.createElement("canvas");
  cutOriginalCanvas.width = CUT_SIZE;
  cutOriginalCanvas.height = CUT_SIZE;
  cutOriginalCanvas.getContext("2d").drawImage(editCanvas, 0, 0);
  cutStack = [cutCtx.getImageData(0, 0, CUT_SIZE, CUT_SIZE)];
  cutViewZoom = 1;
  cutViewPanX = 0;
  cutViewPanY = 0;
  cutZoomInput.value = 100;
  cutTool = "wand";
  syncCutTools();
  cutRender();
  cutModal.hidden = false;
  cutModal.querySelector(".x-cut-modal-card").focus();
}

// The visible source rectangle on the editing canvas for the current zoom/pan.
// Pan is stored in display pixels; zoom 2x shows the centered half, and the
// pan is clamped so the view never leaves the editing canvas.
function cutViewRect() {
  const z = cutViewZoom;
  const sw = CUT_SIZE / z;
  const sh = CUT_SIZE / z;
  const limit = Math.max(0, (CUT_SIZE - sw) / 2); // display px
  cutViewPanX = Math.max(-limit, Math.min(limit, cutViewPanX));
  cutViewPanY = Math.max(-limit, Math.min(limit, cutViewPanY));
  const sx = Math.max(0, Math.min((CUT_SIZE - sw) / 2 + cutViewPanX * (sw / CUT_SIZE), CUT_SIZE - sw));
  const sy = Math.max(0, Math.min((CUT_SIZE - sh) / 2 + cutViewPanY * (sh / CUT_SIZE), CUT_SIZE - sh));
  return { sx, sy, sw, sh };
}

// Redraws the display canvas from the editing canvas at the current zoom/pan.
function cutRender() {
  if (!editCanvas) return;
  const rect = cutViewRect();
  const dctx = cutCanvas.getContext("2d");
  dctx.clearRect(0, 0, CUT_SIZE, CUT_SIZE);
  dctx.imageSmoothingEnabled = true;
  dctx.imageSmoothingQuality = "high";
  dctx.drawImage(editCanvas, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, CUT_SIZE, CUT_SIZE);
}

// Display coordinate -> editing canvas coordinate.
function cutMapPos(x, y) {
  const rect = cutViewRect();
  return {
    x: rect.sx + (x / CUT_SIZE) * rect.sw,
    y: rect.sy + (y / CUT_SIZE) * rect.sh
  };
}

// EVERY mutation of the editing canvas goes through this single entry point,
// which snapshots the resulting state (so undo steps back one edit) and always
// re-renders the display canvas afterwards. Brushes pass push=false and push
// once on pointerup so one stroke is one undo step.
function cutMutate(operation, push) {
  operation();
  if (push !== false) cutPushState();
  cutRender();
}

function closeCutModal() {
  if (aiBusy) return;
  cutModal.hidden = true;
  if (petObjectUrl) { URL.revokeObjectURL(petObjectUrl); petObjectUrl = ""; }
  petUpload.focus();
}

function cutEventPos(event) {
  const rect = cutCanvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (CUT_SIZE / rect.width),
    y: (event.clientY - rect.top) * (CUT_SIZE / rect.height)
  };
}

// Flood-fill a region of similar color from a seed into `img`; returns the
// number of pixels made transparent. Pixels within the tolerance of the seed
// color (RGB distance) become transparent.
function floodFillInto(img, seedX, seedY, tolerance) {
  const { data, width, height } = img;
  const tol = tolerance * tolerance * 3;
  const si = (seedY * width + seedX) * 4;
  const sr = data[si];
  const sg = data[si + 1];
  const sb = data[si + 2];
  const visited = new Uint8Array(width * height);
  const queue = [[seedX, seedY]];
  visited[seedY * width + seedX] = 1;
  let cleared = 0;
  while (queue.length) {
    const [x, y] = queue.pop();
    const p = (y * width + x) * 4;
    const dr = data[p] - sr;
    const dg = data[p + 1] - sg;
    const db = data[p + 2] - sb;
    if (dr * dr + dg * dg + db * db > tol) continue;
    if (data[p + 3] > 0) {
      data[p + 3] = 0;
      cleared += 1;
    }
    const neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const ni = ny * width + nx;
      if (visited[ni]) continue;
      visited[ni] = 1;
      queue.push([nx, ny]);
    }
  }
  return cleared;
}

// Magic wand: clicking a background point erases that color region.
function cutFloodFillAt(x, y) {
  const img = cutCtx.getImageData(0, 0, CUT_SIZE, CUT_SIZE);
  const seedIndex = Math.round(y) * CUT_SIZE + Math.round(x);
  if (img.data[seedIndex * 4 + 3] < 10) {
    cutHintSet("That spot is already transparent — click a colored background area instead");
    return;
  }
  const cleared = floodFillInto(img, Math.round(x), Math.round(y), Number(cutTolerance.value));
  if (cleared < 256) {
    petFlash("No background found here — click a background area, or raise the tolerance", true);
    cutHintSet("Nothing erased — click a background area, or raise Tolerance");
    return;
  }
  cutMutate(() => cutCtx.putImageData(img, 0, 0));
  cutHintSet("Erased " + cleared + " px — keep clicking leftovers, or raise Tolerance for more");
}

function cutHintSet(message) {
  const hint = document.getElementById("cutHint");
  if (hint) hint.textContent = message;
}

// Short feedback bubble shown just above a toolbar button (e.g. after clicking
// Auto cut: "click a colored background to tidy up").
function cutTooltip(message, button) {
  let tip = document.getElementById("x-cut-tooltip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "x-cut-tooltip";
    tip.className = "x-cut-tooltip";
    cutModal.querySelector(".x-cut-modal-card").appendChild(tip);
  }
  tip.textContent = message;
  if (button && button.getBoundingClientRect) {
    const card = cutModal.querySelector(".x-cut-modal-card").getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    tip.style.left = (rect.left - card.left + rect.width / 2) + "px";
    tip.style.top = (rect.top - card.top) + "px";
  }
  tip.classList.add("visible");
  clearTimeout(cutTooltip.timer);
  cutTooltip.timer = setTimeout(() => tip.classList.remove("visible"), 2400);
}

// Hold Space to pan the canvas with any tool (drag = paint otherwise).
let cutSpacePan = false;
document.addEventListener("keydown", (event) => {
  if (event.key === " " && !cutModal.hidden) {
    cutSpacePan = true;
    cutCanvas.style.cursor = "grab";
    event.preventDefault();
  }
});
document.addEventListener("keyup", (event) => {
  if (event.key === " ") {
    cutSpacePan = false;
    cutCanvas.style.cursor = "";
  }
});

// One-click auto cut: erase from all four corners (the usual background
// placement). Falls back to a hint instead of silently doing nothing.
function cutAutoCut(button) {
  const img = cutCtx.getImageData(0, 0, CUT_SIZE, CUT_SIZE);
  const tolerance = Number(cutTolerance.value);
  let cleared = 0;
  const corners = [[2, 2], [CUT_SIZE - 3, 2], [2, CUT_SIZE - 3], [CUT_SIZE - 3, CUT_SIZE - 3]];
  for (const [x, y] of corners) cleared += floodFillInto(img, x, y, tolerance);
  if (cleared < 1024) {
    petFlash("No solid background found — click the background on the canvas instead, or raise the tolerance", true);
    cutHintSet("No solid background at the corners — use the wand on the canvas, or raise Tolerance");
    cutTooltip("四角无纯色背景，点画布背景试试", button);
    return;
  }
  cutMutate(() => cutCtx.putImageData(img, 0, 0));
  cutTool = "wand";
  syncCutTools();
  cutHintSet("Removed the background from the corners — click any leftover area with the wand");
  cutTooltip("残留处点一下", button);
}

// --- AI cut (U2-Net local segmentation) ---------------------------------------
// Uses the packaged u2netp ONNX model and ONNX Runtime WASM backend, then
// applies the subject mask as the cutout's alpha. Nothing leaves the device.

async function aiCut(button) {
  if (aiBusy || !cutCtx) return;
  aiSetBusy(true);
  cutHintSet("AI cut in progress… loading the on-device model");
  cutTooltip("处理中…", button);
  try {
    const session = await PetCore.getAiSession();
    const feeds = {};
    feeds[session.inputNames[0]] = new ort.Tensor("float32", PetCore.preprocess(editCanvas), [1, 3, PetCore.AI_INPUT_SIZE, PetCore.AI_INPUT_SIZE]);
    const output = await session.run(feeds);
    const mask = output[session.outputNames[0]].data;
    cutMutate(() => PetCore.applyMask(editCanvas, mask));
    petFlash("AI cut done — refine the edges with the brushes if needed");
    cutHintSet("AI cut done — clean up the edges with the Erase/Restore brushes");
    cutTooltip("完成！用笔刷修边", button);
  } catch (error) {
    petFlash(error && error.message ? error.message : "AI cut failed — try again", true);
  } finally {
    aiSetBusy(false);
  }
}

function cutBrushAt(x, y) {
  const radius = Math.max(1, Number(cutBrushSize.value) / 2);
  cutCtx.save();
  cutCtx.beginPath();
  cutCtx.arc(x, y, radius, 0, Math.PI * 2);
  cutCtx.clip();
  if (cutTool === "erase") {
    cutCtx.globalCompositeOperation = "destination-out";
    cutCtx.fillStyle = "#000";
    cutCtx.fillRect(0, 0, CUT_SIZE, CUT_SIZE);
  } else {
    cutCtx.globalCompositeOperation = "source-over";
    cutCtx.drawImage(cutOriginalCanvas, 0, 0);
  }
  cutCtx.restore();
}

// A hollow outline in the given color, shaped by the cutout's alpha mask:
// the subject's edge is detected (binary alpha -> boundary), dilated into a
// stroke, and the interior stays transparent.
async function cutConfirm() {
  try {
    const cutLarge = editCanvas.toDataURL("image/png");
    const small = document.createElement("canvas");
    small.width = 256;
    small.height = 256;
    const sctx = small.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(editCanvas, 0, 0, 256, 256);
    const cutSmall = small.toDataURL("image/png");
    const silhouettes = {
      x: PetCore.makeOutlineFrom(editCanvas, "#536471"),
      instagram: PetCore.makeOutlineFrom(editCanvas, "#000000"),
      xiaohongshu: PetCore.makeOutlineFrom(editCanvas, "#808080")
    };
    const iconScale = Number(petIconScaleInput.value) / 100 || 0.9;
    await chrome.storage.local.set({
      petCutoutLarge: cutLarge,
      petCutoutSmall: cutSmall,
      petSilhouettes: silhouettes,
      petImageLarge: cutLarge,
      petImageSmall: cutSmall,
      petIconScale: iconScale
    });
    closeCutModal();
    petFlash("Pet updated");
    catRain(cutSmall);
    refreshPetUI();
  } catch (_error) {
    petFlash("Couldn't process that image", true);
  }
}

// Celebration: varied pet cutouts settle into a dense staggered pile with
// light collisions, fill the viewport, hold, then fade out together.
let catRainRunId = 0;
let catRainCleanup = null;
function catRain(imageSrc) {
  const runId = ++catRainRunId;
  if (catRainCleanup) catRainCleanup();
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
  let allDoneAt = 0;
  const HOLD_MS = 650;
  const FADE_MS = 350;
  const FORCE_FADE_AFTER_MS = 900;
  const forceFadeAt = Math.max(...drops.map((drop) => drop.start)) + FORCE_FADE_AFTER_MS;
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
      const progress = Math.max(0, (t - allDoneAt - HOLD_MS) / FADE_MS);
      overlay.style.opacity = String(1 - progress);
      if (progress >= 1) {
        cleanup();
        return;
      }
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

petEdit.addEventListener("click", async () => {
  const { petCutoutLarge } = await chrome.storage.local.get({ petCutoutLarge: "" });
  if (!petCutoutLarge) return;
  try {
    const bitmap = await createImageBitmap(await (await fetch(petCutoutLarge)).blob());
    cutOpenFrom(bitmap, bitmap.width, bitmap.height);
  } catch (_error) {
    petFlash("Couldn't load the saved cutout", true);
  }
});

cutCancel.addEventListener("click", closeCutModal);
cutUse.addEventListener("click", cutConfirm);
cutModal.addEventListener("click", (event) => {
  if (event.target === cutModal) closeCutModal();
});

for (const tool of cutModal.querySelectorAll(".x-cut-tool")) {
  tool.addEventListener("click", () => {
    const name = tool.dataset.tool;
    if (name === "ai") {
      aiCut(tool);
      return;
    }
    if (name === "auto") {
      cutAutoCut(tool);
      return;
    }
    if (name === "undo") {
      if (cutStack.length > 1) {
        cutStack.pop();
        cutApplyState();
        cutTooltip("已撤回上一步", tool);
      } else {
        cutTooltip("没有可撤回的步骤", tool);
      }
      return;
    }
    if (name === "reset") {
      cutReset();
      cutTooltip("已重置", tool);
      return;
    }
    cutTool = name;
    syncCutTools();
  });
}

// Pointer interaction on the display canvas:
// - wand tool: click = flood-fill erase at that point; drag = pan the view.
// - erase/restore tools: drag = paint the brush (mapped into the edit canvas).
// - mouse wheel: zoom the view.
cutCanvas.addEventListener("pointerdown", (event) => {
  const pos = cutEventPos(event);
  cutCanvas.setPointerCapture(event.pointerId);
  // Space (any tool) or the wand tool pans by dragging; otherwise paint.
  if (cutSpacePan || cutTool === "wand") {
    cutPointer = { mode: "wand", startX: pos.x, startY: pos.y, lastX: pos.x, lastY: pos.y, panning: false };
    return;
  }
  cutPointer = { mode: "brush", lastX: pos.x, lastY: pos.y };
  cutDrawing = true;
  const mapped = cutMapPos(pos.x, pos.y);
  cutMutate(() => cutBrushAt(mapped.x, mapped.y), false);
});
cutCanvas.addEventListener("pointermove", (event) => {
  if (!cutPointer) return;
  const pos = cutEventPos(event);
  if (cutPointer.mode === "wand") {
    const dx = pos.x - cutPointer.startX;
    const dy = pos.y - cutPointer.startY;
    if (Math.hypot(dx, dy) > 6) {
      cutPointer.panning = true;
      cutViewPanX += pos.x - cutPointer.lastX;
      cutViewPanY += pos.y - cutPointer.lastY;
      cutViewRect(); // clamps the pan
      cutRender();
    }
    cutPointer.lastX = pos.x;
    cutPointer.lastY = pos.y;
    return;
  }
  const mapped = cutMapPos(pos.x, pos.y);
  cutMutate(() => cutBrushAt(mapped.x, mapped.y), false);
});
cutCanvas.addEventListener("pointerup", () => {
  if (cutPointer && cutPointer.mode === "wand" && !cutPointer.panning) {
    const mapped = cutMapPos(cutPointer.startX, cutPointer.startY);
    cutFloodFillAt(mapped.x, mapped.y);
  } else if (cutPointer && cutPointer.mode === "brush" && cutDrawing) {
    cutPushState(); // one stroke = one undo step
    cutRender();
  }
  cutPointer = null;
  cutDrawing = false;
});
cutCanvas.addEventListener("pointercancel", () => {
  cutPointer = null;
  cutDrawing = false;
});
cutCanvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  const factor = event.deltaY < 0 ? 1.1 : 0.9;
  cutViewZoom = Math.max(1, Math.min(3, cutViewZoom * factor));
  cutZoomInput.value = Math.round(cutViewZoom * 100);
  cutRender();
}, { passive: false });
cutZoomInput.addEventListener("input", () => {
  cutViewZoom = Math.max(1, Math.min(3, Number(cutZoomInput.value) / 100));
  cutRender();
});

// Toolbar icon size preference: the worker regenerates the extension icon,
// and the Settings preview re-renders live with the same subject-sizing math.
let petIconSourceUrl = "";

function renderIconPreview() {
  if (!petIconSourceUrl) return;
  const img = new Image();
  img.onload = () => {
    try {
      const size = 128;
      const scale = Number(petIconScaleInput.value) / 100 || 0.9;
      const probe = document.createElement("canvas");
      probe.width = img.naturalWidth;
      probe.height = img.naturalHeight;
      const pctx = probe.getContext("2d", { willReadFrequently: true });
      if (!pctx) return;
      pctx.drawImage(img, 0, 0);
      const pixels = pctx.getImageData(0, 0, probe.width, probe.height).data;
      let minX = probe.width;
      let minY = probe.height;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < probe.height; y += 1) {
        for (let x = 0; x < probe.width; x += 1) {
          if (pixels[(y * probe.width + x) * 4 + 3] > 8) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      const out = document.createElement("canvas");
      out.width = size;
      out.height = size;
      const ctx = out.getContext("2d");
      if (maxX >= 0) {
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const ratio = (size * scale) / Math.max(bw, bh);
        const w = bw * ratio;
        const h = bh * ratio;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, minX, minY, bw, bh, (size - w) / 2, (size - h) / 2, w, h);
      }
      petIconPreview.src = out.toDataURL("image/png");
    } catch (_error) {}
  };
  img.src = petIconSourceUrl;
}

petIconScaleInput.addEventListener("input", async () => {
  const scale = Number(petIconScaleInput.value) / 100;
  await chrome.storage.local.set({ petIconScale: scale });
  renderIconPreview();
});

const petStyleBlock = document.getElementById("petStyleBlock");
const petStyleCutoutPreview = document.getElementById("petStyleCutoutPreview");
const petStyleCutoutPreviewIg = document.getElementById("petStyleCutoutPreviewIg");
const petStyleCutoutPreviewXhs = document.getElementById("petStyleCutoutPreviewXhs");
const petStyleOptions = Array.from(document.querySelectorAll(".pet-style-option"));

function petStyleSelect(style) {
  for (const option of petStyleOptions) {
    option.classList.toggle("active", option.dataset.style === style);
  }
}

for (const option of petStyleOptions) {
  option.addEventListener("click", async () => {
    const style = option.dataset.style;
    await chrome.storage.local.set({ petIconStyle: style });
    petStyleSelect(style);
    petFlash("Button icon updated");
  });
}

function refreshPetUI() {
  chrome.storage.local.get({ petCutoutLarge: "", petIconScale: 0.9, petIconStyle: "", petSilhouettes: null }).then(({
    petCutoutLarge, petIconScale, petIconStyle, petSilhouettes
  }) => {
    if (petCutoutLarge) {
      petPreview.src = petCutoutLarge;
      petIconRow.hidden = false;
      petStyleBlock.hidden = false;
      petAdvanced.hidden = false;
      petEdit.hidden = false;
      petIconScaleInput.value = Math.round((petIconScale || 0.9) * 100);
      petIconSourceUrl = petCutoutLarge;
      renderIconPreview();
      const cutoutSrc = petSilhouettes && (petSilhouettes.x || petSilhouettes.instagram || petSilhouettes.xiaohongshu);
      if (cutoutSrc) {
        // Per-platform previews: X / Instagram / Xiaohongshu side by side.
        petStyleCutoutPreview.src = (petSilhouettes && petSilhouettes.x) || cutoutSrc;
        petStyleCutoutPreviewIg.src = (petSilhouettes && petSilhouettes.instagram) || cutoutSrc;
        petStyleCutoutPreviewXhs.src = (petSilhouettes && petSilhouettes.xiaohongshu) || cutoutSrc;
      }
      petStyleSelect(petIconStyle === "default" ? "default" : "cutout");
    } else {
      petIconRow.hidden = true;
      petStyleBlock.hidden = true;
      petAdvanced.hidden = true;
      petEdit.hidden = true;
      petPreview.src = "assets/cat-success.png";
      petIconSourceUrl = "";
    }
  });
}

refreshPetUI();
