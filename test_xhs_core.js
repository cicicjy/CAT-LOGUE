const assert = require("assert");
const core = require("./xhs_core.js");

const imageNote = {
  noteCard: {
    noteId: "69669b5c000000001a0330c7",
    imageList: [
      { urlDefault: "http://sns-webpic-qc.xhscdn.com/first.jpg" },
      { infoList: [{ imageScene: "WB_DFT", url: "https://sns-webpic-qc.xhscdn.com/second.jpg" }] }
    ]
  }
};

const videoNote = {
  noteCard: {
    noteId: "6a7d592c000000003301107b",
    imageList: [{ urlDefault: "https://sns-webpic-qc.xhscdn.com/cover.jpg" }],
    video: {
      media: {
        stream: {
          h264: [
            { width: 480, height: 854, bitrate: 300000, masterUrl: "http://sns-video-qc.xhscdn.com/low.mp4" },
            { width: 1080, height: 1920, bitrate: 2000000, masterUrl: "https://sns-video-qc.xhscdn.com/high.mp4" }
          ]
        }
      }
    }
  }
};

const records = core.collectRecords({ items: [imageNote, videoNote] });
assert.equal(records.length, 2);
const images = records.find((record) => record.noteId === "69669b5c000000001a0330c7");
const video = records.find((record) => record.noteId === "6a7d592c000000003301107b");
assert.equal(images.media.length, 2);
assert.equal(images.media[0].url.startsWith("https://"), true);
assert.deepEqual(video.media, [{ kind: "video", url: "https://sns-video-qc.xhscdn.com/high.mp4", extension: "mp4" }]);
assert.deepEqual(core.parseResponseBody("not json"), []);

const embeddedState = "<html><body><script>window.__INITIAL_STATE__=" + JSON.stringify({
  note: {
    noteDetailMap: {
      "6a7d592c000000003301107b": { note: videoNote.noteCard }
    }
  }
}) + ";</script></body></html>";
const embeddedRecords = core.parseResponseBody(embeddedState);
assert.equal(embeddedRecords.length, 1);
assert.equal(embeddedRecords[0].noteId, "6a7d592c000000003301107b");
assert.equal(embeddedRecords[0].media[0].url, "https://sns-video-qc.xhscdn.com/high.mp4");

const mediaV2Only = {
  noteId: "69669b5c000000001a0330c7",
  video: {
    mediaV2: JSON.stringify({
      video: {
        stream: {
          h264: [{ width: 1080, height: 1920, master_url: "http://sns-video-qc.xhscdn.com/media-v2.mp4" }]
        }
      }
    })
  }
};
assert.deepEqual(core.mediaItems(mediaV2Only), [
  { kind: "video", url: "https://sns-video-qc.xhscdn.com/media-v2.mp4", extension: "mp4" }
]);
assert.deepEqual(core.mediaItems({
  video: { stream: { h264: [{ width: 720, height: 1280, masterUrl: "https://sns-video-qc.rednotecdn.com/rednote.mp4" }] } }
}), [
  { kind: "video", url: "https://sns-video-qc.rednotecdn.com/rednote.mp4", extension: "mp4" }
]);
assert.deepEqual(core.noteFromUrl("/explore/69669b5c000000001a0330c7?xsec_token=abc"), {
  noteId: "69669b5c000000001a0330c7",
  website: "https://www.xiaohongshu.com/explore/69669b5c000000001a0330c7"
});
assert.deepEqual(core.noteFromUrl("https://www.xiaohongshu.com/discovery/item/6a7d592c000000003301107b"), {
  noteId: "6a7d592c000000003301107b",
  website: "https://www.xiaohongshu.com/explore/6a7d592c000000003301107b"
});
assert.deepEqual(core.noteFromUrl("https://www.rednote.com/explore/6a7d592c000000003301107b"), {
  noteId: "6a7d592c000000003301107b",
  website: "https://www.rednote.com/explore/6a7d592c000000003301107b"
});
assert.equal(core.noteFromUrl("https://example.com/explore/69669b5c000000001a0330c7"), null);

console.log("xhs core tests: OK");
