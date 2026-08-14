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
  if (options && options.body) {
    eaglePayload = JSON.parse(options.body);
    eaglePayloads.push(eaglePayload);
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

(async () => {
  const response = await archive({
    platform: "x",
    postId: "1999999999999999999",
    media: [{ kind: "video", url: "https://video.twimg.com/high.mp4", extension: "mp4" }]
  }, "https://x.com/home");

  assert.equal(response.ok, true);
  assert.equal(response.count, 1);
  assert.equal(response.queued, 0);
  assert.equal(eagleEndpoint, "http://localhost:41595/api/item/addFromURL");
  assert.equal(eaglePayload.url, "https://video.twimg.com/high.mp4");
  assert.equal(eaglePayload.website, "https://x.com/i/status/1999999999999999999");
  assert.deepEqual(eaglePayload.tags, ["X", "Unsorted"]);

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

  assert.equal(localData.has("pending-url-imports"), false);
  console.log("service worker tests: OK");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
