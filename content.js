/* global XEagleMedia, XEagleUI */
(() => {
  "use strict";
  const EVENT_NAME = "x-eagle:tweet-response";
  const cache = new Map();
  let scanTimer = null;

  function remember(records) {
    for (const record of records) {
      cache.set(record.tweetId, record);
      if (cache.size > 500) cache.delete(cache.keys().next().value);
    }
  }

  document.addEventListener(EVENT_NAME, (event) => {
    try {
      const packet = JSON.parse(String(event.detail || "{}"));
      const parse = () => {
        remember(XEagleMedia.parseResponseBody(packet.body));
        scheduleScan();
      };
      if ("requestIdleCallback" in window) requestIdleCallback(parse, { timeout: 1200 });
      else setTimeout(parse, 0);
    } catch (_error) {}
  });

  function tweetIdFromArticle(article) {
    const time = article.querySelector("a[href*='/status/'] time");
    const anchor = time ? time.closest("a") : article.querySelector("a[href*='/status/']");
    const match = String(anchor && anchor.getAttribute("href") || "").match(/\/status\/(\d{10,20})/);
    return match ? match[1] : "";
  }

  function fallbackPhotos(article) {
    const found = new Map();
    for (const image of article.querySelectorAll("img[src*='pbs.twimg.com/media/']")) {
      const photo = XEagleMedia.originalPhotoUrl(image.currentSrc || image.src);
      if (photo) found.set(photo.url, { kind: "photo", ...photo });
    }
    return Array.from(found.values());
  }

  async function archive(article, button, event) {
    const tweetId = tweetIdFromArticle(article);
    if (!tweetId) {
      XEagleUI.toast("Could not identify this post", false);
      return;
    }
    const record = cache.get(tweetId);
    const media = record && record.media.length ? record.media : fallbackPhotos(article);
    if (!media.length) {
      XEagleUI.toast("Media is not ready. Open the post and try again", false);
      XEagleUI.setButtonState(button, "error");
      return;
    }
    const payload = {
      platform: "x",
      postId: tweetId,
      website: "https://x.com/i/status/" + tweetId,
      media
    };
    XEagleUI.startInspiration(payload, button, article, event);
  }

  function createButton(article) {
    return XEagleUI.createIconButton((button, event) => archive(article, button, event), "x-eagle-x");
  }

  function scan() {
    for (const article of document.querySelectorAll("article[data-testid='tweet']")) {
      if (article.dataset.xEagleReady === "true") continue;
      const group = Array.from(article.querySelectorAll("[role='group']"))
        .find((candidate) => candidate.querySelector("[data-testid='reply']"));
      const tweetId = tweetIdFromArticle(article);
      const hasVisibleMedia = article.querySelector("img[src*='pbs.twimg.com/media/'], video");
      if (!group || !tweetId || (!cache.has(tweetId) && !hasVisibleMedia)) continue;
      group.classList.add("x-eagle-x-actions");
      group.appendChild(createButton(article));
      article.dataset.xEagleReady = "true";
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 120);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scheduleScan();
})();
