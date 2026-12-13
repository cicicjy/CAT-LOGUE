const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const events = [];
class CustomEvent {
  constructor(type, options) {
    this.type = type;
    this.detail = options.detail;
  }
}

class FakeXHR {
  constructor() {
    this.listeners = {};
    this.status = 200;
    this.responseText = '{"extended_entities":{"media":[]}}';
    this.responseURL = "https://x.com/i/api/graphql/query/HomeTimeline";
  }
  addEventListener(type, listener) { this.listeners[type] = listener; }
  open() {}
  fire(type) { this.listeners[type].call(this); }
}

const document = { dispatchEvent(event) { events.push(event); } };
const window = {
  fetch: async () => ({
    ok: true,
    url: "https://x.com/i/api/graphql/query/TweetDetail",
    clone() {
      return { async text() { return '{"extended_entities":{"media":[]}}'; } };
    }
  })
};

const source = fs.readFileSync(require.resolve("./page_hook.js"), "utf8");
vm.runInNewContext(source, {
  CustomEvent,
  document,
  location: { href: "https://x.com/home" },
  URL,
  window,
  XMLHttpRequest: FakeXHR
});

(async () => {
  const xhr = new FakeXHR();
  xhr.open("GET", "https://x.com/i/api/graphql/query/HomeTimeline");
  xhr.fire("load");
  const modernXhr = new FakeXHR();
  modernXhr.responseText = '{"mediaDetails":[{"videoInfo":{"variants":[]}}]}';
  modernXhr.open("GET", "https://x.com/i/api/graphql/query/TweetResultsByRestIds");
  modernXhr.fire("load");
  await window.fetch("https://x.com/i/api/graphql/query/TweetDetail");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(events.length, 3);
  assert.equal(events.every((event) => event.type === "catlogue:tweet-response"), true);
  console.log("page hook tests: OK");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
