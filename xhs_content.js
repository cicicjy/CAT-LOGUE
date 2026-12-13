/* global CatlogueUI, CatlogueXhs */
(() => {
  "use strict";
  const EVENT_NAME = "catlogue:xhs-response";
  const DETAIL_BUTTON_ID = "catlogue-xhs-detail-button";
  const cache = new Map();
  const parsedScripts = new WeakSet();
  let scanTimer = null;

  function remember(records) {
    for (const record of records) {
      const current = cache.get(record.noteId);
      cache.set(record.noteId, CatlogueXhs.preferRecord(current, record));
      if (cache.size > 500) cache.delete(cache.keys().next().value);
    }
  }

  function parseBody(body) {
    const parse = () => remember(CatlogueXhs.parseResponseBody(body));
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

  function parseEmbeddedData(immediate = false) {
    for (const script of document.querySelectorAll("script")) {
      if (!immediate && parsedScripts.has(script)) continue;
      parsedScripts.add(script);
      if (/imageList|image_list|masterUrl|noteId|note_id/.test(script.textContent || "")) {
        if (immediate) remember(CatlogueXhs.parseResponseBody(script.textContent));
        else parseBody(script.textContent);
      }
    }
  }

  function currentPost() {
    return CatlogueXhs.noteFromUrl(location.href);
  }

  function postFromElement(element) {
    for (const anchor of element.querySelectorAll("a[href]")) {
      const post = CatlogueXhs.noteFromUrl(anchor.href || anchor.getAttribute("href"));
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
    const candidates = Array.from(new Set(
      selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)))
    )).filter((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width >= 260 && rect.height >= 280 &&
        style.display !== "none" && style.visibility !== "hidden" &&
        element.querySelector("video, img, [class*='interaction'], [class*='engage']");
    });

    return candidates.sort((a, b) => {
      const score = (element) => {
        const rect = element.getBoundingClientRect();
        let value = Math.min(30, rect.width * rect.height / 50000);
        if (element.getAttribute("role") === "dialog") value += 60;
        if (element.querySelector("video, [class*='swiper'], [class*='carousel'], [class*='media']")) value += 24;
        if (element.querySelector("[class*='interaction'], [class*='engage'], [class*='bottom-bar']")) value += 20;
        return value;
      };
      return score(b) - score(a);
    })[0] || null;
  }

  function mediaContainer(root) {
    return root || detailRoot() || document.querySelector("main") || document;
  }

  const EXCLUDED_MEDIA = "[class*='comment'], [class*='avatar'], [class*='recommend'], [class*='related'], .catlogue-save";
  const POST_MEDIA = ".media-container, [class*='note-media'], [class*='swiper'], [class*='carousel'], a.cover, .cover";

  function postVideos(container) {
    return Array.from(container.querySelectorAll("video")).filter((video) => !video.closest(EXCLUDED_MEDIA));
  }

  function isVideoContainer(container) {
    return !!container && (postVideos(container).length > 0 ||
      Array.from(container.querySelectorAll(".video-player-media, [class*='play-icon'], [class*='video-icon']"))
        .some((element) => !element.closest(EXCLUDED_MEDIA)));
  }

  function fallbackMedia(root, post, videoOnly = false) {
    // Never scan the document/main: those also contain unrelated feed items.
    const container = root || detailRoot();
    if (!container) return [];
    const found = new Map();
    const videos = postVideos(container);
    for (const video of videos) {
      const sources = [video.currentSrc, video.src, ...Array.from(video.querySelectorAll("source"), (source) => source.src)];
      const url = sources.map(CatlogueXhs.safeUrl).find(Boolean);
      if (url) found.set(url, { kind: "video", url, extension: "mp4" });
    }

    const routePost = currentPost();
    const canonical = document.querySelector('meta[property="og:url"], link[rel="canonical"]');
    const metaPost = canonical && CatlogueXhs.noteFromUrl(canonical.getAttribute("content") || canonical.getAttribute("href"));
    if (!found.size && post && routePost && routePost.noteId === post.noteId && metaPost && metaPost.noteId === post.noteId) {
      for (const meta of document.querySelectorAll(
        'meta[property="og:video"], meta[property="og:video:url"], meta[name="twitter:player:stream"]'
      )) {
        const url = CatlogueXhs.safeUrl(meta.getAttribute("content"));
        if (url) found.set(url, { kind: "video", url, extension: "mp4" });
      }
    }
    if (found.size) return Array.from(found.values());
    // A blob-backed or loading video must never turn into a photo import.
    if (videoOnly || isVideoContainer(container)) return [];

    for (const area of container.querySelectorAll(POST_MEDIA)) {
      if (area.closest(EXCLUDED_MEDIA)) continue;
      for (const image of area.querySelectorAll("img")) {
        if (image.closest(EXCLUDED_MEDIA)) continue;
        const url = CatlogueXhs.safeUrl(image.currentSrc || image.src);
        if (!url || !/\.(?:xhscdn\.(?:com|net)|xhsimg\.com|rednotecdn\.com)$/i.test(new URL(url).hostname)) continue;
        if (/avatar/i.test(url) || image.naturalWidth && image.naturalWidth < 240) continue;
        found.set(url, { kind: "photo", url, extension: "jpg" });
      }
    }
    return Array.from(found.values());
  }

  async function archive(post, button, root, event) {
    if (button.dataset.resolving === "true") return;
    button.dataset.resolving = "true";
    CatlogueUI.setButtonState(button, "busy");
    parseEmbeddedData(true);
    let media = [];
    for (let attempt = 0; attempt < 9; attempt += 1) {
      document.dispatchEvent(new CustomEvent("catlogue:xhs-request-state", { detail: post.noteId }));
      // State responses use the same deferred parser as network responses.
      await new Promise((resolve) => setTimeout(resolve, attempt ? 250 : 0));
      if (!button.isConnected) break;
      const record = cache.get(post.noteId);
      const videoOnly = !!(record && record.isVideo) || isVideoContainer(root);
      const fallback = fallbackMedia(root, post, videoOnly);
      const cached = record ? record.media : [];
      media = cached.some((item) => item.kind === "video") ? cached :
        fallback.some((item) => item.kind === "video") ? fallback :
        videoOnly ? [] : cached.length ? cached : fallback;
      if (media.length) break;
    }
    delete button.dataset.resolving;
    if (!button.isConnected) return;
    CatlogueUI.setButtonState(button, "");
    if (!media.length) {
      CatlogueUI.toast("Media is not ready. Open the note and try again", false);
      CatlogueUI.setButtonState(button, "error");
      return;
    }
    const payload = { platform: "xiaohongshu", postId: post.noteId, website: post.website, media };
    CatlogueUI.startInspiration(payload, button, mediaContainer(root), event);
  }

  function cardForAnchor(anchor) {
    const card = anchor.closest("[class*='note-item'], [class*='feed-item'], article, section");
    if (!card) return null;
    const ids = new Set(Array.from(card.querySelectorAll("a[href]"))
      .map((item) => CatlogueXhs.noteFromUrl(item.href || item.getAttribute("href")))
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
    return actionMarkers(root, pattern)[0] || null;
  }

  function actionMarkers(root, pattern) {
    if (!root) return [];
    const candidates = Array.from(root.querySelectorAll(
      "[class*='like'], [class*='collect'], [class*='favorite'], [class*='star'], [class*='save'], [class*='comment'], [class*='share'], [aria-label], [title]"
    ));
    return candidates.filter((element) => pattern.test(classText(element) + " " + labelText(element)));
  }

  function directActionChild(container, element) {
    let child = element;
    while (child && child.parentElement !== container) child = child.parentElement;
    return child && child.parentElement === container ? child : null;
  }

  function nativeActionCluster(root) {
    if (!root) return null;
    const rootRect = root.getBoundingClientRect();
    const clusters = new Set();
    for (const share of actionMarkers(root, /share|分享/)) {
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
        if (kinds >= 3 && icons >= 3 && icons <= 9 && parent.children.length >= 3 && parent.children.length <= 11) {
          clusters.add(parent);
          break;
        }
        node = parent;
      }
    }

    return Array.from(clusters).filter((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 80 && rect.height >= 24 && rect.height <= 80 &&
        rect.right > rootRect.left && rect.left < rootRect.right &&
        rect.bottom > rootRect.top && rect.top < rootRect.bottom;
    }).sort((a, b) => {
      const score = (element) => {
        const rect = element.getBoundingClientRect();
        const bottomGap = Math.abs(rootRect.bottom - rect.bottom);
        const style = getComputedStyle(element);
        return Math.max(0, 80 - bottomGap / 3) +
          (style.display === "flex" || style.display === "inline-flex" ? 24 : 0) +
          element.querySelectorAll("svg").length * 2;
      };
      return score(b) - score(a);
    })[0] || null;
  }

  function mirrorNativeAction(button, nativeAction) {
    if (!button || !nativeAction || !nativeAction.getBoundingClientRect) return;
    const slot = nativeAction.getBoundingClientRect();
    const icon = nativeAction.querySelector && nativeAction.querySelector("svg");
    const iconRect = icon && icon.getBoundingClientRect ? icon.getBoundingClientRect() : null;
    if (button.classList.contains("catlogue-xhs-detail")) {
      if (slot.height >= 30 && slot.height <= 64) button.style.setProperty("--catlogue-native-action-height", Math.round(slot.height) + "px");
    }
    if (iconRect && iconRect.width >= 16 && iconRect.width <= 36) {
      button.style.setProperty("--catlogue-native-icon-size", Math.round(iconRect.width) + "px");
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
    const cluster = nativeActionCluster(bottomRow) || nativeActionCluster(root);
    if (cluster) {
      const share = actionMarker(cluster, /share|分享/);
      const after = directActionChild(cluster, share);
      return after ? { container: cluster, after } : null;
    }

    /* Rednote/XHS occasionally ships icon-only action bars without stable
       class names or accessible labels. In that variant the geometry-based
       bottom-row detector is still reliable. Insert into the existing flex
       row, but never change the host row's display or flow properties. */
    if (bottomRow) {
      const style = getComputedStyle(bottomRow);
      const isFlex = style.display === "flex" || style.display === "inline-flex";
      if (isFlex) {
        const share = actionMarker(bottomRow, /share|分享/);
        const after = directActionChild(bottomRow, share);
        return { container: bottomRow, after };
      }
    }

    const share = actionMarker(root, /share|分享/);
    let node = share;
    while (node && node !== root) {
      const parent = node.parentElement;
      if (!parent) break;
      const signature = Array.from(parent.querySelectorAll(
        ":scope > [class*='like'], :scope > [class*='collect'], :scope > [class*='comment'], :scope > [class*='share'], :scope > button, :scope > [role='button']"
      )).length;
      const style = getComputedStyle(parent);
      const rect = parent.getBoundingClientRect();
      const rootRect = root.getBoundingClientRect();
      const isFlex = style.display === "flex" || style.display === "inline-flex";
      if (signature >= 2 && parent.children.length <= 10 && isFlex &&
        rect.height >= 24 && rect.height <= 80 && Math.abs(rootRect.bottom - rect.bottom) <= 160) {
        let after = node;
        while (after && after.parentElement !== parent) after = after.parentElement;
        return { container: parent, after };
      }
      node = parent;
    }

    return null;
  }

  function insert(area, button) {
    mirrorNativeAction(button, area.after || area.before);
    if (area.before) area.container.insertBefore(button, area.before);
    else if (area.after) area.after.insertAdjacentElement("afterend", button);
    else area.container.appendChild(button);
  }

  function fitDetailButton(button, detail) {
    requestAnimationFrame(() => {
      if (!button.isConnected || !detail.isConnected) return;
      const buttonRect = button.getBoundingClientRect();
      const detailRect = detail.getBoundingClientRect();
      const clipped = buttonRect.right > detailRect.right + 1 || buttonRect.left < detailRect.left - 1;
      if (clipped) button.classList.add("catlogue-xhs-compact");
    });
  }

  function scanCards(detail) {
    const seen = new Set();
    for (const anchor of document.querySelectorAll("a[href*='/explore/'], a[href*='/discovery/item/']")) {
      if (detail && detail.contains(anchor)) continue;
      const post = CatlogueXhs.noteFromUrl(anchor.href || anchor.getAttribute("href"));
      if (!post) continue;
      const card = cardForAnchor(anchor);
      if (!card || seen.has(card)) continue;
      seen.add(card);
      const existing = card.querySelector(".catlogue-xhs-card");
      if (existing && existing.dataset.noteId === post.noteId) continue;
      if (existing) existing.remove();
      const area = cardActionArea(card);
      if (!area) continue;
      const button = CatlogueUI.createIconButton((target, event) => archive(post, target, card, event), "catlogue-xhs-card");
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
    if (existing && existing.dataset.noteId === post.noteId && detail.contains(existing)) {
      fitDetailButton(existing, detail);
      return;
    }
    if (existing) existing.remove();
    const area = detailActionArea(detail);
    if (!area) return;
    const button = CatlogueUI.createIconButton((target, event) => archive(post, target, detail, event), "catlogue-xhs-detail");
    button.id = DETAIL_BUTTON_ID;
    button.dataset.noteId = post.noteId;
    insert(area, button);
    fitDetailButton(button, detail);
  }

  function scan() {
    parseEmbeddedData();
    const detail = detailRoot();
    scanCards(detail);
    scanDetail(detail);
  }

  function scheduleScan() {
    if (scanTimer !== null) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scan();
    }, 120);
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener("popstate", scheduleScan);
  window.addEventListener("resize", scheduleScan, { passive: true });
  scheduleScan();
})();
