const assert = require("assert");
const mediaCore = require("./media_core.js");

const fixture = {
  data: {
    tweetResult: {
      result: {
        __typename: "Tweet",
        rest_id: "1999999999999999999",
        core: {
          user_results: { result: { legacy: { screen_name: "creator" } } }
        },
        legacy: {
          full_text: "fixture tweet",
          extended_entities: {
            media: [
              {
                type: "photo",
                media_url_https: "https://pbs.twimg.com/media/ABC123.jpg"
              },
              {
                type: "video",
                video_info: {
                  variants: [
                    { content_type: "application/x-mpegURL", url: "https://video.twimg.com/a.m3u8" },
                    { content_type: "video/mp4", bitrate: 256000, url: "https://video.twimg.com/low.mp4" },
                    { content_type: "video/mp4", bitrate: 2176000, url: "https://video.twimg.com/high.mp4" }
                  ]
                }
              }
            ]
          }
        }
      }
    }
  }
};

const records = mediaCore.collectTweetRecords(fixture);
assert.equal(records.length, 1);
assert.equal(records[0].tweetId, "1999999999999999999");
assert.equal(records[0].account, "creator");
assert.equal(records[0].media.length, 2);
assert.equal(records[0].media[0].url, "https://pbs.twimg.com/media/ABC123?format=jpg&name=orig");
assert.equal(records[0].media[1].url, "https://video.twimg.com/high.mp4");
assert.equal(mediaCore.parseResponseBody(JSON.stringify(fixture)).length, 1);
assert.deepEqual(mediaCore.parseResponseBody("not json"), []);

console.log("media core tests: OK");
