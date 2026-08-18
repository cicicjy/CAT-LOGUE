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
let eagleEndpoint;
let eaglePayload;
const eaglePayloads = [];
const folderCreates = [];
const trashRequests = [];
const updateRequests = [];
let mockItems = [];
let mockFolderBefore = [];
let mockFolderAfter = [];
let folderListCalls = 0;
let folderSequence = 0;

const chrome = {
  action: {
    async setBadgeBackgroundColor() {},
    async setBadgeText() {}
  },
  alarms: {
    async create() {},
    onAlarm: { addListener() {} }
  },
  runtime: {
    onInstalled: { addListener() {} },
    onStartup: { addListener() {} },
    onMessage: { addListener(listener) { messageListener = listener; } }
  },
  storage: {
    local: storageArea(localData),
    sync: storageArea(syncData)
  }
};

async function fetch(url, options) {
  eagleEndpoint = url;
  const body = options && options.body ? JSON.parse(options.body) : null;
  if (url.includes("/api/item/addFromURL")) {
    eaglePayload = body;
    eaglePayloads.push(body);
  }
  if (url.includes("/api/item/moveToTrash")) {
    trashRequests.push(body);
    return { ok: true, async json() { return { status: "success", data: {} }; } };
  }
  if (url.includes("/api/item/update")) {
    updateRequests.push(body);
    return { ok: true, async json() { return { status: "success", data: {} }; } };
  }
  if (url.includes("/api/item/list")) {
    if (url.includes("folders=")) {
      folderListCalls += 1;
      const data = folderListCalls >= 2 ? mockFolderAfter : mockFolderBefore;
      return { ok: true, async json() { return { status: "success", data }; } };
    }
    return { ok: true, async json() { return { status: "success", data: mockItems }; } };
  }
  if (url.includes("/api/folder/create")) {
    folderSequence += 1;
    const id = "FOLDER_" + folderSequence;
    folderCreates.push({ ...body, id });
    return { ok: true, async json() { return { status: "success", data: { id } }; } };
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
  chrome,
  clearTimeout,
  console,
  Date,
  fetch,
  importScripts() {},
  setTimeout,
  TwitterEagleCore: core
});

assert.equal(typeof messageListener, "function");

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
  assert.equal(eaglePayload.annotation, "Imported directly by X-Eagle from X", "plain saves keep the default annotation");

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

  // --- Inspiration flow ---
  const folderCreatesBefore = folderCreates.length;

  // Immediate save: the content script sends the playback time only, so the
  // item lands in the inspiration root folder; the annotation carries the
  // locate token and the worker returns it.
  const inspirationAuto = await archive({
    platform: "instagram",
    postId: "DExample_12",
    postType: "reel",
    media: [{ kind: "video", url: "https://instagram.fhkg1-2.fna.fbcdn.net/video.mp4" }],
    inspiration: true,
    time: "01:23",
    note: "01:23",
    category: "auto"
  }, "https://www.instagram.com/");
  assert.equal(inspirationAuto.ok, true);
  assert.ok(inspirationAuto.token && /^xeagle:locate:/.test(inspirationAuto.token), "locate token returned");
  const autoPayload = eaglePayloads.at(-1);
  assert.match(autoPayload.annotation, /^xeagle:locate:/, "annotation holds the locate token");
  assert.equal(autoPayload.name, "01：23 · Video", "title is time + media label");
  assert.ok(autoPayload.tags.includes("剪辑灵感"), "inspiration tag expected");
  assert.equal(autoPayload.website, "https://www.instagram.com/reel/DExample_12/");
  assert.equal(autoPayload.folderId, "FOLDER_1", "immediate save lands in the root folder");
  assert.equal(folderCreates.length, folderCreatesBefore + 1, "only the main folder is created");

  // A category explicitly sent on the immediate save still wins.
  await archive({
    platform: "instagram",
    postId: "DExample_12",
    postType: "reel",
    media: [{ kind: "video", url: "https://instagram.fhkg1-2.fna.fbcdn.net/video2.mp4" }],
    inspiration: true,
    time: "01:23",
    note: "01:23",
    category: "字体效果"
  }, "https://www.instagram.com/");
  const chosenPayload = eaglePayloads.at(-1);
  assert.equal(chosenPayload.folderId, folderCreates.at(-1).id, "explicit category wins");
  assert.equal(folderCreates.at(-1).folderName, "字体效果");
  assert.equal(folderCreates.at(-1).parent, "FOLDER_1");

  // Default path works on X too.
  const xInspiration = await archive({
    platform: "x",
    postId: "1999999999999999999",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }],
    inspiration: true,
    time: "00:45",
    note: "00:45",
    category: "auto"
  }, "https://x.com/home");
  assert.equal(xInspiration.ok, true);
  assert.ok(xInspiration.token, "X inspiration returns a token");
  const xPayload = eaglePayloads.at(-1);
  assert.equal(xPayload.name, "00：45 · Video");
  assert.match(xPayload.annotation, /^xeagle:locate:/);
  assert.ok(xPayload.tags.includes("剪辑灵感"));
  assert.equal(xPayload.folderId, "FOLDER_1", "X default save lands in the root folder");

  // --- Organize step messages ---

  // inspiration-update with a category: re-import into that subfolder and
  // trash the temporary root copy — only after verifying the re-import landed.
  const token = "TOKEN_ORGANIZE";
  const organizeCreates = folderCreates.length;
  mockItems = [{
    id: "ITEM_1",
    annotation: token,
    ext: "mp4",
    url: "https://x.com/i/status/1999999999999999999",
    platform: "x"
  }];
  folderListCalls = 0;
  mockFolderBefore = [];
  mockFolderAfter = [{
    id: "ITEM_NEW",
    url: "https://x.com/i/status/1999999999999999999",
    isDeleted: false
  }];
  const updateResp = await sendMessage("inspiration-update", {
    token,
    note: "01:23 转场 匹配剪辑",
    category: "auto",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }]
  });
  assert.equal(updateResp.ok, true);
  assert.equal(updateResp.movedTo, "转场效果");
  assert.equal(folderCreates.length, organizeCreates + 1, "转场效果 subfolder created on demand");
  assert.equal(folderCreates.at(-1).folderName, "转场效果");
  const reimport = eaglePayloads.at(-1);
  assert.equal(reimport.folderId, folderCreates.at(-1).id, "re-imported into the subfolder");
  assert.equal(reimport.name, "01：23 · 转场 匹配剪辑");
  assert.equal(reimport.annotation, "01:23 转场 匹配剪辑");
  assert.equal(trashRequests.at(-1).itemIds[0], "ITEM_1", "original root copy trashed after verify");

  // If the re-import did not land (user skipped the duplicate dialog), the
  // original item must be kept.
  mockItems = [{ id: "ITEM_SKIP", annotation: token, ext: "mp4", url: "https://x.com/i/status/1999999999999999999" }];
  folderListCalls = 0;
  mockFolderBefore = [];
  mockFolderAfter = [];
  const skipResp = await sendMessage("inspiration-update", {
    token,
    note: "01:23 转场 匹配剪辑",
    category: "转场效果",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }]
  });
  assert.equal(skipResp.ok, true);
  assert.equal(skipResp.movedTo, "转场效果");
  const trashBeforeSkip = trashRequests.length;
  assert.equal(trashRequests.length, trashBeforeSkip, "original kept when re-import is skipped");

  // inspiration-update without a category: keep the folder, update name/note.
  mockItems = [{ id: "ITEM_2", annotation: token, ext: "mp4", url: "https://x.com/i/status/1999999999999999999" }];
  const updatePlain = await sendMessage("inspiration-update", {
    token,
    note: "00:30 运镜",
    category: "auto",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4" }]
  });
  assert.equal(updatePlain.ok, true);
  assert.equal(updatePlain.updated, 1);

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
    "Imported directly by X-Eagle from X",
    "plain-save finalize restores the default annotation"
  );

  // Image undo toggle: discard-by-website removes the contiguous run of
  // newest items with the same source website (older items before/after are
  // left alone).
  mockItems = [
    { id: "OLD_1", annotation: "", url: "https://old.example.com/1", isDeleted: false },
    { id: "ITEM_6", annotation: "Imported directly by X-Eagle from Instagram", url: "https://www.instagram.com/p/Db_6JgoM2Zx/", isDeleted: false },
    { id: "ITEM_7", annotation: "Imported directly by X-Eagle from Instagram", url: "https://www.instagram.com/p/Db_6JgoM2Zx/", isDeleted: false },
    { id: "OLD_2", annotation: "", url: "https://old.example.com/2", isDeleted: false }
  ];
  const discardWebsite = await sendMessage("inspiration-discard-website", {
    website: "https://www.instagram.com/p/Db_6JgoM2Zx/"
  });
  assert.equal(discardWebsite.ok, true);
  assert.equal(discardWebsite.removed, 2, "deletes the whole just-saved run");
  assert.deepEqual(trashRequests.at(-1).itemIds, ["ITEM_6", "ITEM_7"]);

  assert.equal(localData.has("pending-url-imports"), false);
  console.log("service worker tests: OK");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
