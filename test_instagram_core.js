const assert = require("assert");
const core = require("./instagram_core.js");

const fixture = {
  data: {
    media: {
      code: "DExample_12",
      carousel_media: [
        {
          image_versions2: {
            candidates: [
              { width: 320, height: 320, url: "https://scontent.cdninstagram.com/small.jpg" },
              { width: 1440, height: 1440, url: "https://scontent.cdninstagram.com/original.jpg" }
            ]
          }
        },
        {
          image_versions2: { candidates: [{ width: 640, height: 640, url: "https://scontent.cdninstagram.com/cover.jpg" }] },
          video_versions: [
            { width: 480, height: 854, url: "https://scontent.cdninstagram.com/low.mp4" },
            { width: 1080, height: 1920, url: "https://scontent.cdninstagram.com/high.mp4" }
          ]
        }
      ]
    }
  }
};

const records = core.collectRecords(fixture);
assert.equal(records.length, 1);
assert.equal(records[0].code, "DExample_12");
assert.deepEqual(records[0].media.map((item) => item.url), [
  "https://scontent.cdninstagram.com/original.jpg",
  "https://scontent.cdninstagram.com/high.mp4"
]);
assert.deepEqual(core.parseResponseBody("not json"), []);
assert.deepEqual(core.postFromUrl("/p/DExample_12/?img_index=2"), {
  code: "DExample_12",
  type: "p",
  website: "https://www.instagram.com/p/DExample_12/"
});
assert.deepEqual(core.postFromUrl("https://www.instagram.com/reels/CatVideo_9/"), {
  code: "CatVideo_9",
  type: "reel",
  website: "https://www.instagram.com/reel/CatVideo_9/"
});
assert.equal(core.postFromUrl("https://example.com/p/DExample_12/"), null);

console.log("instagram core tests: OK");
