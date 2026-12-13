const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const source = fs.readFileSync(require.resolve("./social_page_hook.js"), "utf8");

async function run(hostname, apiPath, body, expectedEvent, expectedCount = 2) {
  const events = [];
  class CustomEvent {
    constructor(type, options) { this.type = type; this.detail = options.detail; }
  }
  class FakeXHR {
    constructor() { this.listeners = {}; this.status = 200; this.responseText = body; this.responseURL = "https://" + hostname + apiPath; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    open() {}
    fire() { if (this.listeners.load) this.listeners.load.call(this); }
  }
  const document = { addEventListener() {}, dispatchEvent(event) { events.push(event); } };
  const window = {
    fetch: async () => ({ ok: true, url: "https://" + hostname + apiPath, clone: () => ({ text: async () => body }) })
  };
  vm.runInNewContext(source, {
    CustomEvent,
    document,
    location: { hostname, href: "https://" + hostname + "/" },
    URL,
    window,
    XMLHttpRequest: FakeXHR
  });
  const xhr = new FakeXHR();
  xhr.open("GET", "https://" + hostname + apiPath);
  xhr.fire();
  await window.fetch("https://" + hostname + apiPath);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(events.length, expectedCount);
  assert.equal(events.every((event) => event.type === expectedEvent), true);
}

(async () => {
  await run("www.instagram.com", "/graphql/query", '{"code":"ABC123","image_versions2":{}}', "catlogue:instagram-response");
  await run("www.xiaohongshu.com", "/api/sns/web/v1/feed", '{"noteId":"69669b5c000000001a0330c7","imageList":[]}', "catlogue:xhs-response");
  await run("www.rednote.com", "/api/sns/web/v1/feed", '{"noteId":"69669b5c000000001a0330c7","imageList":[]}', "catlogue:xhs-response");
  await run("www.instagram.com", "/api/v1/direct_v2/inbox/", '{"code":"PRIVATE","image_versions2":{}}', "catlogue:instagram-response", 0);
  await run("www.instagram.com", "/graphql/query", '{"thread_id":"PRIVATE","image_versions2":{}}', "catlogue:instagram-response", 0);
  await run("www.xiaohongshu.com", "/api/sns/web/v1/message/list", '{"noteId":"PRIVATE","imageList":[]}', "catlogue:xhs-response", 0);
  console.log("social page hook tests: OK");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
