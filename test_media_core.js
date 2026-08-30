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

const outerId = "1888888888888888888";
const quotedId = "1777777777777777777";
const quotedRecord = {
  tweetId: quotedId,
  media: [{ kind: "video", url: "https://video.twimg.com/quoted.mp4", extension: "mp4" }]
};
const directRecord = {
  tweetId: outerId,
  media: [{ kind: "photo", url: "https://pbs.twimg.com/media/direct.jpg", extension: "jpg" }]
};
const recordCache = new Map([[quotedId, quotedRecord]]);
assert.equal(
  mediaCore.preferredTweetRecord(outerId, [outerId, quotedId], recordCache),
  quotedRecord,
  "a quote post falls through from the media-less outer tweet to the linked original tweet"
);
recordCache.set(outerId, directRecord);
assert.equal(
  mediaCore.preferredTweetRecord(outerId, [quotedId], recordCache),
  directRecord,
  "an outer tweet with its own media remains the first choice"
);
assert.equal(mediaCore.preferredTweetRecord(outerId, ["invalid"], new Map()), null);

const relationshipRecord = mediaCore.tweetRecord({
  rest_id: outerId,
  legacy: {
    full_text: "outer quote without its own media",
    quoted_status_id_str: quotedId
  }
});
assert.deepEqual(relationshipRecord.media, []);
assert.deepEqual(relationshipRecord.relatedTweetIds, [quotedId]);
const relationshipCache = new Map([
  [outerId, relationshipRecord],
  [quotedId, quotedRecord]
]);
assert.equal(
  mediaCore.preferredTweetRecord(outerId, [outerId], relationshipCache),
  quotedRecord,
  "a media-less quote record follows its API relationship to the original media record"
);

const modernRecord = mediaCore.tweetRecord({
  rest_id: "1666666666666666666",
  legacy: { full_text: "new media shape" },
  mediaDetails: [{
    media_type: "video",
    videoInfo: {
      variants: [
        { contentType: "video/mp4", bitrate: 832000, url: "https://video.twimg.com/modern.mp4" }
      ]
    }
  }]
});
assert.equal(modernRecord.media[0].url, "https://video.twimg.com/modern.mp4");

console.log("media core tests: OK");
