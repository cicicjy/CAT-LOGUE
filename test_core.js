const assert = require("assert");
const fs = require("fs");
const core = require("./core.js");

assert.equal(core.isSupported("clip.MP4"), true);
assert.equal(core.extractTweetId("author_1823456789012345678_vid1.mp4"), "1823456789012345678");
assert.equal(core.mediaLabel("clip.mp4"), "Video");
assert.equal(core.mediaLabel("clip.gif"), "GIF");

const name = core.buildName("author_1823456789012345678_vid1.mp4", "Untitled", "2026-08-14T04:34:56Z");
assert.match(name, /^Untitled · Video · /);
assert.doesNotMatch(name, /author|1823456789012345678/);

assert.equal(
  core.sourceUrl({ filename: "author_1823456789012345678_vid1.mp4", referrer: "" }),
  "https://x.com/i/status/1823456789012345678"
);
assert.equal(
  core.sourceUrl({ filename: "clip.mp4", referrer: "https://x.com/creator/status/1999999999999999999" }),
  "https://x.com/i/status/1999999999999999999"
);
assert.equal(core.sourceUrl({ filename: "clip.mp4", referrer: "" }), "");
assert.equal(
  core.statusUrl("https://twitter.com/creator/status/1999999999999999999/video/1"),
  "https://x.com/i/status/1999999999999999999"
);

const serviceWorker = fs.readFileSync(require.resolve("./service_worker.js"), "utf8");
const contentScript = fs.readFileSync(require.resolve("./content.js"), "utf8");
const instagramContent = fs.readFileSync(require.resolve("./instagram_content.js"), "utf8");
const xhsContent = fs.readFileSync(require.resolve("./xhs_content.js"), "utf8");
const uiCore = fs.readFileSync(require.resolve("./ui_core.js"), "utf8");
const contentStyles = fs.readFileSync(require.resolve("./content.css"), "utf8");
const popup = fs.readFileSync(require.resolve("./popup.html"), "utf8");
const optionsPage = fs.readFileSync(require.resolve("./options.html"), "utf8");
const interfaceStyles = fs.readFileSync(require.resolve("./styles.css"), "utf8");
const manifest = JSON.parse(fs.readFileSync(require.resolve("./manifest.json"), "utf8"));
assert.doesNotMatch(serviceWorker, /Media Harvest/);
assert.equal(manifest.version, "3.9.0");
assert.equal(manifest.name, "X-Eagle");
assert.equal(manifest.action.default_title, "X-Eagle");
assert.equal(manifest.content_scripts.length, 6);
assert.equal(manifest.permissions.includes("downloads"), true, "no-Eagle download mode needs the downloads permission");
assert.match(serviceWorker, /chrome\.downloads\.download/);
assert.match(serviceWorker, /eagleReachable\(\)/);
assert.match(serviceWorker, /showDirectoryPicker|saveDirHandle\(\)/);
assert.match(contentScript, /startInspiration/);
assert.match(contentScript, /createIconButton/);
assert.match(contentStyles, /\.x-eagle-x/);
assert.match(uiCore, /function celebrate\(\)/);
assert.match(uiCore, /function createIconButton\(/);
assert.match(uiCore, /function runtimeUrl\(/);
assert.match(uiCore, /function startInspiration\(/);
assert.match(uiCore, /function sendToEagle\(/);
assert.match(uiCore, /function formatTime\(/);
assert.match(uiCore, /Refresh this page to reconnect X-Eagle/);
assert.match(uiCore, /assets\/cat-success\.png/);
assert.match(uiCore, /M4\.3 9\.5/);
assert.match(contentStyles, /#x-eagle-success-cat/);
assert.match(contentStyles, /width: 132px/);
assert.match(contentStyles, /height: 132px/);
assert.match(contentStyles, /1500ms/);
assert.match(instagramContent, /x-eagle-instagram-actions-right/);
assert.match(contentStyles, /\.x-eagle-instagram-actions-right/);
assert.match(xhsContent, /x-eagle-xhs-inline-row/);
assert.match(contentStyles, /flex-flow: row nowrap !important/);
assert.match(contentStyles, /stroke-width: 1\.2/);
assert.equal(manifest.icons[128], "assets/icon128.png");
assert.doesNotMatch(serviceWorker, /setBadgeText\(\{ text: "[✓!]"/);
assert.match(serviceWorker, /setBadgeText\(\{ text: "" \}\)/);
assert.match(popup, /assets\/cat-success\.png/);
assert.match(popup, /Everything to Eagle\./);
assert.match(popup, /popup-business-card/);
assert.match(popup, /popup-paperclip/);
assert.match(popup, /Save media from/);
assert.match(popup, /X \/ IG \/ XHS/);
assert.doesNotMatch(popup, /Destination|Direct import|live-label|STATUS/);
assert.doesNotMatch(popup + optionsPage, /\p{Script=Han}/u);
assert.match(interfaceStyles, /#9b9ae6/i);
assert.match(interfaceStyles, /#eeff00/i);
assert.match(interfaceStyles, /\.route-card \{ background: var\(--acid\); \}/);
assert.match(interfaceStyles, /\.settings-title[\s\S]*background: var\(--acid\)/);
assert.match(interfaceStyles, /Helvetica Neue/);
assert.match(interfaceStyles, /Georgia/);
assert.equal(fs.existsSync(require.resolve("./assets/cat-success.png")), true);
assert.equal(fs.existsSync(require.resolve("./assets/icon16.png")), true);

// The cutout editor routes every editing-canvas mutation through cutMutate,
// which always re-renders the display canvas. This guards against the
// "edited without redrawing" class of bugs.
const optionsJs = fs.readFileSync(require.resolve("./options.js"), "utf8");
assert.ok((optionsJs.match(/cutMutate\(/g) || []).length >= 6, "editing mutations go through cutMutate");
assert.doesNotMatch(optionsJs, /cutCtx\.putImageData\([^;]+\);\s*\n\s*cutRender\(\)/, "no manual render-after-putImageData pattern");
assert.match(optionsJs, /function cutMutate\(operation, push\) \{/, "cutMutate exists");

console.log("core tests: OK");
