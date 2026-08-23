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
const rainPlayer = fs.readFileSync(require.resolve("./rain_player.js"), "utf8");
const optionsJs = fs.readFileSync(require.resolve("./options.js"), "utf8");
const popupScript = fs.readFileSync(require.resolve("./popup.js"), "utf8");
const uiCore = fs.readFileSync(require.resolve("./ui_core.js"), "utf8");
const contentStyles = fs.readFileSync(require.resolve("./content.css"), "utf8");
const popup = fs.readFileSync(require.resolve("./popup.html"), "utf8");
const optionsPage = fs.readFileSync(require.resolve("./options.html"), "utf8");
const interfaceStyles = fs.readFileSync(require.resolve("./styles.css"), "utf8");
const manifest = JSON.parse(fs.readFileSync(require.resolve("./manifest.json"), "utf8"));
assert.doesNotMatch(serviceWorker, /Media Harvest/);
assert.equal(manifest.version, "3.9.1");
assert.equal(manifest.name, "X-Eagle");
assert.equal(manifest.action.default_title, "X-Eagle");
assert.equal(manifest.content_scripts.length, 6);
assert.equal(manifest.permissions.includes("downloads"), true, "no-Eagle download mode needs the downloads permission");
assert.match(serviceWorker, /chrome\.downloads\.download/);
assert.match(serviceWorker, /eagleReachable\(\)/);
assert.match(serviceWorker, /showDirectoryPicker|saveDirHandle\(\)/);
assert.match(contentScript, /startInspiration/);
assert.match(contentScript, /createIconButton/);
assert.match(contentScript, /x-eagle-x-actions/);
assert.match(contentStyles, /\.x-eagle-x/);
assert.match(contentStyles, /\.x-eagle-x-actions/);
assert.match(contentStyles, /\.x-eagle-x-actions > \.x-eagle-x[\s\S]*position: static !important/);
assert.match(contentStyles, /flex: 0 0 34px !important/,
  "X cat reserves one compact in-row slot instead of overlapping or clipping past Share");
assert.doesNotMatch(contentStyles, /inset-inline-end: -\d+px !important/,
  "X cat never depends on overflow outside the native action row");
assert.doesNotMatch(contentStyles, /\.x-eagle-x-actions > \*[\s\S]*flex: 1 1 0 !important/);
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
assert.match(instagramContent, /group\.appendChild\(area\.before\)[\s\S]*group\.appendChild\(button\)/, "Instagram bookmark is appended before the cat");
assert.match(instagramContent, /const catIsRightmost = button\.parentElement === group && button\.nextElementSibling === null/,
  "Instagram does not reappend an already-rightmost cat");
assert.match(instagramContent, /if \(!catIsRightmost \|\| !bookmarkIsBeforeCat\) group\.appendChild\(button\)/,
  "Instagram only repairs a genuinely stale bookmark/cat order");
assert.match(instagramContent, /if \(!alreadyAfterShare\) area\.after\.insertAdjacentElement/,
  "Instagram fallback placement is idempotent");
assert.match(instagramContent, /if \(!alreadyLast\) area\.container\.appendChild\(button\)/,
  "Instagram append fallback is idempotent");
assert.match(instagramContent, /mirrorNativeAction\(button, nativeBookmark\)/, "Instagram cat mirrors the native bookmark slot");
assert.match(xhsContent, /x-eagle-xhs-inline-row/);
assert.match(xhsContent, /nativeActionCluster\(bottomRow\)/, "XHS detail cat joins the native action cluster");
assert.match(xhsContent, /mirrorNativeAction\(button, area\.after \|\| area\.before\)/, "XHS cats mirror their neighboring native action");
assert.match(contentStyles, /flex-flow: row nowrap !important/);
assert.match(contentStyles, /stroke-width: 1\.2/);
assert.match(contentStyles, /--x-eagle-native-action-width/, "platform action buttons inherit native slot metrics");
for (const rainSource of [uiCore, rainPlayer, optionsJs]) {
  assert.match(rainSource, /resolveCollisions/);
  assert.match(rainSource, /targetX/);
  assert.match(rainSource, /largeCount = Math\.round\(slotCount \* 0\.15\)/, "large cats occupy exactly about 15 percent of the pile");
  assert.match(rainSource, /mediumCount = Math\.round\(slotCount \* 0\.50\)/, "medium cats occupy exactly about 50 percent of the pile");
  assert.match(rainSource, /const variedSize = \(index\) =>/);
  assert.match(rainSource, /baseSize \* \(1\.80 \+ Math\.random\(\) \* 0\.40\)/, "cat rain keeps a visibly large size tier");
  assert.match(rainSource, /baseSize \* \(0\.22 \+ Math\.random\(\) \* 0\.10\)/, "largest cats can be ten times the smallest cats");
  assert.match(rainSource, /variedSize\(drops\.length\)/, "the shuffled tier allocation controls each cat size");
  assert.match(rainSource, /HOLD_MS = 650/);
  assert.match(rainSource, /FADE_MS = 350/);
  assert.match(rainSource, /FORCE_FADE_AFTER_MS = 900/, "cat rain has a prompt whole-layer cleanup fallback");
  assert.match(rainSource, /allResting \|\| t >= forceFadeAt/, "cat rain fades even if a drop misses its resting state");
  assert.match(rainSource, /const stagger = \(row % 2\)/, "cat rain targets use staggered rows instead of a rigid grid");
  assert.match(rainSource, /const horizontalStep = baseSize \* 0\.64/, "cat rain packs columns tightly");
  assert.match(rainSource, /const verticalStep = baseSize \* 0\.60/, "cat rain packs rows tightly");
  assert.match(rainSource, /const collisionCell = baseSize \* 2\.2/, "collision buckets include the enlarged cats");
  assert.match(rainSource, /const minimum = \(a\.size \+ b\.size\) \* 0\.33/, "cat rain collision spacing stays tight");
  assert.doesNotMatch(rainSource, /tileSize \* \(0\.70 \+ Math\.random\(\) \* 0\.24\)/);
}
assert.doesNotMatch(rainPlayer, /__xeagleRainInjected/, "fallback rain is not permanently locked after its first run");
assert.match(rainPlayer, /__xeagleRainRunId/, "every fallback trigger gets a new playback run");
assert.match(rainPlayer, /petCutoutSmall \|\| chrome\.runtime\.getURL\("assets\/cat-success\.png"\)/, "fallback rain uses the default cat after restore");
assert.match(uiCore, /petImagesPromise = null;\s*getPetImages\(\)/, "page rain reloads the latest pet for every trigger");
assert.match(uiCore, /pet\.petCutoutSmall \|\| runtimeUrl\("assets\/cat-success\.png"\)/, "page rain uses the default cat after restore");
assert.match(optionsJs, /petFlash\("Default cat restored"\);\s*catRain\(chrome\.runtime\.getURL\("assets\/cat-success\.png"\)\)/, "settings restore also celebrates with the default cat");
assert.match(popupScript, /async function playPetRain\(\)/);
assert.equal((popupScript.match(/await playPetRain\(\)/g) || []).length, 2, "popup upload and restore both trigger cat rain");
assert.equal(manifest.icons[128], "assets/icon128.png");
assert.doesNotMatch(serviceWorker, /setBadgeText\(\{ text: "[✓!]"/);
assert.match(serviceWorker, /setBadgeText\(\{ text: "" \}\)/);
assert.match(popup, /assets\/cat-success\.png/);
assert.match(popup, /Everything to Eagle\./);
assert.match(popup, /popup-business-card/);
assert.match(popup, /popup-paperclip/);
assert.match(popup, /Save media from/);
assert.match(popup, /X \/ IG \/ XHS/);
assert.match(interfaceStyles, /\.popup-brand,[\s\S]*font-family: Georgia, "Times New Roman", serif !important/, "boxed popup typography is explicitly Georgia");
assert.match(popup, /popup-pet[\s\S]*popup-actions[\s\S]*<\/section>/, "popup actions stay inside the single pet surface");
assert.doesNotMatch(popup, /Destination|Direct import|live-label|STATUS/);
assert.doesNotMatch(popup + optionsPage, /\p{Script=Han}/u);
assert.match(interfaceStyles, /#9b9ae6/i);
assert.match(interfaceStyles, /#eeff00/i);
assert.match(interfaceStyles, /font-family: "ArtierEN"/);
assert.match(interfaceStyles, /--popup-editorial: var\(--serif\)/);
assert.match(interfaceStyles, /\.popup-pet-actions button \{[\s\S]*?justify-content: flex-start/, "popup primary button text aligns with settings");
assert.match(interfaceStyles, /\.connection-line \{[\s\S]*?font-style: italic/, "popup status matches the Settings lead style");
assert.match(interfaceStyles, /\.popup-actions button \{[\s\S]*?font-style: italic/, "popup settings button matches the Settings lead style");
assert.match(interfaceStyles, /border: 3px solid var\(--popup-green\)/, "popup green edge stays thin");
assert.match(interfaceStyles, /height: 2px;[\s\S]*background: var\(--popup-green\)/, "business-card accent stays a hairline");
assert.match(interfaceStyles, /\.popup-actions button \{[\s\S]*?background: var\(--ink\)/, "popup primary actions use the same ink button");
assert.doesNotMatch(interfaceStyles, /#6f6cbe/i, "popup has no legacy dark-purple shadow layer");
assert.match(interfaceStyles, /\.route-card \{ background: var\(--acid\); \}/);
assert.match(interfaceStyles, /\.settings-title[\s\S]*background: var\(--acid\)/);
assert.match(interfaceStyles, /Helvetica Neue/);
assert.match(interfaceStyles, /Georgia/);
assert.equal(fs.existsSync(require.resolve("./assets/cat-success.png")), true);
assert.equal(fs.existsSync(require.resolve("./assets/fonts/ArtierEN-2.ttf")), true);
assert.equal(fs.existsSync(require.resolve("./assets/icon16.png")), true);

// The cutout editor routes every editing-canvas mutation through cutMutate,
// which always re-renders the display canvas. This guards against the
// "edited without redrawing" class of bugs.
assert.ok((optionsJs.match(/cutMutate\(/g) || []).length >= 6, "editing mutations go through cutMutate");
assert.doesNotMatch(optionsJs, /cutCtx\.putImageData\([^;]+\);\s*\n\s*cutRender\(\)/, "no manual render-after-putImageData pattern");
assert.match(optionsJs, /function cutMutate\(operation, push\) \{/, "cutMutate exists");

console.log("core tests: OK");
