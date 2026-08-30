const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const core = require("./core.js");

function storageArea(backing) {
  return {
    async get(query) {
      if (query === null) return Object.fromEntries(backing);
      if (typeof query === "string") return backing.has(query) ? { [query]: backing.get(query) } : {};
      const result = { ...(query || {}) };
      for (const key of Object.keys(result)) if (backing.has(key)) result[key] = backing.get(key);
      return result;
    },
    async set(values) {
      for (const [key, value] of Object.entries(values)) backing.set(key, value);
    },
    async remove(key) {
      for (const item of Array.isArray(key) ? key : [key]) backing.delete(item);
    }
  };
}

const localData = new Map();
const syncData = new Map();
let messageListener;
let installedListener;
let storageChangedListener;
let eagleEndpoint;
let eaglePayload;
const eaglePayloads = [];
const folderCreates = [];
const trashRequests = [];
const updateRequests = [];
const folderGets = [];
const setIconCalls = [];
const downloadCalls = [];
const blobFetches = [];
let mockItems = [];
let eagleOffline = false;

// Fake IndexedDB for the saved-directory handle (same schema as the options
// page: "x-eagle-save-dir" / store "dirs" / key "main").
const dirStore = new Map();
const fakeIndexedDB = {
  open() {
    const req = { onupgradeneeded: null, onsuccess: null, onerror: null, result: null };
    req.result = {
      objectStoreNames: { contains: () => true },
      transaction: (name, mode) => ({
        objectStore: (storeName) => ({
          get(key) {
            const r = { onsuccess: null, onerror: null, result: undefined, error: null };
            queueMicrotask(() => { r.result = dirStore.get(key); if (r.onsuccess) r.onsuccess(); });
            return r;
          },
          put(value, key) {
            const r = { onsuccess: null, onerror: null, result: key, error: null };
            queueMicrotask(() => { dirStore.set(key, value); if (r.onsuccess) r.onsuccess(); });
            return r;
          }
        })
      })
    };
    queueMicrotask(() => { if (req.onsuccess) req.onsuccess(); });
    return req;
  }
};

const recentFoldersMock = [
  { id: "FOLDER_RECENT_1", name: "🎬创意视频", children: [] },
  { id: "FOLDER_RECENT_2", name: "字体效果", children: [] }
];
const treeMock = [
  { id: "FOLDER_ROOT", name: "AI 进步！！", children: [{ id: "FOLDER_CHILD", name: "vibecoding创意", children: [] }] },
  { id: "FOLDER_VIDEO", name: "🎬创意视频", children: [] }
];

const chrome = {
  action: {
    async setBadgeBackgroundColor() {},
    async setBadgeText() {},
    async setIcon(options) { setIconCalls.push(options); }
  },
  alarms: {
    async create() {},
    onAlarm: { addListener() {} }
  },
  runtime: {
    onInstalled: { addListener(listener) { installedListener = listener; } },
    onStartup: { addListener() {} },
    onMessage: { addListener(listener) { messageListener = listener; } }
  },
  downloads: {
    async download(options) { downloadCalls.push(options); return 1; }
  },
  storage: {
    local: storageArea(localData),
    sync: storageArea(syncData),
    onChanged: { addListener(listener) { storageChangedListener = listener; } }
  }
};

// Fake canvas/bitmap so the worker's icon pipeline (OffscreenCanvas +
// createImageBitmap) runs under Node. The fake is fully opaque, so the subject
// bounding box is the whole image.
class FakeCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.ctx = null;
  }
  getContext() {
    if (!this.ctx) {
      this.ctx = {
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
        drawImage(source) {
          if (source == null) throw new TypeError("drawImage: invalid source");
        },
        getImageData() {
          return {
            data: new Uint8ClampedArray(this.width * this.height * 4).fill(255),
            width: this.width,
            height: this.height
          };
        }
      };
    }
    return this.ctx;
  }
}

async function createImageBitmap() {
  return { width: 100, height: 100 };
}

async function fetch(url, options) {
  eagleEndpoint = url;
  const body = options && options.body ? JSON.parse(options.body) : null;
  if (url.includes("/api/application/info")) {
    if (eagleOffline) {
      return { ok: false, async json() { return { status: "error", message: "offline" }; } };
    }
    return { ok: true, async json() { return { status: "success", data: { version: "3.0" } }; } };
  }
  if (url.includes("/api/item/addFromURL")) {
    eaglePayload = body;
    eaglePayloads.push(body);
  }
  if (url.includes(".twimg.com/") || url.includes(".cdninstagram.com/") || url.includes(".xhscdn.com/") || url.includes(".rednotecdn.com/")) {
    // Direct media fetch used by the saved-folder write path.
    blobFetches.push(url);
    return { ok: true, async blob() { return new Blob(["fake-media"]); } };
  }
  if (url.includes("/api/item/moveToTrash")) {
    trashRequests.push(body);
    return { ok: true, async json() { return { status: "success", data: {} }; } };
  }
  if (url.includes("/api/v2/item/update")) {
    updateRequests.push(body);
    return { ok: true, async json() { return { status: "success", data: {} }; } };
  }
  if (url.includes("/api/item/update")) {
    updateRequests.push(body);
    return { ok: true, async json() { return { status: "success", data: {} }; } };
  }
  if (url.includes("/api/v2/folder/get")) {
    folderGets.push(url);
    const data = url.includes("isRecent=true") ? recentFoldersMock : treeMock;
    return { ok: true, async json() { return { status: "success", data: { data } }; } };
  }
  if (url.includes("/api/item/list")) {
    return { ok: true, async json() { return { status: "success", data: mockItems }; } };
  }
  if (url.includes("/api/folder/create")) {
    folderCreates.push(body);
    return { ok: true, async json() { return { status: "success", data: { id: "FOLDER_X" } }; } };
  }
  if (url.includes("/api/folder/list")) {
    return { ok: true, async json() { return { status: "success", data: [] }; } };
  }
  return { ok: true, async json() { return { status: "success", data: {} }; } };
}

const source = fs.readFileSync(require.resolve("./service_worker.js"), "utf8");
vm.runInNewContext(source, {
  AbortController,
  URL,
  Blob,
  chrome,
  clearTimeout,
  console,
  Date,
  fetch,
  importScripts() {},
  indexedDB: fakeIndexedDB,
  setTimeout,
  TwitterEagleCore: core
});

assert.equal(typeof messageListener, "function");
assert.equal(typeof installedListener, "function");

function archive(payload, senderUrl) {
  return new Promise((resolve) => {
    const keepAlive = messageListener({ type: "archive-post", payload }, { tab: { url: senderUrl } }, resolve);
    assert.equal(keepAlive, true);
  });
}

function sendMessage(type, payload, senderUrl) {
  return new Promise((resolve) => {
    const keepAlive = messageListener({ type, payload }, { tab: { url: senderUrl || "https://x.com/" } }, resolve);
    assert.equal(keepAlive, true);
  });
}

// list-folders carries its `recent` flag on the message root (same shape the
// content script sends).
function sendFolderList(recent) {
  return new Promise((resolve) => {
    const keepAlive = messageListener({ type: "list-folders", recent }, { tab: { url: "https://x.com/" } }, resolve);
    assert.equal(keepAlive, true);
  });
}

(async () => {
  const response = await archive({
    platform: "x",
    postId: "1999999999999999999",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4", extension: "mp4" }]
  }, "https://x.com/home");

  assert.equal(response.ok, true);
  assert.equal(response.count, 1);
  assert.equal(response.queued, 0);
  assert.ok(response.token && /^xeagle:locate:/.test(response.token), "plain saves return a locate token too");
  assert.equal(eagleEndpoint, "http://localhost:41595/api/item/addFromURL");
  assert.equal(eaglePayload.url, "https://video.twimg.com/high.mp4");
  assert.equal(eaglePayload.website, "https://x.com/i/status/1999999999999999999");
  assert.deepEqual(eaglePayload.tags, ["X", "Unsorted"]);
  assert.equal(eaglePayload.annotation, "Imported directly by CAT·LOGUE from X", "plain saves keep the default annotation");
  assert.equal(eaglePayload.folderId, undefined, "plain saves carry no folderId (Unsorted)");

  const instagram = await archive({
    platform: "instagram",
    postId: "DExample_12",
    postType: "reel",
    media: [
      { kind: "photo", url: "https://scontent-hkg1-2.cdninstagram.com/photo.jpg" },
      { kind: "video", url: "https://instagram.fhkg1-2.fna.fbcdn.net/video.mp4" }
    ]
  }, "https://www.instagram.com/");
  assert.equal(instagram.ok, true);
  assert.equal(instagram.count, 2);
  assert.equal(eaglePayloads.at(-1).website, "https://www.instagram.com/reel/DExample_12/");
  assert.deepEqual(eaglePayloads.at(-1).tags, ["Instagram", "Unsorted"]);
  assert.equal(eaglePayloads.at(-1).headers.referer, "https://www.instagram.com/");

  const xhs = await archive({
    platform: "xiaohongshu",
    postId: "69669b5c000000001a0330c7",
    media: [{ kind: "photo", url: "https://sns-webpic-qc.xhscdn.com/photo.jpg" }]
  }, "https://www.xiaohongshu.com/explore/69669b5c000000001a0330c7");
  assert.equal(xhs.ok, true);
  assert.equal(eaglePayloads.at(-1).website, "https://www.xiaohongshu.com/explore/69669b5c000000001a0330c7");
  assert.deepEqual(eaglePayloads.at(-1).tags, ["Xiaohongshu", "Unsorted"]);

  const xhsNet = await archive({
    platform: "xiaohongshu",
    postId: "6a7d592c000000003301107b",
    media: [{ kind: "video", url: "https://sns-video-hw.xhscdn.net/video.mp4" }]
  }, "https://www.xiaohongshu.com/explore/6a7d592c000000003301107b");
  assert.equal(xhsNet.ok, true);
  assert.equal(xhsNet.count, 1);
  assert.equal(eaglePayloads.at(-1).url, "https://sns-video-hw.xhscdn.net/video.mp4");

  const rednote = await archive({
    platform: "xiaohongshu",
    postId: "6a7d592c000000003301107b",
    website: "https://www.rednote.com/explore/6a7d592c000000003301107b",
    media: [{ kind: "video", url: "https://sns-video-qc.rednotecdn.com/video.mp4" }]
  }, "https://www.rednote.com/discovery/item/6a7d592c000000003301107b");
  assert.equal(rednote.ok, true);
  assert.equal(eaglePayloads.at(-1).website, "https://www.rednote.com/explore/6a7d592c000000003301107b");
  assert.equal(eaglePayloads.at(-1).url, "https://sns-video-qc.rednotecdn.com/video.mp4");

  // --- Inspiration flow: immediate save lands in Unsorted (no folderId) ---
  const inspirationAuto = await archive({
    platform: "instagram",
    postId: "DExample_12",
    postType: "reel",
    media: [{ kind: "video", url: "https://instagram.fhkg1-2.fna.fbcdn.net/video.mp4" }],
    inspiration: true,
    time: "01:23",
    note: "01:23"
  }, "https://www.instagram.com/");
  assert.equal(inspirationAuto.ok, true);
  assert.ok(inspirationAuto.token && /^xeagle:locate:/.test(inspirationAuto.token), "locate token returned");
  const autoPayload = eaglePayloads.at(-1);
  assert.match(autoPayload.annotation, /^xeagle:locate:/, "annotation holds the locate token");
  assert.equal(autoPayload.name, "01：23 · Video", "title is time + media label");
  assert.ok(autoPayload.tags.includes("剪辑灵感"), "inspiration tag expected");
  assert.equal(autoPayload.website, "https://www.instagram.com/reel/DExample_12/");
  assert.equal(autoPayload.folderId, undefined, "inspiration saves carry no folderId — they land in Unsorted");
  assert.equal(folderCreates.length, 0, "no folder is ever created for inspiration saves");

  // Default path works on X too.
  const xInspiration = await archive({
    platform: "x",
    postId: "1999999999999999999",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }],
    inspiration: true,
    time: "00:45",
    note: "00:45"
  }, "https://x.com/home");
  assert.equal(xInspiration.ok, true);
  assert.ok(xInspiration.token, "X inspiration returns a token");
  const xPayload = eaglePayloads.at(-1);
  assert.equal(xPayload.name, "00：45 · Video");
  assert.match(xPayload.annotation, /^xeagle:locate:/);
  assert.ok(xPayload.tags.includes("剪辑灵感"));
  assert.equal(xPayload.folderId, undefined, "X inspiration save lands in Unsorted too");

  // --- Folder listing for the panel ---
  const recent = await sendFolderList(true);
  assert.equal(recent.ok, true);
  assert.deepEqual(recent.data, recentFoldersMock);
  assert.ok(folderGets.at(-1).includes("isRecent=true&limit=6"), "recent folders request uses isRecent+limit=6");

  const tree = await sendFolderList(false);
  assert.equal(tree.ok, true);
  assert.deepEqual(tree.data, treeMock);

  // --- Organize step messages ---

  // inspiration-update with a folderId: single v2 item update with folders,
  // no re-import, no trash, no folder creation.
  const token = "TOKEN_ORGANIZE";
  mockItems = [{
    id: "ITEM_1",
    annotation: token,
    ext: "mp4",
    url: "https://x.com/i/status/1999999999999999999"
  }];
  const updateResp = await sendMessage("inspiration-update", {
    token,
    note: "01:23 转场 匹配剪辑",
    folderId: "FOLDER_RECENT_1"
  });
  assert.equal(updateResp.ok, true);
  assert.equal(updateResp.movedTo, "FOLDER_RECENT_1");
  const upd = updateRequests.at(-1);
  assert.equal(upd.id, "ITEM_1");
  assert.equal(upd.name, "01：23 · 转场 匹配剪辑");
  assert.equal(upd.annotation, "01:23 转场 匹配剪辑");
  assert.deepEqual(upd.folders, ["FOLDER_RECENT_1"], "moves into the chosen folder");
  assert.equal(folderCreates.length, 0, "organizing never creates folders");
  assert.equal(trashRequests.length, 0, "no re-import / trash dance");

  // inspiration-update without a folderId: keeps the item in Unsorted
  // (folders: []), only the title/note are applied.
  mockItems = [{ id: "ITEM_2", annotation: token, ext: "mp4" }];
  const updatePlain = await sendMessage("inspiration-update", {
    token,
    note: "00:30 运镜"
  });
  assert.equal(updatePlain.ok, true);
  assert.equal(updatePlain.updated, 1);
  assert.equal(updatePlain.movedTo, "Unsorted");
  const updPlain = updateRequests.at(-1);
  assert.equal(updPlain.id, "ITEM_2");
  assert.equal(updPlain.name, "00：30 · 运镜");
  assert.deepEqual(updPlain.folders, [], "no folder chosen -> stays in Unsorted");

  // inspiration-discard removes the just-saved items.
  mockItems = [{ id: "ITEM_3", annotation: token, ext: "mp4" }];
  const discardResp = await sendMessage("inspiration-discard", { token });
  assert.equal(discardResp.ok, true);
  assert.equal(discardResp.removed, 1);
  assert.deepEqual(trashRequests.at(-1).itemIds, ["ITEM_3"]);

  // inspiration-finalize keeps the save and clears the token in the annotation.
  mockItems = [{ id: "ITEM_4", annotation: token, ext: "mp4" }];
  const finalizeResp = await sendMessage("inspiration-finalize", { token, note: "01:23" });
  assert.equal(finalizeResp.ok, true);
  assert.equal(finalizeResp.kept, 1);

  // Image undo window end: finalize restores the default annotation for
  // plain (non-inspiration) saves.
  const tokenImg = "TOKEN_IMG";
  mockItems = [{ id: "ITEM_5", annotation: tokenImg, ext: "jpg" }];
  const finalizeImg = await sendMessage("inspiration-finalize", {
    token: tokenImg,
    note: "",
    platform: "x",
    inspiration: false
  });
  assert.equal(finalizeImg.ok, true);
  assert.equal(finalizeImg.kept, 1);
  assert.equal(
    updateRequests.at(-1).annotation,
    "Imported directly by CAT·LOGUE from X",
    "plain-save finalize restores the default annotation"
  );

  // Image undo toggle: discard-by-website removes the contiguous run of
  // newest items with the same source website (older items before/after are
  // left alone).
  mockItems = [
    { id: "OLD_1", annotation: "", url: "https://old.example.com/1", isDeleted: false },
    { id: "ITEM_6", annotation: "Imported directly by CAT·LOGUE from Instagram", url: "https://www.instagram.com/p/Db_6JgoM2Zx/", isDeleted: false },
    { id: "ITEM_7", annotation: "Imported directly by CAT·LOGUE from Instagram", url: "https://www.instagram.com/p/Db_6JgoM2Zx/", isDeleted: false },
    { id: "OLD_2", annotation: "", url: "https://old.example.com/2", isDeleted: false }
  ];
  const discardWebsite = await sendMessage("inspiration-discard-website", {
    website: "https://www.instagram.com/p/Db_6JgoM2Zx/"
  });
  assert.equal(discardWebsite.ok, true);
  assert.equal(discardWebsite.removed, 2, "deletes the whole just-saved run");
  assert.deepEqual(trashRequests.at(-1).itemIds, ["ITEM_6", "ITEM_7"]);

  // --- Upgrade cleanup: legacy inspiration settings are removed ---
  syncData.set("inspirationFolder", "🎬创意视频");
  syncData.set("inspirationCategories", []);
  localData.set("inspiration-folder-ids", { "🎬创意视频": "FOLDER_OLD" });
  await installedListener();
  assert.equal(syncData.has("inspirationFolder"), false, "legacy inspirationFolder cleared on update");
  assert.equal(syncData.has("inspirationCategories"), false, "legacy inspirationCategories cleared on update");
  assert.equal(localData.has("inspiration-folder-ids"), false, "legacy folder-id cache cleared on update");

  assert.equal(localData.has("pending-url-imports"), false);

  // --- No-Eagle download mode ----------------------------------------------

  const folderWrites = [];
  const folderHandle = {
    name: "My Picks",
    async getFileHandle(name) {
      return {
        async createWritable() {
          return {
            async write(blob) { folderWrites.push({ name, size: blob && blob.size }); },
            async close() {}
          };
        }
      };
    }
  };

  const downloadPayload = {
    platform: "x",
    postId: "1999999999999999999",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }]
  };

  // "always" + default Chrome download folder: one chrome.downloads call with
  // a relative CAT·LOGUE/ filename, no Eagle import, no queue, no locate token.
  syncData.set("downloadMode", "always");
  syncData.set("saveLocation", "default");
  const addFromUrlCount = eaglePayloads.length;
  const downloadAlways = await archive(downloadPayload, "https://x.com/home");
  assert.equal(downloadAlways.ok, true);
  assert.equal(downloadAlways.downloaded, true, "download branch is flagged");
  assert.equal(downloadAlways.count, 1);
  assert.equal(downloadAlways.queued, 0);
  assert.equal(downloadAlways.token, "", "no locate token in download mode");
  assert.equal(downloadCalls.length, 1, "chrome.downloads used");
  assert.deepEqual(downloadCalls.at(-1), {
    url: "https://video.twimg.com/high.mp4",
    filename: "CAT·LOGUE/x-1999999999999999999.mp4",
    saveAs: false
  }, "default location: relative CAT·LOGUE/ filename, no save-as");
  assert.equal(eaglePayloads.length, addFromUrlCount, "no Eagle import in download mode");

  // "ask": save-as dialog every time.
  syncData.set("saveLocation", "ask");
  await archive(downloadPayload, "https://x.com/home");
  assert.equal(downloadCalls.at(-1).saveAs, true, "ask -> saveAs: true");

  // X photos often carry the real type as ?format= instead of a path
  // extension — the saved file must use that suffix.
  syncData.set("saveLocation", "default");
  await archive({
    platform: "x",
    postId: "2999999999999999999",
    media: [{ kind: "photo", url: "https://pbs.twimg.com/media/photo-id?format=webp&name=large" }]
  }, "https://x.com/home");
  assert.equal(downloadCalls.at(-1).filename, "CAT·LOGUE/x-2999999999999999999.webp", "format query drives the extension");

  // "folder" with a stored handle: fetch the media and write it directly into
  // the chosen directory (basename only), no chrome.downloads at all.
  dirStore.set("main", folderHandle);
  syncData.set("saveLocation", "folder");
  const blobFetchCount = blobFetches.length;
  const beforeFolderDownload = downloadCalls.length;
  const downloadFolder = await archive({
    platform: "instagram",
    postId: "DExample_12",
    media: [
      { kind: "photo", url: "https://scontent-hkg1-2.cdninstagram.com/photo.jpg" },
      { kind: "photo", url: "https://scontent-hkg1-2.cdninstagram.com/photo2.jpg" }
    ]
  }, "https://www.instagram.com/");
  assert.equal(downloadFolder.downloaded, true);
  assert.equal(downloadFolder.count, 2);
  assert.equal(downloadCalls.length, beforeFolderDownload, "folder write must not touch chrome.downloads");
  assert.equal(blobFetches.length - blobFetchCount, 2, "each item is fetched for the folder write");
  assert.deepEqual(folderWrites.map((w) => w.name), [
    "instagram-DExample_12-1.jpg",
    "instagram-DExample_12-2.jpg"
  ], "basename without CAT·LOGUE/ prefix (handles cannot create / paths)");
  assert.ok(folderWrites.every((w) => w.size === "fake-media".length), "blob written");

  // "folder" but no stored handle (e.g. browser restart lost permission):
  // gracefully falls back to the regular Chrome download.
  dirStore.delete("main");
  const beforeFallback = downloadCalls.length;
  const folderFallback = await archive(downloadPayload, "https://x.com/home");
  assert.equal(folderFallback.downloaded, true);
  assert.equal(folderFallback.count, 1);
  assert.equal(downloadCalls.length, beforeFallback + 1, "falls back to chrome.downloads");
  assert.equal(downloadCalls.at(-1).filename, "CAT·LOGUE/x-1999999999999999999.mp4");

  // "auto" + Eagle unreachable -> download branch.
  eagleOffline = true;
  syncData.set("downloadMode", "auto");
  syncData.set("saveLocation", "default");
  const beforeAuto = downloadCalls.length;
  const autoOffline = await archive(downloadPayload, "https://x.com/home");
  assert.equal(autoOffline.downloaded, true, "auto mode falls back when Eagle is off");
  assert.equal(downloadCalls.length, beforeAuto + 1);

  // "auto" + Eagle reachable -> normal Eagle import (addFromURL), no download.
  eagleOffline = false;
  const beforeReachable = downloadCalls.length;
  const beforeImportCount = eaglePayloads.length;
  const autoReachable = await archive(downloadPayload, "https://x.com/home");
  assert.equal(autoReachable.downloaded, undefined, "Eagle path is not flagged as download");
  assert.equal(downloadCalls.length, beforeReachable, "no download when Eagle is up");
  assert.equal(eaglePayloads.length, beforeImportCount + 1, "Eagle import happens");

  // "off": never downloads — Eagle path only (queue behavior unchanged).
  syncData.set("downloadMode", "off");
  const beforeOff = downloadCalls.length;
  const offMode = await archive(downloadPayload, "https://x.com/home");
  assert.equal(offMode.downloaded, undefined);
  assert.equal(downloadCalls.length, beforeOff, "off never downloads");

  // Clean up state so later assertions see defaults again.
  dirStore.clear();
  syncData.delete("downloadMode");
  syncData.delete("saveLocation");

  console.log("service worker tests: OK");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
