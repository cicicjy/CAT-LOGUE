/* global TwitterEagleCore */
importScripts("core.js");

const DEFAULT_SETTINGS = {
  namePrefix: "Untitled",
  tags: ["Unsorted"],
  downloadMode: "auto", // auto (fall back when Eagle is down) | always | off
  saveLocation: "folder" // folder (picked in Settings) | ask (save-as each time) | default (Chrome downloads)
};

const RETRY_ALARM = "x-eagle-retry";
const PENDING_KEY = "pending-url-imports";
const INSPIRATION_TAG = "剪辑灵感";
const EAGLE_BASE_URL = "http://localhost:41595";
const PLATFORM_INFO = {
  x: { label: "X", referer: "https://x.com/" },
  instagram: { label: "Instagram", referer: "https://www.instagram.com/" },
  xiaohongshu: { label: "Xiaohongshu", referer: "https://www.xiaohongshu.com/" }
};

async function getSettings() {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS, ...stored };
}

async function setStatus(status) {
  const payload = { ...status, updatedAt: new Date().toISOString() };
  await chrome.storage.local.set({ status: payload });
  await chrome.action.setBadgeText({ text: "" });
}

chrome.action.setBadgeText({ text: "" });

async function eagleRequest(endpoint, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(EAGLE_BASE_URL + endpoint, {
      method: options.method || "GET",
      headers: {
        "Accept": "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal
    });
    const payload = await response.json();
    if (!response.ok || payload.status !== "success") {
      throw new Error(payload.message || "Eagle returned an error");
    }
    return payload;
  } catch (error) {
    if (error && error.name === "AbortError") throw new Error("Eagle timed out while importing");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function senderPlatform(value) {
  try {
    const hostname = new URL(String(value || "")).hostname.toLowerCase();
    if (hostname === "x.com" || hostname === "www.x.com" || hostname === "twitter.com" || hostname === "www.twitter.com") return "x";
    if (hostname === "instagram.com" || hostname === "www.instagram.com") return "instagram";
    if (hostname === "xiaohongshu.com" || hostname.endsWith(".xiaohongshu.com") ||
      hostname === "rednote.com" || hostname.endsWith(".rednote.com")) return "xiaohongshu";
    return "";
  } catch (_error) {
    return "";
  }
}

function validatePostId(platform, value) {
  const id = String(value || "");
  if (platform === "x") return /^\d{10,20}$/.test(id) ? id : "";
  if (platform === "instagram") return /^[A-Za-z0-9_-]{5,30}$/.test(id) ? id : "";
  if (platform === "xiaohongshu") return /^[a-f0-9]{24}$/i.test(id) ? id : "";
  return "";
}

function hostEndsWith(hostname, suffix) {
  return hostname === suffix || hostname.endsWith("." + suffix);
}

function allowedMediaHost(platform, hostname) {
  if (platform === "x") return hostname === "pbs.twimg.com" || hostname === "video.twimg.com";
  if (platform === "instagram") return hostEndsWith(hostname, "cdninstagram.com") || hostEndsWith(hostname, "fbcdn.net");
  if (platform === "xiaohongshu") return hostEndsWith(hostname, "xhscdn.com") ||
    hostEndsWith(hostname, "xhscdn.net") || hostEndsWith(hostname, "xhsimg.com") ||
    hostEndsWith(hostname, "rednotecdn.com");
  return false;
}

function validateMedia(platform, item) {
  if (!item || !["photo", "video", "gif"].includes(item.kind)) return null;
  try {
    const url = new URL(item.url);
    if (url.protocol !== "https:" || !allowedMediaHost(platform, url.hostname.toLowerCase())) return null;
    return { kind: item.kind, url: url.href };
  } catch (_error) {
    return null;
  }
}

function websiteFor(platform, postId, payload) {
  if (platform === "x") return "https://x.com/i/status/" + postId;
  if (platform === "instagram") {
    const type = payload && payload.postType === "reel" ? "reel" : "p";
    return "https://www.instagram.com/" + type + "/" + postId + "/";
  }
  try {
    const requested = new URL(String(payload && payload.website || ""));
    if (requested.hostname === "rednote.com" || requested.hostname.endsWith(".rednote.com")) {
      return "https://www.rednote.com/explore/" + postId;
    }
  } catch (_error) {}
  return "https://www.xiaohongshu.com/explore/" + postId;
}

function mediaLabel(kind) {
  if (kind === "video") return "Video";
  if (kind === "gif") return "GIF";
  return "Image";
}

function taskName(task, settings) {
  const position = task.total > 1 ? " " + task.index + "-" + task.total : "";
  if (task.inspiration) {
    const time = task.time || extractTime(task.note);
    const desc = String(task.note || "")
      .replace(/\b\d{1,2}:\d{2}\b/, "")
      .replace(/\s+/g, " ")
      .trim();
    const label = mediaLabel(task.kind) + position;
    const parts = [];
    // Use a full-width colon "：" in the title: Eagle strips half-width ":"
    // from item names (00:03 -> 0003), so only the full-width form survives.
    if (time) parts.push(String(time).replace(":", "："));
    if (desc) {
      parts.push(desc);
      if (task.total > 1) parts.push(label);
    } else {
      parts.push(label);
    }
    return TwitterEagleCore.sanitizeName(parts.join(" · "));
  }
  return TwitterEagleCore.sanitizeName([
    settings.namePrefix || "Untitled",
    mediaLabel(task.kind) + position,
    TwitterEagleCore.formatDate(task.createdAt)
  ].join(" · "));
}

function extractTime(note) {
  const match = String(note || "").match(/\b(\d{1,2}):(\d{2})\b/);
  if (!match) return "";
  return String(match[1]).padStart(2, "0") + ":" + match[2];
}

async function getPending() {
  const stored = await chrome.storage.local.get({ [PENDING_KEY]: [] });
  return Array.isArray(stored[PENDING_KEY]) ? stored[PENDING_KEY] : [];
}

async function setPending(tasks) {
  await chrome.storage.local.set({ [PENDING_KEY]: tasks });
}

async function enqueue(tasks) {
  const pending = await getPending();
  const known = new Set(pending.map((task) => task.id));
  for (const task of tasks) if (!known.has(task.id)) pending.push(task);
  await setPending(pending.slice(-200));
}

async function importTask(task) {
  const settings = await getSettings();
  const platform = PLATFORM_INFO[task.platform] || PLATFORM_INFO.x;
  const tags = Array.from(new Set([platform.label, ...settings.tags].filter(Boolean)));
  let annotation = "Imported directly by CAT·LOGUE from " + platform.label;
  if (task.inspiration) {
    if (!tags.includes(INSPIRATION_TAG)) tags.push(INSPIRATION_TAG);
    // The locate token goes into the annotation so the fresh item can be found
    // again for the organize step; the real note is applied afterwards.
    annotation = task.locateToken || annotation;
  }
  // Inspiration saves land in Eagle's built-in Unsorted area: no folderId is
  // sent and no folder is ever created. The panel's "organize" step moves the
  // item afterwards (v2 item update with folders) when the user picks one.
  await eagleRequest("/api/item/addFromURL", {
    method: "POST",
    body: {
      url: task.url,
      name: taskName(task, settings),
      website: task.website,
      annotation,
      tags,
      headers: { referer: platform.referer }
    }
  });
}

async function retryPending() {
  const pending = await getPending();
  if (!pending.length) return { imported: 0, remaining: 0 };
  const remaining = [];
  let imported = 0;
  for (const task of pending) {
    try {
      await importTask(task);
      imported += 1;
    } catch (_error) {
      remaining.push(task);
    }
  }
  await setPending(remaining);
  if (imported) {
    await setStatus({
      ok: remaining.length === 0,
      message: remaining.length
        ? imported + " imported · " + remaining.length + " still waiting for Eagle"
        : "Queued media has been imported"
    });
  }
  return { imported, remaining: remaining.length };
}

// --- No-Eagle download mode --------------------------------------------------
// When Eagle is not running (or the user forces it), media is downloaded to
// the chosen location instead of imported: the Chrome download folder (under
// CAT·LOGUE/), a directory picked in Settings (File System Access handle), or
// the system "save as" dialog every time.

const DOWNLOAD_DIR_NAME = "CAT·LOGUE";

async function eagleReachable() {
  try {
    await eagleRequest("/api/application/info");
    return true;
  } catch (_error) {
    return false;
  }
}

function mediaExtension(task) {
  try {
    const url = new URL(task.url);
    const dot = url.pathname.lastIndexOf(".");
    const ext = dot >= 0 ? url.pathname.slice(dot + 1).toLowerCase() : "";
    if (/^[a-z0-9]{2,5}$/.test(ext)) return ext;
    // X media often carries the real type as ?format=jpg|webp instead of a
    // path extension — without it the saved file would get the wrong suffix.
    const format = String(url.searchParams.get("format") || "").toLowerCase();
    if (/^[a-z0-9]{2,5}$/.test(format)) return format;
  } catch (_error) {}
  if (task.kind === "video") return "mp4";
  if (task.kind === "gif") return "gif";
  return "jpg";
}

function saveDirHandle() {
  return new Promise((resolve) => {
    try {
      const openReq = indexedDB.open("x-eagle-save-dir", 1);
      openReq.onupgradeneeded = () => {
        if (!openReq.result.objectStoreNames.contains("dirs")) openReq.result.createObjectStore("dirs");
      };
      openReq.onsuccess = () => {
        const db = openReq.result;
        const tx = db.transaction("dirs", "readonly");
        const get = tx.objectStore("dirs").get("main");
        get.onsuccess = () => resolve(get.result || null);
        get.onerror = () => resolve(null);
      };
      openReq.onerror = () => resolve(null);
    } catch (_error) {
      resolve(null);
    }
  });
}

async function downloadOne(task, settings) {
  const baseName = task.platform + "-" + task.postId +
    (task.total > 1 ? "-" + task.index : "") + "." + mediaExtension(task);
  if (settings.saveLocation === "folder") {
    try {
      const dir = await saveDirHandle();
      if (dir) {
        // Directly inside the chosen directory — a FileSystemDirectoryHandle
        // cannot create files with a "/" in the name, so no CAT·LOGUE/ prefix.
        const blob = await (await fetch(task.url)).blob();
        const handle = await dir.getFileHandle(baseName, { create: true });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        return;
      }
    } catch (_error) {
      // The stored handle can lose its permission (e.g. after a browser
      // restart) — fall back to the regular Chrome download in that case.
    }
  }
  await chrome.downloads.download({
    url: task.url,
    filename: DOWNLOAD_DIR_NAME + "/" + baseName,
    saveAs: settings.saveLocation === "ask"
  });
}

async function downloadTasks(tasks, settings) {
  let downloaded = 0;
  let failed = 0;
  for (const task of tasks) {
    try {
      await downloadOne(task, settings);
      downloaded += 1;
    } catch (_error) {
      failed += 1;
    }
  }
  return { downloaded, failed };
}

async function startArchive(platform, payload) {
  const postId = validatePostId(platform, payload && (payload.postId || payload.tweetId));
  if (!postId) throw new Error("Could not identify this post");
  const media = Array.isArray(payload.media)
    ? payload.media.map((item) => validateMedia(platform, item)).filter(Boolean).slice(0, 40)
    : [];
  if (!media.length) throw new Error("No media found. Open the post and try again");

  const website = websiteFor(platform, postId, payload);
  const createdAt = new Date().toISOString();
  const inspiration = payload.inspiration === true;
  // Unique marker stored in the item annotation so the item(s) just saved can
  // be located again for the "name and organize" step (videos) or the brief
  // undo window (images). The real annotation is applied afterwards.
  const locateToken = "xeagle:locate:" + Date.now().toString(36) + ":" + Math.random().toString(36).slice(2, 8);
  const tasks = media.map((item, index) => ({
    id: platform + ":" + postId + ":" + (index + 1) + ":" + createdAt,
    platform,
    postId,
    website,
    url: item.url,
    kind: item.kind,
    index: index + 1,
    total: media.length,
    createdAt,
    inspiration,
    note: inspiration ? String(payload.note || "") : "",
    time: inspiration ? String(payload.time || "") : "",
    locateToken
  }));

  // Download mode: when Eagle is not running and the mode is "auto" (or the
  // user forced "always"), media goes to the chosen download location instead
  // of Eagle. Basic mode: no inspiration panel, just a direct result toast.
  const settings = await getSettings();
  const useDownload = settings.downloadMode === "always" ||
    (settings.downloadMode === "auto" && !(await eagleReachable()));
  if (useDownload) {
    await setStatus({ ok: null, message: "Saving " + tasks.length + " item" + (tasks.length > 1 ? "s" : "") + "…" });
    const { downloaded, failed } = await downloadTasks(tasks, settings);
    await setStatus({
      ok: failed === 0,
      message: failed
        ? "Saved " + downloaded + " · " + failed + " failed"
        : "Downloaded " + (downloaded > 1 ? downloaded + " items" : "to your computer")
    });
    return { count: downloaded, queued: failed, downloaded: true, token: "" };
  }

  await setStatus({ ok: null, message: "Sending " + tasks.length + " item" + (tasks.length > 1 ? "s" : "") + " to Eagle…" });
  const queued = [];
  let imported = 0;
  for (const task of tasks) {
    try {
      await importTask(task);
      imported += 1;
    } catch (_error) {
      queued.push(task);
    }
  }
  if (queued.length) await enqueue(queued);
  await setStatus({
    ok: queued.length === 0,
    message: queued.length
      ? "Eagle is unavailable · " + queued.length + " item" + (queued.length > 1 ? "s" : "") + " queued"
      : "Saved directly to Eagle" + (imported > 1 ? " · " + imported + " items" : "")
  });
  return { count: imported, queued: queued.length, token: locateToken };
}

// --- Toolbar icon ------------------------------------------------------------
// The extension toolbar icon follows the user's pet: the transparent cutout is
// rendered (subject auto-cropped to its alpha bounds, sized by the user's
// preference) at every icon size and applied via chrome.action.setIcon. The
// source stays a data URL in chrome.storage.local; nothing extra is stored.

const DEFAULT_ICON_PATH = {
  "16": "assets/icon16.png",
  "32": "assets/icon32.png",
  "48": "assets/icon48.png",
  "128": "assets/icon128.png"
};

async function bitmapFromDataUrl(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  return createImageBitmap(blob);
}

function iconImageData(bitmap, size, scale) {
  const probe = new OffscreenCanvas(bitmap.width, bitmap.height);
  const pctx = probe.getContext("2d");
  pctx.drawImage(bitmap, 0, 0);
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
  const out = new OffscreenCanvas(size, size);
  const ctx = out.getContext("2d");
  if (maxX < 0) return ctx.getImageData(0, 0, size, size); // fully transparent
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const ratio = (size * scale) / Math.max(bw, bh);
  const w = bw * ratio;
  const h = bh * ratio;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, minX, minY, bw, bh, (size - w) / 2, (size - h) / 2, w, h);
  return ctx.getImageData(0, 0, size, size);
}

let petIconLastUrl = "";
let petIconBitmap = null;

async function applyPetIcon() {
  try {
    const stored = await chrome.storage.local.get({ petCutoutLarge: "", petIconScale: 0.9 });
    if (!stored.petCutoutLarge) {
      petIconBitmap = null;
      petIconLastUrl = "";
      await chrome.action.setIcon({ path: DEFAULT_ICON_PATH });
      return;
    }
    // Decode the source bitmap only when the cutout itself changes; the size
    // slider only re-renders the cached bitmap.
    if (petIconLastUrl !== stored.petCutoutLarge) {
      petIconBitmap = await bitmapFromDataUrl(stored.petCutoutLarge);
      petIconLastUrl = stored.petCutoutLarge;
    }
    const scale = Math.max(0.7, Math.min(1, Number(stored.petIconScale) || 0.9));
    const imageData = {};
    for (const size of [16, 32, 48, 128]) imageData[size] = iconImageData(petIconBitmap, size, scale);
    await chrome.action.setIcon({ imageData });
  } catch (_error) {
    // Icon rendering failure is non-fatal; keep the default icon.
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.petCutoutLarge || changes.petIconScale) applyPetIcon();
});

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.sync.get(null);
  let tags = Array.isArray(current.tags)
    ? current.tags.map((tag) => tag === "待命名" ? "Unsorted" : tag)
    : DEFAULT_SETTINGS.tags;
  if (tags.length === 2 && tags.includes("X") && tags.includes("Unsorted")) tags = ["Unsorted"];
  await chrome.storage.sync.set({
    ...DEFAULT_SETTINGS,
    ...current,
    namePrefix: !current.namePrefix || current.namePrefix === "待命名" ? "Untitled" : current.namePrefix,
    tags
  });
  // v3.8: the inspiration folder/categories configuration is gone. The panel
  // now picks from Eagle's recently-used folders, and unselected saves land
  // in Unsorted, so the legacy settings and the folder-id cache are cleared.
  await chrome.storage.sync.remove(["inspirationFolder", "inspirationCategories"]);
  const local = await chrome.storage.local.get(null);
  const legacyKeys = Object.keys(local).filter((key) =>
    key.startsWith("archive-download:") || key.startsWith("download-source:") || key === "inspiration-folder-ids"
  );
  if (legacyKeys.length) await chrome.storage.local.remove(legacyKeys);
  await chrome.alarms.create(RETRY_ALARM, { periodInMinutes: 1 });
  await applyPetIcon();
  await setStatus({ ok: null, message: "Ready · click Eagle on any post" });
});

chrome.runtime.onStartup.addListener(async () => {
  await chrome.alarms.create(RETRY_ALARM, { periodInMinutes: 1 });
  await applyPetIcon();
  await retryPending();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === RETRY_ALARM) await retryPending();
});

// --- Inspiration organize step ---------------------------------------------
// The click already saved the media (in Unsorted) with a locate token in the
// annotation. These handlers locate those items and either finalize the save
// (clear the token), apply a user note / move into a chosen folder, or
// discard the save.

async function findItemsByToken(token) {
  const found = [];
  let offset = 0;
  for (let round = 0; round < 20; round += 1) {
    const list = await eagleRequest("/api/item/list?limit=1000&offset=" + offset);
    const items = Array.isArray(list.data) ? list.data : [];
    for (const item of items) {
      if (item && item.annotation === token) found.push(item);
    }
    if (items.length < 1000) break;
    offset += items.length;
  }
  return found;
}

function titleFromNote(note, label, total, index) {
  const time = extractTime(note);
  const desc = String(note || "")
    .replace(/\b\d{1,2}:\d{2}\b/, "")
    .replace(/\s+/g, " ")
    .trim();
  const parts = [];
  if (time) parts.push(String(time).replace(":", "："));
  if (desc) {
    parts.push(desc);
    if (total > 1) parts.push(label + " " + index + "-" + total);
  } else {
    parts.push(label + (total > 1 ? " " + index + "-" + total : ""));
  }
  return TwitterEagleCore.sanitizeName(parts.join(" · "));
}

function labelFromExt(ext) {
  const value = String(ext || "").toLowerCase();
  if (value === "gif") return "GIF";
  if (["m4v", "mov", "mp4", "webm"].includes(value)) return "Video";
  return "Image";
}

// --- Folder listing for the inspiration panel ---------------------------------
// The panel shows Eagle's own "recently used folders" (isRecent=true), plus a
// full folder tree behind the "all folders" entry. Content scripts cannot reach
// localhost directly (CORS), so the worker proxies both calls.

async function listRecentFolders() {
  const payload = await eagleRequest("/api/v2/folder/get?isRecent=true&limit=6");
  return Array.isArray(payload.data && payload.data.data) ? payload.data.data : [];
}

async function listFolderTree() {
  const payload = await eagleRequest("/api/v2/folder/get");
  return Array.isArray(payload.data && payload.data.data) ? payload.data.data : [];
}

async function handleInspirationUpdate(payload) {
  const token = String(payload.token || "");
  if (!token) throw new Error("Missing save token");
  const items = await findItemsByToken(token);
  if (!items.length) throw new Error("The saved item could not be found in Eagle");
  const note = String(payload.note || "");
  const folderId = payload.folderId ? String(payload.folderId) : "";
  // Apply the title/note and move the just-saved items in one update. An empty
  // folderId keeps them in Unsorted (folders: [] is Eagle's unfiled state).
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const label = labelFromExt(item.ext);
    await eagleRequest("/api/v2/item/update", {
      method: "POST",
      body: {
        id: item.id,
        name: titleFromNote(note, label, items.length, i + 1),
        annotation: note,
        folders: folderId ? [folderId] : []
      }
    });
  }
  return { updated: items.length, movedTo: folderId || "Unsorted" };
}

async function handleInspirationDiscard(payload) {
  const token = String(payload.token || "");
  if (!token) return { removed: 0 };
  const items = await findItemsByToken(token);
  if (!items.length) return { removed: 0 };
  await eagleRequest("/api/item/moveToTrash", {
    method: "POST",
    body: { itemIds: items.map((item) => item.id) }
  });
  return { removed: items.length };
}

// Image-only saves don't carry a locate token (their annotation stays the
// default text). The undo toggle deletes the most recently saved items with
// the same source website. Note: Eagle's default list order is newest-first
// (btime); orderBy=-CREATEDATE sorts by the item's own creation date and
// would bury fresh saves, so we must NOT pass it here.
async function handleDiscardByWebsite(payload) {
  const website = String(payload.website || "");
  if (!website) return { removed: 0 };
  const list = await eagleRequest("/api/item/list?limit=100");
  const items = Array.isArray(list.data) ? list.data : [];
  const toDelete = [];
  for (const item of items) {
    if (item && item.url === website && item.isDeleted !== true) {
      toDelete.push(item.id);
    } else if (toDelete.length) {
      break; // end of the contiguous "just saved" run
    }
  }
  if (!toDelete.length) return { removed: 0 };
  await eagleRequest("/api/item/moveToTrash", {
    method: "POST",
    body: { itemIds: toDelete }
  });
  return { removed: toDelete.length };
}

async function handleInspirationFinalize(payload) {
  const token = String(payload.token || "");
  if (!token) return { kept: 0 };
  const inspiration = payload.inspiration === true;
  const note = String(payload.note || "");
  const platform = PLATFORM_INFO[String(payload.platform || "")] || PLATFORM_INFO.x;
  const annotation = inspiration
    ? note
    : "Imported directly by CAT·LOGUE from " + platform.label;
  const items = await findItemsByToken(token);
  for (const item of items) {
    await eagleRequest("/api/item/update", {
      method: "POST",
      body: { id: item.id, annotation }
    });
  }
  return { kept: items.length };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && (message.type === "archive-post" || message.type === "archive-tweet")) {
    const platform = senderPlatform(sender.tab && sender.tab.url);
    const requestedPlatform = message.payload && message.payload.platform || "x";
    if (!platform || platform !== requestedPlatform) {
      sendResponse({ ok: false, message: "This import did not come from a supported page" });
      return false;
    }
    startArchive(platform, message.payload)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => {
        setStatus({ ok: false, message: error.message });
        sendResponse({ ok: false, message: error.message });
      });
    return true;
  }
  if (message && message.type === "check-eagle") {
    eagleRequest("/api/application/info")
      .then((payload) => sendResponse({ ok: true, version: payload.data && payload.data.version }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }
  if (message && message.type === "list-folders") {
    const recent = message.recent === true;
    (recent ? listRecentFolders() : listFolderTree())
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }
  if (message && message.type === "play-cat-rain") {
    // Full-screen celebration on the active tab, no matter the site: if the
    // tab has a CAT·LOGUE content script we message it; otherwise we inject the
    // self-contained rain player (activeTab permission covers the current tab).
    chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || tab.id == null) {
        sendResponse({ ok: true });
        return;
      }
      chrome.tabs.sendMessage(tab.id, { type: "play-cat-rain" }).catch(() => {
        chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["rain_player.js"] }).catch(() => {});
      });
      sendResponse({ ok: true });
    });
    return true;
  }
  if (message && message.type === "retry-now") {
    retryPending()
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }
  if (message && message.type === "inspiration-update") {
    handleInspirationUpdate(message.payload)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => {
        setStatus({ ok: false, message: error.message });
        sendResponse({ ok: false, message: error.message });
      });
    return true;
  }
  if (message && message.type === "inspiration-discard") {
    handleInspirationDiscard(message.payload)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }
  if (message && message.type === "inspiration-discard-website") {
    handleDiscardByWebsite(message.payload)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }
  if (message && message.type === "inspiration-finalize") {
    handleInspirationFinalize(message.payload)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => sendResponse({ ok: false, message: error.message }));
    return true;
  }
  return false;
});
