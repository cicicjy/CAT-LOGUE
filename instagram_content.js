/* global CatlogueInstagram, CatlogueUI */
(() => {
  "use strict";
  const EVENT_NAME = "catlogue:instagram-response";
  const cache = new Map();
  const parsedScripts = new WeakSet();
  let scanTimer = null;

  function remember(records) {
    for (const record of records) {
      const current = cache.get(record.code);
      if (!current || current.media.length < record.media.length) cache.set(record.code, record);
      if (cache.size > 500) cache.delete(cache.keys().next().value);
    }
  }

  function parseBody(body) {
    const parse = () => remember(CatlogueInstagram.parseResponseBody(body));
    if ("requestIdleCallback" in window) requestIdleCallback(parse, { timeout: 1200 });
    else setTimeout(parse, 0);
  }

  document.addEventListener(EVENT_NAME, (event) => {
    try {
      const packet = JSON.parse(String(event.detail || "{}"));
      parseBody(packet.body);
      scheduleScan();
    } catch (_error) {}
  });

  function parseEmbeddedData() {
    for (const script of document.querySelectorAll('script[type="application/json"]')) {
      if (parsedScripts.has(script)) continue;
      parsedScripts.add(script);
      if (/image_versions2|video_versions|carousel_media|display_url/.test(script.textContent || "")) {
        parseBody(script.textContent);
      }
    }
  }

  function postFromArticle(article) {
    for (const anchor of article.querySelectorAll("a[href]")) {
      const post = CatlogueInstagram.postFromUrl(anchor.href || anchor.getAttribute("href"));
      if (post) return post;
    }
    return document.querySelectorAll("article").length === 1
      ? CatlogueInstagram.postFromUrl(location.href)
      : null;
  }

  function largestSrcset(value) {
    const candidates = String(value || "").split(",").map((part) => {
      const match = part.trim().match(/^(\S+)\s+(\d+)(?:w|x)$/);
      return match ? { url: match[1], size: Number(match[2]) } : null;
    }).filter(Boolean).sort((a, b) => b.size - a.size);
    return candidates[0] && candidates[0].url;
  }

  function fallbackMedia(article) {
    const found = new Map();
    for (const video of article.querySelectorAll("video")) {
      const url = CatlogueInstagram.safeUrl(video.currentSrc || video.src);
      if (url) found.set(url, { kind: "video", url, extension: "mp4" });
    }
    for (const image of article.querySelectorAll("img")) {
      const alt = String(image.alt || "").toLowerCase();
      if (/profile picture|头像/.test(alt)) continue;
      if (image.naturalWidth && image.naturalWidth < 240) continue;
      const url = CatlogueInstagram.safeUrl(largestSrcset(image.getAttribute("srcset")) || image.currentSrc || image.src);
      if (!url || !/\.(?:cdninstagram\.com|fbcdn\.net)$/.test(new URL(url).hostname)) continue;
      found.set(url, { kind: "photo", url, extension: "jpg" });
    }
    return Array.from(found.values());
  }

  async function archive(article, post, button, event) {
    const record = cache.get(post.code);
    const media = record && record.media.length ? record.media : fallbackMedia(article);
    if (!media.length) {
      CatlogueUI.toast("Media is not ready. Open the post and try again", false);
      CatlogueUI.setButtonState(button, "error");
      return;
    }
    const payload = {
      platform: "instagram",
      postId: post.code,
      postType: post.type,
      website: post.website,
      media
    };
    CatlogueUI.startInspiration(payload, button, article, event);
  }

  function labelOf(element) {
    return String(element && (element.getAttribute("aria-label") || element.getAttribute("title")) || "").trim();
  }

  function findLabeled(root, pattern) {
    return Array.from(root.querySelectorAll("[aria-label], [title]"))
      .find((element) => pattern.test(labelOf(element))) || null;
  }

  function directChild(container, element) {
    let child = element;
    while (child && child.parentElement !== container) child = child.parentElement;
    return child && child.parentElement === container ? child : null;
  }

  function mirrorNativeAction(button, nativeAction) {
    if (!button || !nativeAction || !nativeAction.getBoundingClientRect) return;
    const slot = nativeAction.getBoundingClientRect();
    const icon = nativeAction.querySelector && nativeAction.querySelector("svg");
    const iconRect = icon && icon.getBoundingClientRect ? icon.getBoundingClientRect() : null;
    if (slot.width >= 28 && slot.width <= 64) button.style.setProperty("--catlogue-native-action-width", Math.round(slot.width) + "px");
    if (slot.height >= 28 && slot.height <= 64) button.style.setProperty("--catlogue-native-action-height", Math.round(slot.height) + "px");
    if (iconRect && iconRect.width >= 18 && iconRect.width <= 36) {
      button.style.setProperty("--catlogue-native-icon-size", Math.round(iconRect.width) + "px");
    }
  }

  function sectionScore(section) {
    const labels = Array.from(section.querySelectorAll("[aria-label], [title]"))
      .map(labelOf).join(" ");
    let score = Math.min(section.querySelectorAll("button, [role='button']").length, 6);
    if (/like|unlike|赞/i.test(labels)) score += 4;
    if (/comment|评论/i.test(labels)) score += 4;
    if (/share|send|分享|发送/i.test(labels)) score += 6;
    if (/save|remove|收藏/i.test(labels)) score += 3;
    return score;
  }

  function findActionArea(article) {
    const share = findLabeled(article, /share|send|分享|发送/i);
    const shareSection = share && share.closest("section");
    const sections = Array.from(article.querySelectorAll("section"));
    const section = shareSection && article.contains(shareSection)
      ? shareSection
      : sections.sort((a, b) => sectionScore(b) - sectionScore(a))[0];
    if (!section || sectionScore(section) < 3) return null;

    const shareMarker = findLabeled(section, /share|send|分享|发送/i);
    const saveMarker = findLabeled(section, /save|remove|收藏/i);
    return {
      container: section,
      after: shareMarker && directChild(section, shareMarker),
      before: saveMarker && directChild(section, saveMarker)
    };
  }

  function insertButton(area, button) {
    if (area.before) {
      let group = Array.from(area.container.children)
        .find((child) => child.classList && child.classList.contains("catlogue-instagram-actions-right"));
      if (!group) {
        group = document.createElement("div");
        group.className = "catlogue-instagram-actions-right";
        area.container.insertBefore(group, area.before);
      }
      const bookmarkMarker = findLabeled(group, /save|remove|收藏/i);
      const groupedBookmark = bookmarkMarker && directChild(group, bookmarkMarker);
      const nativeBookmark = area.before !== group ? area.before : groupedBookmark;
      mirrorNativeAction(button, nativeBookmark);
      // Native bookmark moves one slot left; the cat takes the original
      // rightmost bookmark slot. Do not append nodes that are already in the
      // right place: Instagram's MutationObserver-driven rerenders call this
      // repeatedly, and reparenting the live cat restarts its reveal animation.
      if (area.before !== group && area.before.parentElement === area.container) group.appendChild(area.before);
      const catIsRightmost = button.parentElement === group && button.nextElementSibling === null;
      const bookmarkIsBeforeCat = nativeBookmark && nativeBookmark.parentElement === group &&
        nativeBookmark.nextElementSibling === button;
      if (!catIsRightmost || !bookmarkIsBeforeCat) group.appendChild(button);
    } else if (area.after) {
      const alreadyAfterShare = button.parentElement === area.container &&
        area.after.nextElementSibling === button;
      if (!alreadyAfterShare) area.after.insertAdjacentElement("afterend", button);
    } else {
      const alreadyLast = button.parentElement === area.container && button.nextElementSibling === null;
      if (!alreadyLast) area.container.appendChild(button);
    }
  }

  function scan() {
    parseEmbeddedData();
    for (const article of document.querySelectorAll("article")) {
      const post = postFromArticle(article);
      if (!post) continue;
      const existing = article.querySelector(".catlogue-instagram");
      if (existing && existing.dataset.postCode === post.code) {
        const area = findActionArea(article);
        if (area) insertButton(area, existing);
        continue;
      }
      if (existing) existing.remove();
      const area = findActionArea(article);
      if (!area) continue;
      const button = CatlogueUI.createIconButton((target, event) => archive(article, post, target, event), "catlogue-instagram");
      button.dataset.postCode = post.code;
      insertButton(area, button);
    }
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 160);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scheduleScan();
})();
