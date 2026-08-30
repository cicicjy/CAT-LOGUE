/* global XEagleMedia, XEagleUI */
(() => {
  "use strict";
  const EVENT_NAME = "x-eagle:tweet-response";
  const cache = new Map();
  let scanTimer = null;

  function remember(records) {
    for (const record of records) {
      const previous = cache.get(record.tweetId);
      if (previous) {
        cache.set(record.tweetId, {
          ...previous,
          ...record,
          media: record.media && record.media.length ? record.media : previous.media,
          relatedTweetIds: Array.from(new Set([
            ...(previous.relatedTweetIds || []),
            ...(record.relatedTweetIds || [])
          ]))
        });
      } else {
        cache.set(record.tweetId, record);
      }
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

  function tweetIdsFromArticle(article) {
    const ids = [];
    const seen = new Set();
    for (const anchor of article.querySelectorAll("a[href*='/status/']")) {
      const match = String(anchor.getAttribute("href") || "").match(/\/status\/(\d{10,20})/);
      const id = match && match[1];
      if (!id || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    return ids;
  }

  function recordFromArticle(article, primaryTweetId) {
    return XEagleMedia.preferredTweetRecord(primaryTweetId, tweetIdsFromArticle(article), cache);
  }

  function fallbackPhotos(article) {
    const found = new Map();
    for (const image of article.querySelectorAll("img[src*='pbs.twimg.com/media/']")) {
      const photo = XEagleMedia.originalPhotoUrl(image.currentSrc || image.src);
      if (photo) found.set(photo.url, { kind: "photo", ...photo });
    }
    return Array.from(found.values());
  }

  function fallbackVideos(article) {
    const found = new Map();
    for (const video of article.querySelectorAll("video")) {
      const candidates = [video.currentSrc, video.src];
      for (const source of video.querySelectorAll("source[src]")) candidates.push(source.src);
      for (const candidate of candidates) {
        const url = String(candidate || "");
        if (!/^https?:\/\//.test(url) || !/(?:video\.twimg\.com|\.mp4(?:[?#]|$))/i.test(url)) continue;
        found.set(url, { kind: "video", url, extension: "mp4" });
      }
    }
    return Array.from(found.values());
  }

  function fallbackMedia(article) {
    return [...fallbackPhotos(article), ...fallbackVideos(article)];
  }

  function waitForArticleRecord(article, tweetId, timeout = 1400) {
    return new Promise((resolve) => {
      const startedAt = Date.now();
      const check = () => {
        const record = recordFromArticle(article, tweetId);
        if (record || Date.now() - startedAt >= timeout) {
          resolve(record);
          return;
        }
        setTimeout(check, 70);
      };
      check();
    });
  }

  function sourceIdForFallback(article, primaryTweetId) {
    return tweetIdsFromArticle(article).find((id) => id !== primaryTweetId) || primaryTweetId;
  }

  async function archive(article, button, event) {
    const tweetId = tweetIdFromArticle(article);
    if (!tweetId) {
      XEagleUI.toast("Could not identify this post", false);
      return;
    }
    // A quote/repost often renders before X's media response has been parsed.
    // Give its linked original record a short chance to arrive before falling
    // back to a directly exposed image/video URL from the article.
    let record = recordFromArticle(article, tweetId);
    let media = record && record.media.length ? record.media : fallbackMedia(article);
    if (!media.length && article.querySelector("video")) {
      XEagleUI.setButtonState(button, "busy");
      record = await waitForArticleRecord(article, tweetId);
      media = record && record.media.length ? record.media : fallbackMedia(article);
    }
    const sourceTweetId = record ? record.tweetId : sourceIdForFallback(article, tweetId);
    if (!media.length) {
      XEagleUI.toast("Media is not ready. Open the post and try again", false);
      XEagleUI.setButtonState(button, "error");
      return;
    }
    const payload = {
      platform: "x",
      postId: sourceTweetId,
      website: "https://x.com/i/status/" + sourceTweetId,
      media
    };
    XEagleUI.startInspiration(payload, button, article, event);
  }

  function createButton(article) {
    return XEagleUI.createIconButton((button, event) => archive(article, button, event), "x-eagle-x");
  }

  function directActionSlot(group, testId) {
    const action = group.querySelector("[data-testid='" + testId + "']");
    if (!action) return null;
    let slot = action;
    while (slot.parentElement && slot.parentElement !== group) slot = slot.parentElement;
    return slot.parentElement === group ? slot : null;
  }

  function isPrimaryDetailArticle(tweetId) {
    const match = location.pathname.match(/\/status\/(\d{10,20})/);
    return !!(match && match[1] === tweetId);
  }

  function mirrorXAction(button, nativeAction) {
    if (!nativeAction || !nativeAction.getBoundingClientRect) return;
    const nativeButton = nativeAction.closest("button, [role='button']") || nativeAction;
    const actionRect = nativeButton.getBoundingClientRect();
    const nativeIcon = nativeButton.querySelector("svg");
    const iconRect = nativeIcon && nativeIcon.getBoundingClientRect();
    const actionSize = Math.round(actionRect.height);
    const iconSize = Math.round(iconRect && iconRect.width || 0);
    if (actionSize >= 28 && actionSize <= 44) {
      button.style.setProperty("--x-eagle-x-action-size", actionSize + "px");
    }
    if (iconSize >= 16 && iconSize <= 28) {
      button.style.setProperty("--x-eagle-x-icon-size", iconSize + "px");
    }
  }

  function placeButton(article, group, button, tweetId) {
    const shareSlot = directActionSlot(group, "share");
    const shareAction = group.querySelector("[data-testid='share']");
    mirrorXAction(button, shareAction);
    if (isPrimaryDetailArticle(tweetId) && shareSlot) {
      group.classList.add("x-eagle-x-detail-actions");
      group.insertBefore(button, shareSlot);
      return;
    }
    group.appendChild(button);
  }

  function scan() {
    for (const article of document.querySelectorAll("article[data-testid='tweet']")) {
      if (article.dataset.xEagleReady === "true") continue;
      const group = Array.from(article.querySelectorAll("[role='group']"))
        .find((candidate) => candidate.querySelector("[data-testid='reply']"));
      const tweetId = tweetIdFromArticle(article);
      const hasCachedMedia = !!recordFromArticle(article, tweetId);
      const hasVisibleMedia = article.querySelector("img[src*='pbs.twimg.com/media/'], video");
      if (!group || !tweetId || (!hasCachedMedia && !hasVisibleMedia)) continue;
      group.classList.add("x-eagle-x-actions");
      placeButton(article, group, createButton(article), tweetId);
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
