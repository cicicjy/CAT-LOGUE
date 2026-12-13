/* global CatlogueMedia, CatlogueUI */
(() => {
  "use strict";
  const EVENT_NAME = "catlogue:tweet-response";
  const STATUS_PATH = /\/status\/(\d{10,20})(?=\/|[?#]|$)/;
  const STATUS_LINK = "a[href*='/status/']";
  const SHARE_ACTION = "[data-testid='share'], button[aria-label='Share' i], button[aria-label='分享']";
  const ACTION_GROUP_MARKER = "[data-testid='reply'], a[href*='/status/'][href$='/analytics'], " + SHARE_ACTION;
  const cache = new Map();
  let scanTimer = null;

  function remember(records) {
    for (const record of records) {
      const previous = cache.get(record.tweetId);
      if (previous) {
        cache.set(record.tweetId, {
          ...previous,
          ...record,
          media: record.media.length >= previous.media.length ? record.media : previous.media,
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
        remember(CatlogueMedia.parseResponseBody(packet.body));
        scheduleScan();
      };
      if ("requestIdleCallback" in window) requestIdleCallback(parse, { timeout: 1200 });
      else setTimeout(parse, 0);
    } catch (_error) {}
  });

  function tweetIdFromArticle(article) {
    const links = Array.from(article.querySelectorAll(STATUS_LINK))
      .filter((link) => link.closest("article") === article && !link.querySelector("article"));
    const anchor = links.find((link) => link.querySelector("time")) ||
      links.find((link) => /\/analytics(?:[?#]|$)/.test(link.getAttribute("href"))) ||
      links.find((link) => /\/status\/\d{10,20}(?:[?#]|$)/.test(link.getAttribute("href"))) ||
      links[0];
    const match = anchor && anchor.getAttribute("href").match(STATUS_PATH);
    return match ? match[1] : "";
  }

  function tweetIdsFromArticle(article) {
    const ids = [];
    const seen = new Set();
    for (const anchor of article.querySelectorAll(STATUS_LINK)) {
      const match = anchor.getAttribute("href").match(STATUS_PATH);
      const id = match && match[1];
      if (!id || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    return ids;
  }

  function recordFromArticle(article, primaryTweetId) {
    return CatlogueMedia.preferredTweetRecord(primaryTweetId, tweetIdsFromArticle(article), cache);
  }

  function fallbackPhotos(article) {
    const found = new Map();
    for (const image of article.querySelectorAll("img[src*='pbs.twimg.com/media/']")) {
      const photo = CatlogueMedia.originalPhotoUrl(image.currentSrc || image.src);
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
      CatlogueUI.toast("Could not identify this post", false);
      return;
    }
    // A quote/repost often renders before X's media response has been parsed.
    // Give its linked original record a short chance to arrive before falling
    // back to a directly exposed image/video URL from the article.
    let record = recordFromArticle(article, tweetId);
    let media = record && record.media.length ? record.media : fallbackMedia(article);
    if (!record && article.querySelector("video")) {
      CatlogueUI.setButtonState(button, "busy");
      record = await waitForArticleRecord(article, tweetId);
      media = record && record.media.length ? record.media : fallbackMedia(article);
    }
    const sourceTweetId = record ? record.tweetId : sourceIdForFallback(article, tweetId);
    if (!media.length) {
      CatlogueUI.toast("Media is not ready. Open the post and try again", false);
      CatlogueUI.setButtonState(button, "error");
      return;
    }
    const payload = {
      platform: "x",
      postId: sourceTweetId,
      website: "https://x.com/i/status/" + sourceTweetId,
      media
    };
    CatlogueUI.startInspiration(payload, button, article, event);
  }

  function createButton(article) {
    return CatlogueUI.createIconButton((button, event) => archive(article, button, event), "catlogue-x");
  }

  function directActionSlot(group, action) {
    if (!action) return null;
    let slot = action;
    while (slot.parentElement && slot.parentElement !== group) slot = slot.parentElement;
    return slot.parentElement === group ? slot : null;
  }

  function isPrimaryDetailArticle(tweetId) {
    const match = location.pathname.match(STATUS_PATH);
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
      button.style.setProperty("--catlogue-x-action-size", actionSize + "px");
    }
    if (iconSize >= 16 && iconSize <= 28) {
      button.style.setProperty("--catlogue-x-icon-size", iconSize + "px");
    }
  }

  function placeButton(group, button, tweetId) {
    const shareAction = group.querySelector(SHARE_ACTION) ||
      group.querySelector("button[aria-haspopup='menu']");
    const shareSlot = directActionSlot(group, shareAction);
    mirrorXAction(button, shareAction);
    if (isPrimaryDetailArticle(tweetId) && shareSlot) {
      group.classList.add("catlogue-x-detail-actions");
      if (shareAction.parentElement === shareSlot && shareSlot.firstElementChild !== shareAction) {
        shareSlot.insertBefore(button, shareAction);
      } else {
        group.insertBefore(button, shareSlot);
      }
      return;
    }
    group.appendChild(button);
  }

  function scan() {
    scanTimer = null;
    for (const article of document.querySelectorAll("article")) {
      if (article.parentElement?.closest("article")) continue;
      const groups = Array.from(article.querySelectorAll("[role='group']"))
        .filter((candidate) => candidate.closest("article") === article);
      const group = groups.find((candidate) => candidate.querySelector(ACTION_GROUP_MARKER)) ||
        groups.find((candidate) => candidate.children.length >= 3 &&
          candidate.querySelector("button[aria-pressed]") &&
          candidate.querySelector("button[aria-haspopup='menu']"));
      if (!group || group.querySelector(".catlogue-x")) continue;
      const tweetId = tweetIdFromArticle(article);
      const hasCachedMedia = !!recordFromArticle(article, tweetId);
      const hasVisibleMedia = article.querySelector("img[src*='pbs.twimg.com/media/'], video");
      if (!tweetId || (!hasCachedMedia && !hasVisibleMedia)) continue;
      group.classList.add("catlogue-x-actions");
      placeButton(group, createButton(article), tweetId);
    }
  }

  function scheduleScan() {
    if (scanTimer === null) scanTimer = setTimeout(scan, 120);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scheduleScan();
})();
