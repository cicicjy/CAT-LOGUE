/* global XEagleInstagram, XEagleUI */
(() => {
  "use strict";
  const EVENT_NAME = "x-eagle:instagram-response";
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
    const parse = () => remember(XEagleInstagram.parseResponseBody(body));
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
      const post = XEagleInstagram.postFromUrl(anchor.href || anchor.getAttribute("href"));
      if (post) return post;
    }
    return document.querySelectorAll("article").length === 1
      ? XEagleInstagram.postFromUrl(location.href)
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
      const url = XEagleInstagram.safeUrl(video.currentSrc || video.src);
      if (url) found.set(url, { kind: "video", url, extension: "mp4" });
    }
    for (const image of article.querySelectorAll("img")) {
      const alt = String(image.alt || "").toLowerCase();
      if (/profile picture|头像/.test(alt)) continue;
      if (image.naturalWidth && image.naturalWidth < 240) continue;
      const url = XEagleInstagram.safeUrl(largestSrcset(image.getAttribute("srcset")) || image.currentSrc || image.src);
      if (!url || !/\.(?:cdninstagram\.com|fbcdn\.net)$/.test(new URL(url).hostname)) continue;
      found.set(url, { kind: "photo", url, extension: "jpg" });
    }
    return Array.from(found.values());
  }

  async function archive(article, post, button) {
    const record = cache.get(post.code);
    const media = record && record.media.length ? record.media : fallbackMedia(article);
    if (!media.length) {
      XEagleUI.toast("Media is not ready. Open the post and try again", false);
      XEagleUI.setButtonState(button, "error");
      return;
    }
    XEagleUI.setButtonState(button, "busy");
    try {
      const result = await chrome.runtime.sendMessage({
        type: "archive-post",
        payload: { platform: "instagram", postId: post.code, postType: post.type, website: post.website, media }
      });
      if (!result || !result.ok) throw new Error(result && result.message || "Could not save this media");
      if (result.queued) {
        XEagleUI.setButtonState(button, "error");
        XEagleUI.toast("Eagle is unavailable. The import has been queued", false);
      } else {
        XEagleUI.setButtonState(button, "done");
        XEagleUI.celebrate();
        XEagleUI.toast("Saved to Eagle" + (result.count > 1 ? " · " + result.count + " items" : ""), true);
      }
    } catch (error) {
      XEagleUI.setButtonState(button, "error");
      XEagleUI.toast(error && error.message ? error.message : "Could not save this media", false);
    }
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
        .find((child) => child.classList && child.classList.contains("x-eagle-instagram-actions-right"));
      if (!group) {
        group = document.createElement("div");
        group.className = "x-eagle-instagram-actions-right";
        area.container.insertBefore(group, area.before);
      }
      group.insertBefore(button, group.firstChild);
      if (area.before !== group && area.before.parentElement === area.container) group.appendChild(area.before);
    } else if (area.after) {
      area.after.insertAdjacentElement("afterend", button);
    } else {
      area.container.appendChild(button);
    }
  }

  function scan() {
    parseEmbeddedData();
    for (const article of document.querySelectorAll("article")) {
      const post = postFromArticle(article);
      if (!post) continue;
      const existing = article.querySelector(".x-eagle-instagram");
      if (existing && existing.dataset.postCode === post.code) continue;
      if (existing) existing.remove();
      const area = findActionArea(article);
      if (!area) continue;
      const button = XEagleUI.createIconButton((target) => archive(article, post, target), "x-eagle-instagram");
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
