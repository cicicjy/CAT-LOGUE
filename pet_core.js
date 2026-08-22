/* global globalThis, ort */
// Shared pet-processing core used by both the Settings page (full cutout
// editor) and the popup (one-click "Upload & AI cut"). Everything runs
// locally: the u2netp model is downloaded once and cached (Cache API), the
// onnxruntime WASM backend is single-threaded, and assets are stored only in
// chrome.storage.local. Nothing is uploaded.
(function (root) {
  "use strict";

  const CUT_SIZE = 640;
  const SILHOUETTE_SIZE = 128;
  const OUTLINE_RADIUS = 3; // stroke half-width in 128px space
  const OUTLINE_FILL = 0.82; // subject fills ~82% of the outline canvas (centered)
  const AI_MODEL_URL = "https://cdn.jsdelivr.net/npm/free-background-remover@1.0.6/u2netp.onnx";
  const AI_WASM_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/";
  const AI_INPUT_SIZE = 320;

  let aiSessionPromise = null;

  function hexToRgb(hex) {
    const value = parseInt(String(hex).replace("#", ""), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  function dilateMask(mask, size, radius) {
    const out = new Uint8Array(size * size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let found = false;
        for (let dy = -radius; dy <= radius && !found; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
            if (mask[ny * size + nx]) { found = true; break; }
          }
        }
        if (found) out[y * size + x] = 1;
      }
    }
    return out;
  }

  async function aiFetchModel() {
    try {
      const cache = await caches.open("x-eagle-ai");
      const hit = await cache.match(AI_MODEL_URL);
      if (hit) return await hit.arrayBuffer();
    } catch (_error) {}
    const response = await fetch(AI_MODEL_URL);
    if (!response.ok) throw new Error("Couldn't download the AI model (network issue?)");
    const buffer = await response.arrayBuffer();
    try {
      const cache = await caches.open("x-eagle-ai");
      await cache.put(AI_MODEL_URL, new Response(buffer));
    } catch (_error) {}
    return buffer;
  }

  function getAiSession() {
    if (!aiSessionPromise) {
      aiSessionPromise = (async () => {
        if (typeof ort === "undefined" || !ort.InferenceSession) {
          throw new Error("AI engine is not available");
        }
        if (ort.env && ort.env.wasm) {
          ort.env.wasm.wasmPaths = AI_WASM_BASE;
          ort.env.wasm.numThreads = 1; // no SharedArrayBuffer in extension pages
        }
        const model = await aiFetchModel();
        return ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
      })().catch((error) => {
        aiSessionPromise = null;
        throw error;
      });
    }
    return aiSessionPromise;
  }

  // Source photo -> 640x640 canvas with the photo fitted (contain, centered).
  function makeBaseCanvas(source, w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = CUT_SIZE;
    canvas.height = CUT_SIZE;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const base = Math.min(CUT_SIZE / w, CUT_SIZE / h);
    const rw = w * base;
    const rh = h * base;
    ctx.drawImage(source, (CUT_SIZE - rw) / 2, (CUT_SIZE - rh) / 2, rw, rh);
    return canvas;
  }

  // 640 canvas -> [1,3,320,320] float32 tensor data (0..1, NCHW).
  function preprocess(canvas) {
    const size = AI_INPUT_SIZE;
    const src = document.createElement("canvas");
    src.width = size;
    src.height = size;
    const sctx = src.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(canvas, 0, 0, size, size);
    const data = sctx.getImageData(0, 0, size, size).data;
    const count = size * size;
    const input = new Float32Array(3 * count);
    for (let i = 0; i < count; i += 1) {
      input[i] = data[i * 4] / 255;
      input[count + i] = data[i * 4 + 1] / 255;
      input[2 * count + i] = data[i * 4 + 2] / 255;
    }
    return input;
  }

  // Run u2netp on the canvas; returns the 320x320 subject mask (0..1).
  async function runAi(canvas) {
    const session = await getAiSession();
    const feeds = {};
    feeds[session.inputNames[0]] = new ort.Tensor("float32", preprocess(canvas), [1, 3, AI_INPUT_SIZE, AI_INPUT_SIZE]);
    const output = await session.run(feeds);
    return output[session.outputNames[0]].data;
  }

  // Replace the canvas alpha with the upscaled subject mask (colors unchanged).
  function applyMask(canvas, mask) {
    const size = AI_INPUT_SIZE;
    const small = document.createElement("canvas");
    small.width = size;
    small.height = size;
    const sctx = small.getContext("2d");
    const img = sctx.createImageData(size, size);
    for (let i = 0, n = size * size; i < n; i += 1) {
      const a = Math.max(0, Math.min(255, Math.round(mask[i] * 255)));
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 255;
      img.data[i * 4 + 2] = 255;
      img.data[i * 4 + 3] = a;
    }
    sctx.putImageData(img, 0, 0);
    const scaled = document.createElement("canvas");
    scaled.width = canvas.width;
    scaled.height = canvas.height;
    const bctx = scaled.getContext("2d");
    bctx.imageSmoothingEnabled = true;
    bctx.imageSmoothingQuality = "high";
    bctx.drawImage(small, 0, 0, canvas.width, canvas.height);
    const maskData = bctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const ctx = canvas.getContext("2d");
    const current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    for (let i = 0, n = canvas.width * canvas.height; i < n; i += 1) {
      current.data[i * 4 + 3] = maskData[i * 4 + 3];
    }
    ctx.putImageData(current, 0, 0);
  }

  // A hollow outline in the given color, shaped by the canvas's alpha mask.
  // The subject is cropped to its bounds, scaled to a fixed fill and centered,
  // so the icon always sits centered at a consistent size.
  function makeOutlineFrom(canvas, color) {
    const size = SILHOUETTE_SIZE;
    const small = document.createElement("canvas");
    small.width = size;
    small.height = size;
    const sctx = small.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, size, size);
    const data = sctx.getImageData(0, 0, size, size).data;
    let minX = size;
    let minY = size;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (data[(y * size + x) * 4 + 3] > 30) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const subj = document.createElement("canvas");
    subj.width = size;
    subj.height = size;
    const sctx2 = subj.getContext("2d");
    if (maxX >= 0) {
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const ratio = (size * OUTLINE_FILL) / Math.max(bw, bh);
      const w = bw * ratio;
      const h = bh * ratio;
      sctx2.imageSmoothingEnabled = true;
      sctx2.imageSmoothingQuality = "high";
      sctx2.drawImage(small, minX, minY, bw, bh, (size - w) / 2, (size - h) / 2, w, h);
    }
    const subData = sctx2.getImageData(0, 0, size, size).data;
    const count = size * size;
    const binary = new Uint8Array(count);
    for (let i = 0; i < count; i += 1) binary[i] = subData[i * 4 + 3] > 30 ? 1 : 0;
    const edge = new Uint8Array(count);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const i = y * size + x;
        if (!binary[i]) continue;
        const left = x > 0 ? binary[i - 1] : 0;
        const right = x < size - 1 ? binary[i + 1] : 0;
        const up = y > 0 ? binary[i - size] : 0;
        const down = y < size - 1 ? binary[i + size] : 0;
        if (!(left && right && up && down)) edge[i] = 1;
      }
    }
    const stroke = dilateMask(edge, size, OUTLINE_RADIUS);
    const out = document.createElement("canvas");
    out.width = size;
    out.height = size;
    const octx = out.getContext("2d");
    const img = octx.createImageData(size, size);
    const [cr, cg, cb] = hexToRgb(color);
    for (let i = 0; i < count; i += 1) {
      img.data[i * 4] = cr;
      img.data[i * 4 + 1] = cg;
      img.data[i * 4 + 2] = cb;
      img.data[i * 4 + 3] = stroke[i] * 255;
    }
    octx.putImageData(img, 0, 0);
    return out.toDataURL("image/png");
  }

  // One-shot: upload a photo -> AI cut -> cutout + per-platform outlines.
  async function buildCutoutAssets(source, w, h) {
    const canvas = makeBaseCanvas(source, w, h);
    const mask = await runAi(canvas);
    applyMask(canvas, mask);
    const cutoutLarge = canvas.toDataURL("image/png");
    const smallCanvas = document.createElement("canvas");
    smallCanvas.width = 256;
    smallCanvas.height = 256;
    const sctx = smallCanvas.getContext("2d");
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(canvas, 0, 0, 256, 256);
    const cutoutSmall = smallCanvas.toDataURL("image/png");
    const silhouettes = {
      x: makeOutlineFrom(canvas, "#536471"),
      instagram: makeOutlineFrom(canvas, "#000000"),
      xiaohongshu: makeOutlineFrom(canvas, "#808080")
    };
    return { cutoutLarge, cutoutSmall, silhouettes };
  }

  root.PetCore = {
    AI_MODEL_URL,
    AI_INPUT_SIZE,
    CUT_SIZE,
    SILHOUETTE_SIZE,
    OUTLINE_RADIUS,
    OUTLINE_FILL,
    applyMask,
    buildCutoutAssets,
    getAiSession,
    makeBaseCanvas,
    makeOutlineFrom,
    preprocess,
    runAi
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
