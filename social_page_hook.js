(() => {
  "use strict";
  if (window.__xEagleSocialHookInstalled) return;
  window.__xEagleSocialHookInstalled = true;

  const hostname = location.hostname.toLowerCase();
  const isXiaohongshuHost = hostname === "xiaohongshu.com" || hostname.endsWith(".xiaohongshu.com") ||
    hostname === "rednote.com" || hostname.endsWith(".rednote.com");
  const platform = hostname === "www.instagram.com" || hostname === "instagram.com"
    ? "instagram"
    : isXiaohongshuHost ? "xiaohongshu" : "";
  if (!platform) return;

  const eventName = platform === "instagram"
    ? "x-eagle:instagram-response"
    : "x-eagle:xhs-response";

  function matches(urlLike) {
    try {
      const url = new URL(String(urlLike || ""), location.href);
      if (url.hostname !== location.hostname) return false;
      return /(?:\/api\/|\/graphql|\/ajax\/)/i.test(url.pathname);
    } catch (_error) {
      return false;
    }
  }

  function interesting(body) {
    if (!body || body.length < 20) return false;
    if (platform === "instagram") {
      return /"(?:image_versions2|video_versions|carousel_media|display_url|shortcode|code)"/.test(body);
    }
    return /"(?:imageList|image_list|video|noteId|note_id|masterUrl|master_url)"/.test(body);
  }

  function emit(url, body) {
    if (!interesting(body)) return;
    document.dispatchEvent(new CustomEvent(eventName, {
      detail: JSON.stringify({ url: String(url || location.href), body })
    }));
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = new Proxy(originalOpen, {
    apply(target, thisArg, args) {
      const url = args[1];
      if (matches(url)) {
        thisArg.addEventListener("load", function () {
          if (this.status !== 200) return;
          try {
            const body = typeof this.responseText === "string"
              ? this.responseText
              : JSON.stringify(this.response);
            emit(this.responseURL || url, body);
          } catch (_error) {}
        }, { once: true });
      }
      return Reflect.apply(target, thisArg, args);
    }
  });

  const originalFetch = window.fetch;
  window.fetch = new Proxy(originalFetch, {
    apply(target, thisArg, args) {
      const request = args[0];
      const url = typeof request === "string" || request instanceof URL
        ? request
        : request && request.url;
      const result = Reflect.apply(target, thisArg, args);
      if (matches(url)) {
        result.then((response) => {
          if (!response.ok) return;
          response.clone().text().then((body) => emit(response.url || url, body)).catch(() => {});
        }).catch(() => {});
      }
      return result;
    }
  });
})();
