(function (root, factory) {
  const api = factory();
  root.XEagleMedia = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function originalPhotoUrl(value) {
    try {
      const url = new URL(String(value || ""));
      const extensionMatch = url.pathname.match(/\.(jpe?g|png|webp)$/i);
      let extension = extensionMatch ? extensionMatch[1].toLowerCase() : "jpg";
      if (extension === "jpeg") extension = "jpg";
      if (extensionMatch) url.pathname = url.pathname.slice(0, -extensionMatch[0].length);
      url.search = "";
      url.searchParams.set("format", extension);
      url.searchParams.set("name", "orig");
      return { url: url.href, extension };
    } catch (_error) {
      return null;
    }
  }

  function bestVideoVariant(media) {
    const variants = media && media.video_info && Array.isArray(media.video_info.variants)
      ? media.video_info.variants
      : [];
    return variants
      .filter((variant) => variant && variant.content_type === "video/mp4" && variant.url)
      .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0))[0] || null;
  }

  function mediaItems(mediaList) {
    const result = [];
    for (const media of Array.isArray(mediaList) ? mediaList : []) {
      if (!media) continue;
      if (media.type === "photo") {
        const photo = originalPhotoUrl(media.media_url_https || media.media_url);
        if (photo) result.push({ kind: "photo", ...photo });
        continue;
      }
      if (media.type === "video" || media.type === "animated_gif") {
        const variant = bestVideoVariant(media);
        if (variant) {
          result.push({
            kind: media.type === "animated_gif" ? "gif" : "video",
            url: variant.url,
            extension: "mp4"
          });
        }
      }
    }
    return result;
  }

  function tweetRecord(value) {
    if (!value || typeof value !== "object") return null;
    const id = String(value.rest_id || value.id_str || "");
    const legacy = value.legacy;
    if (!/^\d{10,20}$/.test(id) || !legacy || typeof legacy !== "object") return null;
    const entities = legacy.extended_entities || legacy.entities;
    const media = mediaItems(entities && entities.media);
    if (!media.length) return null;
    const user = value.core && value.core.user_results && value.core.user_results.result;
    return {
      tweetId: id,
      media,
      text: String(legacy.full_text || ""),
      account: String(user && user.legacy && user.legacy.screen_name || "")
    };
  }

  function collectTweetRecords(root) {
    const records = [];
    const stack = [root];
    const seen = new WeakSet();
    while (stack.length) {
      const value = stack.pop();
      if (!value || typeof value !== "object" || seen.has(value)) continue;
      seen.add(value);
      const record = tweetRecord(value);
      if (record) records.push(record);
      if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1) stack.push(value[index]);
      } else {
        for (const child of Object.values(value)) stack.push(child);
      }
    }
    return records;
  }

  function parseResponseBody(body) {
    try {
      return collectTweetRecords(JSON.parse(String(body || "")));
    } catch (_error) {
      return [];
    }
  }

  return {
    bestVideoVariant,
    collectTweetRecords,
    mediaItems,
    originalPhotoUrl,
    parseResponseBody,
    tweetRecord
  };
});
