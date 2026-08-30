(() => {
  "use strict";
  if (window.__xEagleMediaHookInstalled) return;
  window.__xEagleMediaHookInstalled = true;

  const EVENT_NAME = "x-eagle:tweet-response";
  const TWEET_QUERY = /\/(?:i\/api\/)?graphql\/[^/]+\/(?:TweetDetail|TweetResultByRestId|TweetResultsByRestIds|UserTweets|UserMedia|HomeTimeline|HomeLatestTimeline|UserTweetsAndReplies|UserHighlightsTweets|UserArticlesTweets|Bookmarks|Likes|CommunitiesExploreTimeline|ListLatestTweetsTimeline|SearchTimeline)(?:[/?#]|$)/;

  function matches(urlLike) {
    try {
      return TWEET_QUERY.test(new URL(String(urlLike), location.href).pathname);
    } catch (_error) {
      return false;
    }
  }

  function emit(url, body) {
    // X currently serves quote/repost videos in more than one response shape.
    // Keep the hook restricted to tweet GraphQL requests, but accept both the
    // legacy entities field and the newer mediaDetails/videoInfo variants.
    if (!body || !/(?:extended_entities|mediaDetails|media_details|video_info|videoInfo)/.test(body)) return;
    document.dispatchEvent(new CustomEvent(EVENT_NAME, {
      detail: JSON.stringify({ url: String(url), body })
    }));
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = new Proxy(originalOpen, {
    apply(target, thisArg, args) {
      const url = args[1];
      if (matches(url)) {
        thisArg.addEventListener("load", function () {
          if (this.status === 200 && typeof this.responseText === "string") {
            emit(this.responseURL || url, this.responseText);
          }
        }, { once: true });
      }
      return Reflect.apply(target, thisArg, args);
    }
  });

  const originalFetch = window.fetch;
  window.fetch = new Proxy(originalFetch, {
    apply(target, thisArg, args) {
      const request = args[0];
      const url = typeof request === "string" || request instanceof URL ? request : request && request.url;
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
