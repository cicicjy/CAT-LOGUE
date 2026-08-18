/* global TwitterEagleCore */
importScripts("core.js");

const DEFAULT_SETTINGS = {
  namePrefix: "Untitled",
  tags: ["Unsorted"],
  inspirationFolder: "🎬创意视频",
  inspirationCategories: [
    { name: "字体效果", keywords: ["字体", "文字", "字效", "花字", "字幕", "标题", "typography", "title"] },
    { name: "转场效果", keywords: ["转场", "过渡", "切换", "匹配剪辑", "滑盖", "遮罩", "transition"] },
    { name: "图片效果", keywords: ["图片", "图像", "海报", "拼贴", "贴纸", "图形", "photo", "image"] },
    { name: "数据效果", keywords: ["数据", "图表", "可视化", "数字", "信息图", "data", "chart"] },
    { name: "调色效果", keywords: ["调色", "色调", "滤镜", "色彩", "胶片", "电影感", "color", "grade"] },
    { name: "音效效果", keywords: ["音效", "声音", "拟音", "配音", "音画", "sound", "sfx"] },
    { name: "运镜效果", keywords: ["运镜", "推拉", "摇移", "跟拍", "手持", "航拍", "camera"] }
  ]
};

const RETRY_ALARM = "x-eagle-retry";
const PENDING_KEY = "pending-url-imports";
const FOLDER_CACHE_KEY = "inspiration-folder-ids";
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
    if (hostname === "xiaohongshu.com" || hostname.endsWith(".xiaohongshu.com")) return "xiaohongshu";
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
    hostEndsWith(hostname, "xhscdn.net") || hostEndsWith(hostname, "xhsimg.com");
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

function matchCategory(note, categories) {
  const text = String(note || "").toLowerCase();
  for (const category of Array.isArray(categories) ? categories : []) {
    const keywords = Array.isArray(category && category.keywords) ? category.keywords : [];
    if (keywords.some((keyword) => text.includes(String(keyword).toLowerCase()))) {
      return String(category.name || "").trim();
    }
  }
  return "";
}

async function getFolderCache() {
  const stored = await chrome.storage.local.get({ [FOLDER_CACHE_KEY]: {} });
  return stored && stored[FOLDER_CACHE_KEY] && typeof stored[FOLDER_CACHE_KEY] === "object"
    ? stored[FOLDER_CACHE_KEY]
    : {};
}

async function setFolderCache(cache) {
  await chrome.storage.local.set({ [FOLDER_CACHE_KEY]: cache });
}

async function createFolder(folderName, parentId) {
  const payload = await eagleRequest("/api/folder/create", {
    method: "POST",
    body: parentId ? { folderName, parent: parentId } : { folderName }
  });
  return payload.data && payload.data.id ? payload.data.id : "";
}

function childrenOf(folder) {
  if (Array.isArray(folder && folder.children)) return folder.children;
  if (Array.isArray(folder && folder.folders)) return folder.folders;
  return [];
}

// Resolves the destination folder for an inspiration import.
// Returns { folderId, categoryName }. Falls back to the inspiration main
// folder when no category matches. Throws when Eagle cannot be reached so
// the task gets queued and retried later.
async function resolveFolderId(task, settings) {
  const mainName = String(settings.inspirationFolder || "🎬创意视频").trim() || "🎬创意视频";
  let categoryName = "";
  if (task.category && task.category !== "auto") {
    categoryName = String(task.category).trim();
  } else if (task.note) {
    categoryName = matchCategory(task.note, settings.inspirationCategories);
  }

  const cacheKey = categoryName ? mainName + "::" + categoryName : mainName;
  const cache = await getFolderCache();
  if (cache[cacheKey]) return { folderId: cache[cacheKey], categoryName };

  const list = await eagleRequest("/api/folder/list");
  const tree = Array.isArray(list.data) ? list.data : [];
  const main = tree.find((folder) => folder && folder.name === mainName);
  let mainId = cache[mainName] || (main && main.id ? main.id : await createFolder(mainName, null));
  if (!mainId) throw new Error("Could not create the inspiration folder in Eagle");
  cache[mainName] = mainId;

  let folderId = mainId;
  if (categoryName) {
    const child = childrenOf(main || {}).find((folder) => folder && folder.name === categoryName);
    const childId = child && child.id ? child.id : await createFolder(categoryName, mainId);
    if (childId) {
      folderId = childId;
      cache[mainName + "::" + categoryName] = childId;
    }
  }
  await setFolderCache(cache);
  return { folderId, categoryName };
}

async function importTask(task) {
  const settings = await getSettings();
  const platform = PLATFORM_INFO[task.platform] || PLATFORM_INFO.x;
  const tags = Array.from(new Set([platform.label, ...settings.tags].filter(Boolean)));
  let annotation = "Imported directly by X-Eagle from " + platform.label;
  let folderId = "";
  if (task.inspiration) {
    if (!tags.includes(INSPIRATION_TAG)) tags.push(INSPIRATION_TAG);
    // The locate token goes into the annotation so the fresh item can be found
    // again for the organize step; the real note is applied afterwards.
    annotation = task.locateToken || annotation;
    const resolved = await resolveFolderId(task, settings);
    folderId = resolved.folderId;
  }
  await eagleRequest("/api/item/addFromURL", {
    method: "POST",
    body: {
      url: task.url,
      name: taskName(task, settings),
      website: task.website,
      annotation,
      tags,
      ...(folderId ? { folderId } : {}),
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
    category: inspiration ? String(payload.category || "") : "",
    locateToken
  }));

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

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.sync.get(null);
  let tags = Array.isArray(current.tags)
    ? current.tags.map((tag) => tag === "待命名" ? "Unsorted" : tag)
    : DEFAULT_SETTINGS.tags;
  if (tags.length === 2 && tags.includes("X") && tags.includes("Unsorted")) tags = ["Unsorted"];
  // Migrate the legacy plain "创意视频" default to the emoji folder the user
  // keeps in Eagle; leave any custom folder name untouched.
  let inspirationFolder = current.inspirationFolder;
  if (!inspirationFolder || inspirationFolder === "创意视频") {
    inspirationFolder = DEFAULT_SETTINGS.inspirationFolder;
  }
  await chrome.storage.sync.set({
    ...DEFAULT_SETTINGS,
    ...current,
    namePrefix: !current.namePrefix || current.namePrefix === "待命名" ? "Untitled" : current.namePrefix,
    tags,
    inspirationFolder
  });
  const local = await chrome.storage.local.get(null);
  const legacyKeys = Object.keys(local).filter((key) => key.startsWith("archive-download:") || key.startsWith("download-source:"));
  if (legacyKeys.length) await chrome.storage.local.remove(legacyKeys);
  // Drop cached Eagle folder ids on update so the extension re-resolves the
  // current folder structure (folders may have been renamed or rebuilt).
  await chrome.storage.local.remove(FOLDER_CACHE_KEY);
  await chrome.alarms.create(RETRY_ALARM, { periodInMinutes: 1 });
  await setStatus({ ok: null, message: "Ready · click Eagle on any post" });
});

chrome.runtime.onStartup.addListener(async () => {
  await chrome.alarms.create(RETRY_ALARM, { periodInMinutes: 1 });
  await retryPending();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === RETRY_ALARM) await retryPending();
});

// --- Inspiration organize step ---------------------------------------------
// The click already saved the media with a locate token in the annotation.
// These handlers locate those items and either finalize the default save
// (clear the token), apply a user note/category, or discard the save.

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

async function resolveFolderForCategory(categoryName, settings) {
  const mainName = String(settings.inspirationFolder || "🎬创意视频").trim() || "🎬创意视频";
  if (!categoryName) return "";
  const cacheKey = mainName + "::" + categoryName;
  const cache = await getFolderCache();
  if (cache[cacheKey]) return cache[cacheKey];

  const list = await eagleRequest("/api/folder/list");
  const tree = Array.isArray(list.data) ? list.data : [];
  const main = tree.find((folder) => folder && folder.name === mainName);
  let mainId = cache[mainName] || (main && main.id ? main.id : await createFolder(mainName, null));
  if (!mainId) throw new Error("Could not create the inspiration folder in Eagle");
  cache[mainName] = mainId;

  const child = (main ? childrenOf(main) : []).find((folder) => folder && folder.name === categoryName);
  let childId = child && child.id ? child.id : await createFolder(categoryName, mainId);
  if (!childId) childId = mainId;
  cache[mainName + "::" + categoryName] = childId;
  await setFolderCache(cache);
  return childId;
}

async function handleInspirationUpdate(payload) {
  const token = String(payload.token || "");
  if (!token) throw new Error("Missing save token");
  const items = await findItemsByToken(token);
  if (!items.length) throw new Error("The saved item could not be found in Eagle");
  const settings = await getSettings();
  const note = String(payload.note || "");
  const requested = String(payload.category || "");
  const categoryName = requested && requested !== "auto"
    ? requested
    : matchCategory(note, settings.inspirationCategories);
  const media = Array.isArray(payload.media) ? payload.media : [];

  if (!categoryName) {
    // Keep the item where it is; just apply the title and the note.
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const label = labelFromExt(item.ext);
      await eagleRequest("/api/item/update", {
        method: "POST",
        body: {
          id: item.id,
          name: titleFromNote(note, label, items.length, i + 1),
          annotation: note
        }
      });
    }
    return { updated: items.length };
  }

  // A category was chosen: re-import into that folder (the item was saved in
  // the inspiration root) and trash the temporary root copies — but only after
  // verifying the re-import actually landed. Eagle may deduplicate or ask the
  // user about a duplicate; if the user skips it, we must keep the original.
  const folderId = await resolveFolderForCategory(categoryName, settings);
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const mediaItem = media[i] || {};
    const url = mediaItem.url ? mediaItem.url : item.url;
    const label = labelFromExt(item.ext);
    const title = titleFromNote(note, label, items.length, i + 1);
    const requestBody = {
      url,
      name: title,
      website: item.url || "",
      annotation: note,
      tags: [INSPIRATION_TAG, String(PLATFORM_INFO[item.platform] ? PLATFORM_INFO[item.platform].label : "")].filter(Boolean),
      folderId,
      headers: { referer: "https://www.instagram.com/" }
    };
    const before = await countInFolder(folderId, item.url || "");
    await eagleRequest("/api/item/addFromURL", { method: "POST", body: requestBody });
    // Confirm the re-import landed (the user may have skipped the duplicate
    // dialog, in which case we keep the original item untouched).
    const after = await countInFolder(folderId, item.url || "");
    if (after > before) {
      await eagleRequest("/api/item/moveToTrash", {
        method: "POST",
        body: { itemIds: [item.id] }
      });
    }
  }
  return { updated: items.length, movedTo: categoryName };
}

async function countInFolder(folderId, website) {
  try {
    const list = await eagleRequest("/api/item/list?limit=200&folders=" + encodeURIComponent(folderId));
    const items = Array.isArray(list.data) ? list.data : [];
    return items.filter((item) => item && item.url === website && item.isDeleted !== true).length;
  } catch (_error) {
    return -1; // verification unavailable -> do not trash the original
  }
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
    : "Imported directly by X-Eagle from " + platform.label;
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
