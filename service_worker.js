/* global TwitterEagleCore */
importScripts("core.js");

const DEFAULT_SETTINGS = {
  namePrefix: "Untitled",
  tags: ["Unsorted"]
};

const RETRY_ALARM = "x-eagle-retry";
const PENDING_KEY = "pending-url-imports";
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
  return TwitterEagleCore.sanitizeName([
    settings.namePrefix || "Untitled",
    mediaLabel(task.kind) + position,
    TwitterEagleCore.formatDate(task.createdAt)
  ].join(" · "));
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
  await eagleRequest("/api/item/addFromURL", {
    method: "POST",
    body: {
      url: task.url,
      name: taskName(task, settings),
      website: task.website,
      annotation: "Imported directly by X-Eagle from " + platform.label,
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

async function startArchive(platform, payload) {
  const postId = validatePostId(platform, payload && (payload.postId || payload.tweetId));
  if (!postId) throw new Error("Could not identify this post");
  const media = Array.isArray(payload.media)
    ? payload.media.map((item) => validateMedia(platform, item)).filter(Boolean).slice(0, 40)
    : [];
  if (!media.length) throw new Error("No media found. Open the post and try again");

  const website = websiteFor(platform, postId, payload);
  const createdAt = new Date().toISOString();
  const tasks = media.map((item, index) => ({
    id: platform + ":" + postId + ":" + (index + 1) + ":" + createdAt,
    platform,
    postId,
    website,
    url: item.url,
    kind: item.kind,
    index: index + 1,
    total: media.length,
    createdAt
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
  return { count: imported, queued: queued.length };
}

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
  const local = await chrome.storage.local.get(null);
  const legacyKeys = Object.keys(local).filter((key) => key.startsWith("archive-download:") || key.startsWith("download-source:"));
  if (legacyKeys.length) await chrome.storage.local.remove(legacyKeys);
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
  return false;
});
