(function (root, factory) {
  const api = factory();
  root.TwitterEagleCore = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SUPPORTED_EXTENSIONS = new Set([
    "avif",
    "gif",
    "heic",
    "jpeg",
    "jpg",
    "m4v",
    "mov",
    "mp4",
    "png",
    "webm",
    "webp"
  ]);

  const VIDEO_EXTENSIONS = new Set(["m4v", "mov", "mp4", "webm"]);

  function basename(path) {
    return String(path || "").split(/[\\/]/).pop() || "";
  }

  function extension(path) {
    const name = basename(path);
    const index = name.lastIndexOf(".");
    return index >= 0 ? name.slice(index + 1).toLowerCase() : "";
  }

  function isSupported(path) {
    return SUPPORTED_EXTENSIONS.has(extension(path));
  }

  function extractTweetId(value) {
    const matches = String(value || "").match(/(^|\D)(\d{15,20})(?!\d)/g) || [];
    if (!matches.length) return "";
    const last = matches[matches.length - 1].match(/\d{15,20}/);
    return last ? last[0] : "";
  }

  function mediaLabel(path) {
    const ext = extension(path);
    if (ext === "gif") return "GIF";
    if (VIDEO_EXTENSIONS.has(ext)) return "Video";
    return "Image";
  }

  function formatDate(dateLike) {
    const date = new Date(dateLike || Date.now());
    const pad = (number) => String(number).padStart(2, "0");
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-") +
      " " + [pad(date.getHours()), pad(date.getMinutes()), pad(date.getSeconds())].join(".");
  }

  function sanitizeName(value) {
    return String(value || "")
      .replace(/[\u0000-\u001f/:]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180);
  }

  function buildName(path, prefix, dateLike) {
    return sanitizeName([prefix || "Untitled", mediaLabel(path), formatDate(dateLike)].join(" · "));
  }

  function statusUrl(value) {
    const match = String(value || "").match(
      /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[^?#]*\/status\/(\d{10,20})(?:[/?#]|$)/i
    );
    return match ? "https://x.com/i/status/" + match[1] : "";
  }

  function sourceUrl(download) {
    const referrerUrl = statusUrl(download && download.referrer);
    if (referrerUrl) return referrerUrl;
    const tweetId = extractTweetId(download && download.filename);
    return tweetId ? "https://x.com/i/status/" + tweetId : "";
  }

  return {
    basename,
    buildName,
    extension,
    extractTweetId,
    formatDate,
    isSupported,
    mediaLabel,
    sanitizeName,
    sourceUrl,
    statusUrl
  };
});
