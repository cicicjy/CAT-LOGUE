/* global XEagleUI, XEagleXhs */
(() => {
  "use strict";
  const EVENT_NAME = "x-eagle:xhs-response";
  const DETAIL_BUTTON_ID = "x-eagle-xhs-detail-button";
  const cache = new Map();
  const parsedScripts = new WeakSet();
  let scanTimer = null;

  function remember(records) {
    for (const record of records) {
      const current = cache.get(record.noteId);
      if (!current || current.media.length < record.media.length) cache.set(record.noteId, record);
      if (cache.size > 500) cache.delete(cache.keys().next().value);
    }
  }

  function parseBody(body) {
    const parse = () => remember(XEagleXhs.parseResponseBody(body));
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
    for (const script of document.querySelectorAll("script")) {
      if (parsedScripts.has(script)) continue;
      parsedScripts.add(script);
      if (/imageList|image_list|masterUrl|noteId|note_id/.test(script.textContent || "")) parseBody(script.textContent);
    }
  }

  function currentPost() {
    return XEagleXhs.noteFromUrl(location.href);
  }

  function postFromElement(element) {
    for (const anchor of element.querySelectorAll("a[href]")) {
      const post = XEagleXhs.noteFromUrl(anchor.href || anchor.getAttribute("href"));
      if (post) return post;
    }
    return null;
  }

  function detailRoot() {
    const selectors = [
      "[class*='note-detail']",
      "[class*='note-container']",
      "[class*='detail-container']",
      "[role='dialog']"
    ];
    const candidates = selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)));
    return candidates.find((element) => element.querySelector("video, [class*='interaction'], [class*='engage']")) || null;
  }

  function mediaContainer(root) {
    return root || detailRoot() || document.querySelector("main") || document;
  }

  function fallbackMedia(root, post) {
    const container = mediaContainer(root);
    const found = new Map();
    for (const video of container.querySelectorAll("video")) {
      const url = XEagleXhs.safeUrl(video.currentSrc || video.src);
      if (url) found.set(url, { kind: "video", url, extension: "mp4" });
    }
    for (const image of container.querySelectorAll("img")) {
      const url = XEagleXhs.safeUrl(image.currentSrc || image.src);
      if (!url || !/\.(?:xhscdn\.(?:com|net)|xhsimg\.com|rednotecdn\.com)$/i.test(new URL(url).hostname)) continue;
      if (/avatar/i.test(url) || image.naturalWidth && image.naturalWidth < 240) continue;
      found.set(url, { kind: "photo", url, extension: "jpg" });
    }

    const routePost = currentPost();
    if (post && routePost && routePost.noteId === post.noteId) {
      for (const meta of document.querySelectorAll(
        'meta[property="og:video"], meta[property="og:video:url"], meta[name="twitter:player:stream"]'
      )) {
        const url = XEagleXhs.safeUrl(meta.getAttribute("content"));
        if (url) found.set(url, { kind: "video", url, extension: "mp4" });
      }
    }
    return Array.from(found.values());
  }

  async function archive(post, button, root, event) {
    const record = cache.get(post.noteId);
    const media = record && record.media.length ? record.media : fallbackMedia(root, post);
    if (!media.length) {
      XEagleUI.toast("Media is not ready. Open the note and try again", false);
      XEagleUI.setButtonState(button, "error");
      return;
    }
    const payload = { platform: "xiaohongshu", postId: post.noteId, website: post.website, media };
    XEagleUI.startInspiration(payload, button, mediaContainer(root), event);
  }

  function cardForAnchor(anchor) {
    const card = anchor.closest("[class*='note-item'], [class*='feed-item'], article, section");
    if (!card) return null;
    const ids = new Set(Array.from(card.querySelectorAll("a[href]"))
      .map((item) => XEagleXhs.noteFromUrl(item.href || item.getAttribute("href")))
      .filter(Boolean).map((post) => post.noteId));
    return ids.size <= 1 ? card : null;
  }

  function classText(element) {
    return String(element && element.className && typeof element.className === "string" ? element.className : "").toLowerCase();
  }

  function labelText(element) {
    return String(element && (element.getAttribute("aria-label") || element.getAttribute("title")) || "").toLowerCase();
  }

  function cardLikeControl(card) {
    const candidates = Array.from(card.querySelectorAll(
      "[class*='like-wrapper'], [class*='like-container'], [class~='like'], [aria-label*='赞'], [title*='赞'], [aria-label*='like' i], [title*='like' i]"
    ));
    return candidates.sort((a, b) => {
      const score = (element) => {
        let value = /like/.test(classText(element)) ? 6 : 0;
        if (/赞|like/.test(labelText(element))) value += 7;
        if (/\d/.test(element.textContent || "")) value += 2;
        if (element.children.length <= 3) value += 1;
        return value;
      };
      return score(b) - score(a);
    })[0] || null;
  }

  function cardFooter(card) {
    const named = Array.from(card.querySelectorAll(
      "[class*='author-wrapper'], [class*='card-bottom'], [class*='footer'], [class*='interaction']"
    )).filter((element) => element.children.length >= 2 && element.children.length <= 8);
    if (named.length) return named[named.length - 1];

    const cardRect = card.getBoundingClientRect();
    return Array.from(card.querySelectorAll("div")).filter((element) => {
      const rect = element.getBoundingClientRect();
      return element.children.length >= 2 && element.children.length <= 6 &&
        rect.height >= 20 && rect.height <= 48 && rect.width > 80 &&
        rect.top > cardRect.top + cardRect.height * .58 &&
        element.querySelector("img, a[href]") && /\d/.test(element.textContent || "");
    }).pop() || null;
  }

  function cardActionArea(card) {
    const like = cardLikeControl(card);
    if (like && like.parentElement && !like.parentElement.closest("a[href]")) {
      return { container: like.parentElement, before: like };
    }
    const footer = cardFooter(card);
    return footer ? { container: footer, before: null } : null;
  }

  function actionMarker(root, pattern) {
    const candidates = Array.from(root.querySelectorAll(
      "[class*='like'], [class*='collect'], [class*='favorite'], [class*='star'], [class*='save'], [class*='comment'], [class*='share'], [aria-label], [title]"
    ));
    return candidates.find((element) => pattern.test(classText(element) + " " + labelText(element))) || null;
  }

  function directActionChild(container, element) {
    let child = element;
    while (child && child.parentElement !== container) child = child.parentElement;
    return child && child.parentElement === container ? child : null;
  }

  function nativeActionCluster(root) {
    if (!root) return null;
    const share = actionMarker(root, /share|分享/);
    let node = share;
    while (node && node !== root) {
      const parent = node.parentElement;
      if (!parent) break;
      const icons = parent.querySelectorAll("svg").length;
      const kinds = [
        /like|赞/,
        /collect|favorite|star|收藏/,
        /comment|评论/,
        /share|分享/
      ].filter((pattern) => actionMarker(parent, pattern)).length;
      if (kinds >= 3 && icons >= 3 && icons <= 8 && parent.children.length >= 3 && parent.children.length <= 10) {
        return parent;
      }
      node = parent;
    }
    return null;
  }

  function mirrorNativeAction(button, nativeAction) {
    if (!button || !nativeAction || !nativeAction.getBoundingClientRect) return;
    const slot = nativeAction.getBoundingClientRect();
    const icon = nativeAction.querySelector && nativeAction.querySelector("svg");
    const iconRect = icon && icon.getBoundingClientRect ? icon.getBoundingClientRect() : null;
    if (button.classList.contains("x-eagle-xhs-detail")) {
      if (slot.width >= 30 && slot.width <= 64) button.style.setProperty("--x-eagle-native-action-width", Math.round(slot.width) + "px");
      if (slot.height >= 30 && slot.height <= 64) button.style.setProperty("--x-eagle-native-action-height", Math.round(slot.height) + "px");
    }
    if (iconRect && iconRect.width >= 16 && iconRect.width <= 36) {
      button.style.setProperty("--x-eagle-native-icon-size", Math.round(iconRect.width) + "px");
    }
  }

  function detailBottomRow(root) {
    const rootRect = root.getBoundingClientRect();
    const candidates = new Set();
    const addAncestors = (element) => {
      let node = element;
      for (let depth = 0; node && node !== root && depth < 5; depth += 1) {
        candidates.add(node);
        node = node.parentElement;
      }
    };

    for (const element of root.querySelectorAll(
      "input, textarea, [contenteditable='true'], [class*='input-box'], [class*='engage-bar'], [class*='bottom-bar'], [class*='interactions']"
    )) addAncestors(element);

    for (const element of root.querySelectorAll("div, span")) {
      const text = String(element.textContent || "").trim();
      if (text.length <= 32 && /说点什么|say something/i.test(text)) addAncestors(element);
    }

    for (const icon of root.querySelectorAll("svg")) {
      const rect = icon.getBoundingClientRect();
      if (rect.bottom >= rootRect.bottom - 150) addAncestors(icon);
    }

    const score = (element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width < 220 || rect.height < 34 || rect.height > 96) return -Infinity;
      const bottomGap = Math.abs(rootRect.bottom - rect.bottom);
      if (bottomGap > 150) return -Infinity;
      const style = getComputedStyle(element);
      const iconCount = element.querySelectorAll("svg").length;
      const text = String(element.textContent || "").trim();
      let value = Math.max(0, 26 - bottomGap / 6);
      if (style.display === "flex" || style.display === "inline-flex") value += 18;
      if (iconCount >= 3 && iconCount <= 8) value += 28;
      else value += Math.min(iconCount, 3) * 3;
      if (/说点什么|say something/i.test(text)) value += 12;
      if (element.children.length >= 3 && element.children.length <= 10) value += 8;
      value -= Math.abs(rect.height - 56) / 8;
      return value;
    };

    const ranked = Array.from(candidates)
      .map((element) => ({ element, value: score(element) }))
      .filter((item) => Number.isFinite(item.value))
      .sort((a, b) => b.value - a.value);
    return ranked[0] && ranked[0].element || null;
  }

  function detailActionArea(root) {
    const bottomRow = detailBottomRow(root);
    if (bottomRow) {
      const cluster = nativeActionCluster(bottomRow);
      if (cluster) {
        cluster.classList.add("x-eagle-xhs-action-cluster");
        const share = actionMarker(cluster, /share|分享/);
        return { container: cluster, after: directActionChild(cluster, share) };
      }
      bottomRow.classList.add("x-eagle-xhs-inline-row");
      const share = actionMarker(bottomRow, /share|分享/);
      let after = share;
      while (after && after.parentElement !== bottomRow) after = after.parentElement;
      return { container: bottomRow, after };
    }

    const share = actionMarker(root, /share|分享/);
    let node = share;
    while (node && node !== root) {
      const parent = node.parentElement;
      if (!parent) break;
      const signature = Array.from(parent.querySelectorAll(
        ":scope > [class*='like'], :scope > [class*='collect'], :scope > [class*='comment'], :scope > [class*='share'], :scope > button, :scope > [role='button']"
      )).length;
      if (signature >= 2 && parent.children.length <= 10) {
        parent.classList.add("x-eagle-xhs-inline-row");
        let after = node;
        while (after && after.parentElement !== parent) after = after.parentElement;
        return { container: parent, after };
      }
      node = parent;
    }

    const candidates = Array.from(root.querySelectorAll(
      "[class*='interactions'], [class*='engage-bar'], [class*='interaction-container'], [class*='bottom-bar']"
    ));
    const container = candidates.sort((a, b) => {
      const score = (element) => {
        const text = classText(element) + " " + Array.from(element.querySelectorAll("[class], [aria-label], [title]"))
          .slice(0, 80).map((child) => classText(child) + " " + labelText(child)).join(" ");
        return ["like", "collect", "comment", "share", "赞", "收藏", "评论", "分享"]
          .reduce((total, word) => total + (text.includes(word) ? 2 : 0), 0);
      };
      return score(b) - score(a);
    })[0];
    if (container) container.classList.add("x-eagle-xhs-inline-row");
    return container ? { container, after: null } : null;
  }

  function insert(area, button) {
    mirrorNativeAction(button, area.after || area.before);
    if (area.before) area.container.insertBefore(button, area.before);
    else if (area.after) area.after.insertAdjacentElement("afterend", button);
    else area.container.appendChild(button);
  }

  function scanCards(detail) {
    const seen = new Set();
    for (const anchor of document.querySelectorAll("a[href*='/explore/'], a[href*='/discovery/item/']")) {
      if (detail && detail.contains(anchor)) continue;
      const post = XEagleXhs.noteFromUrl(anchor.href || anchor.getAttribute("href"));
      if (!post) continue;
      const card = cardForAnchor(anchor);
      if (!card || seen.has(card)) continue;
      seen.add(card);
      const existing = card.querySelector(".x-eagle-xhs-card");
      if (existing && existing.dataset.noteId === post.noteId) continue;
      if (existing) existing.remove();
      const area = cardActionArea(card);
      if (!area) continue;
      const button = XEagleUI.createIconButton((target, event) => archive(post, target, card, event), "x-eagle-xhs-card");
      button.dataset.noteId = post.noteId;
      insert(area, button);
    }
  }

  function scanDetail(detail) {
    const existing = document.getElementById(DETAIL_BUTTON_ID);
    const post = currentPost() || (detail && postFromElement(detail));
    if (!detail || !post) {
      if (existing) existing.remove();
      return;
    }
    if (existing && existing.dataset.noteId === post.noteId && detail.contains(existing)) return;
    if (existing) existing.remove();
    const area = detailActionArea(detail);
    if (!area) return;
    const button = XEagleUI.createIconButton((target, event) => archive(post, target, detail, event), "x-eagle-xhs-detail");
    button.id = DETAIL_BUTTON_ID;
    button.dataset.noteId = post.noteId;
    insert(area, button);
  }

  function scan() {
    parseEmbeddedData();
    const detail = detailRoot();
    scanCards(detail);
    scanDetail(detail);
  }

  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scan, 160);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scheduleScan();
})();
