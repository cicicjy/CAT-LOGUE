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
const petCore = fs.readFileSync(require.resolve("./pet_core.js"), "utf8");
const uiCore = fs.readFileSync(require.resolve("./ui_core.js"), "utf8");
const contentStyles = fs.readFileSync(require.resolve("./content.css"), "utf8");
const popup = fs.readFileSync(require.resolve("./popup.html"), "utf8");
const optionsPage = fs.readFileSync(require.resolve("./options.html"), "utf8");
const interfaceStyles = fs.readFileSync(require.resolve("./styles.css"), "utf8");
const manifest = JSON.parse(fs.readFileSync(require.resolve("./manifest.json"), "utf8"));
assert.doesNotMatch(serviceWorker, /Media Harvest/);
assert.equal(manifest.version, "3.9.12");
assert.equal(manifest.name, "Catlogue");
assert.equal(manifest.action.default_title, "Catlogue");
assert.equal(manifest.content_scripts.length, 6);
assert.equal(manifest.permissions.includes("downloads"), true, "no-Eagle download mode needs the downloads permission");
assert.match(petCore, /runtimeUrl\("lib\/u2netp\.onnx"\)/, "the background-removal model is packaged locally");
assert.match(petCore, /runtimeUrl\("lib\/"\)/, "the ONNX Runtime WASM base is packaged locally");
assert.doesNotMatch(petCore, /cdn\.jsdelivr|https?:\/\/[^"']+\.(?:wasm|onnx)/,
  "pet processing does not load remote executable code or model data");
for (const localAiAsset of [
  "./lib/u2netp.onnx",
  "./lib/ort-wasm-simd-threaded.wasm",
  "./lib/ort-wasm-simd.wasm",
  "./lib/ort-wasm-threaded.wasm"
]) {
  assert.equal(fs.existsSync(require.resolve(localAiAsset)), true, localAiAsset + " is included in the extension");
}
assert.match(optionsJs, /let aiBusy = false;/, "AI cut declares its in-flight guard");
assert.match(optionsJs, /function aiSetBusy\(busy\)/, "AI cut owns one busy-state controller");
assert.match(optionsJs, /control\.disabled = aiBusy;/, "editor controls are locked while inference is running");
assert.match(optionsJs, /getContext\("2d", \{ willReadFrequently: true \}\)/,
  "the frequently-read editing canvas opts into the appropriate 2D context mode");
assert.doesNotMatch(optionsJs, /first use downloads|check your connection and retry/,
  "local AI copy does not claim that the packaged model needs a network download");
assert.doesNotMatch(popupScript, /first use downloads|check your connection and retry/,
  "popup AI copy does not claim that the packaged model needs a network download");
assert.match(serviceWorker, /chrome\.downloads\.download/);
assert.match(serviceWorker, /eagleReachable\(\)/);
assert.match(serviceWorker, /showDirectoryPicker|saveDirHandle\(\)/);
assert.match(contentScript, /startInspiration/);
assert.match(contentScript, /createIconButton/);
assert.match(contentScript, /catlogue-x-actions/);
assert.match(contentScript, /tweetIdsFromArticle/);
assert.match(contentScript, /preferredTweetRecord/);
assert.match(contentScript, /waitForArticleRecord/, "quote videos wait briefly for X's deferred media response");
assert.match(contentScript, /fallbackVideos/, "a directly exposed X mp4 remains saveable while the cache catches up");
assert.match(contentScript, /postId: sourceTweetId/,
  "quoted media saves with the original media tweet as its Eagle source URL");
assert.match(contentScript, /group\.insertBefore\(button, shareSlot\)/,
  "the detail-page cat sits before X's compound Share/view-quotes slot");
assert.match(contentScript, /mirrorXAction\(button, shareAction\)/,
  "the detail-page cat mirrors the neighboring native action metrics");
assert.match(contentStyles, /\.catlogue-x/);
assert.match(contentStyles, /\.catlogue-x-actions/);
assert.match(contentStyles, /\.catlogue-x-actions > \.catlogue-x[\s\S]*position: static !important/);
assert.match(contentStyles, /flex: 0 0 var\(--catlogue-x-action-size, 34px\) !important/,
  "X cat reserves one compact in-row slot instead of overlapping or clipping past Share");
assert.match(contentStyles, /\.catlogue-x-detail-actions > \.catlogue-x[\s\S]*align-self: flex-start !important/,
  "the detail-page cat stays on the native icon row above View quotes");
assert.doesNotMatch(contentStyles, /inset-inline-end: -\d+px !important/,
  "X cat never depends on overflow outside the native action row");
assert.doesNotMatch(contentStyles, /\.catlogue-x-actions > \*[\s\S]*flex: 1 1 0 !important/);
assert.match(uiCore, /function celebrate\(\)/);
assert.match(uiCore, /function createIconButton\(/);
assert.match(uiCore, /function runtimeUrl\(/);
assert.match(uiCore, /function startInspiration\(/);
assert.match(uiCore, /function sendToEagle\(/);
assert.match(uiCore, /function formatTime\(/);
assert.match(uiCore, /Refresh this page to reconnect Catlogue/);
assert.match(uiCore, /assets\/cat-success\.png/);
assert.match(uiCore, /M4\.3 9\.5/);
assert.match(contentStyles, /#catlogue-success-cat/);
assert.match(contentStyles, /width: 132px/);
assert.match(contentStyles, /height: 132px/);
assert.match(contentStyles, /1500ms/);
assert.match(instagramContent, /catlogue-instagram-actions-right/);
assert.match(contentStyles, /\.catlogue-instagram-actions-right/);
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
assert.match(xhsContent, /catlogue-xhs-detail-button/);
assert.match(xhsContent, /nativeActionCluster\(bottomRow\)/, "XHS detail cat joins the native action cluster");
assert.match(xhsContent, /mirrorNativeAction\(button, area\.after \|\| area\.before\)/, "XHS cats mirror their neighboring native action");
assert.match(contentStyles, /\.catlogue-xhs-detail\s*\{/);
assert.match(contentStyles, /stroke-width: 1\.2/);
assert.match(contentStyles, /--catlogue-native-action-width/, "platform action buttons inherit native slot metrics");
for (const rainSource of [uiCore, rainPlayer, optionsJs]) {
  assert.match(rainSource, /resolveCollisions/);
  assert.match(rainSource, /targetX/);
  assert.match(rainSource, /const count = 48/, "reference rain stays sparse at about the annotated example count");
  assert.match(rainSource, /largeCount = Math\.round\(slotCount \* 0\.25\)/, "large cats occupy about a quarter of the composition");
  assert.match(rainSource, /mediumCount = Math\.round\(slotCount \* 0\.40\)/, "medium cats occupy about 40 percent of the composition");
  assert.match(rainSource, /const variedSize = \(index\) =>/);
  assert.match(rainSource, /baseSize \* \(3\.50 \+ Math\.random\(\) \* 1\.10\)/, "large cats match the oversized reference circles");
  assert.match(rainSource, /baseSize \* \(1\.65 \+ Math\.random\(\) \* 0\.75\)/, "medium cats remain clearly distinct");
  assert.match(rainSource, /baseSize \* \(0\.72 \+ Math\.random\(\) \* 0\.52\)/, "small cats keep a broad natural range");
  assert.match(rainSource, /size: variedSize\(index\)/, "the shuffled tier allocation controls each cat size");
  assert.match(rainSource, /HOLD_MS = 650/);
  assert.match(rainSource, /FADE_MS = 350/);
  assert.match(rainSource, /FORCE_FADE_AFTER_MS = 900/, "cat rain has a prompt whole-layer cleanup fallback");
  assert.match(rainSource, /allResting \|\| t >= forceFadeAt/, "cat rain fades even if a drop misses its resting state");
  assert.match(rainSource, /for \(let attempt = 0; attempt < 120; attempt \+= 1\)/, "sparse targets search for open space instead of using a grid");
  assert.match(rainSource, /distance - \(item\.size \+ other\.size\) \* 0\.5/, "target placement measures true edge clearance");
  assert.match(rainSource, /const collisionCell = baseSize \* 4\.8/, "collision buckets include the new oversized cats");
  assert.match(rainSource, /const minimum = \(a\.size \+ b\.size\) \* 0\.48/, "moving cats keep nearly a full-radius separation");
  assert.doesNotMatch(rainSource, /horizontalStep|verticalStep|const stagger/, "reference composition is irregular rather than a disguised grid");
  assert.doesNotMatch(rainSource, /tileSize \* \(0\.70 \+ Math\.random\(\) \* 0\.24\)/);
}
assert.doesNotMatch(rainPlayer, /__catlogueRainInjected/, "fallback rain is not permanently locked after its first run");
assert.match(rainPlayer, /__catlogueRainRunId/, "every fallback trigger gets a new playback run");
assert.match(rainPlayer, /petCutoutSmall \|\| chrome\.runtime\.getURL\("assets\/cat-success\.png"\)/, "fallback rain uses the default cat after restore");
assert.match(uiCore, /petImagesPromise = null;\s*getPetImages\(\)/, "page rain reloads the latest pet for every trigger");
assert.match(uiCore, /pet\.petCutoutSmall \|\| runtimeUrl\("assets\/cat-success\.png"\)/, "page rain uses the default cat after restore");
assert.doesNotMatch(optionsJs, /petFlash\("Default cat restored"\);\s*catRain\(/,
  "settings restore changes the pet without playing cat rain");
assert.match(popupScript, /async function playPetRain\(\)/);
assert.equal((popupScript.match(/await playPetRain\(\)/g) || []).length, 1,
  "popup cat rain plays only after uploading a custom pet, not after restore");
assert.doesNotMatch(popupScript, /setPetNote\("Default cat restored\."\);[\s\S]{0,120}playPetRain\(/,
  "popup restore does not trigger the active-tab rain player");
assert.doesNotMatch(popupScript + serviceWorker, /densityScale|spacingScale|rainOptions/, "custom and default rain no longer diverge");
assert.equal(manifest.icons[128], "assets/icon128.png");
assert.doesNotMatch(serviceWorker, /setBadgeText\(\{ text: "[✓!]"/);
assert.match(serviceWorker, /setBadgeText\(\{ text: "" \}\)/);
assert.match(popup, /assets\/cat-success\.png/);
assert.match(popup, /popup-brand">Catlogue</, "the popup uses the new public product name");
assert.doesNotMatch(popup + optionsPage, /X[—-]EAGLE|X-Eagle/, "extension pages contain no legacy public product name");
assert.match(popup, /<span>Catalogue<\/span><em>your finds\.<\/em>/);
assert.doesNotMatch(popup, /Save<\/span><em>to Eagle/, "the hero leads with Catlogue's own archive voice");
assert.match(popup, /popup-pet-mark/);
assert.doesNotMatch(popup, /popup-business-card|popup-paperclip/, "the clipped business card and paperclip are gone");
assert.match(popup, /Archive accessible post media in one click/);
assert.match(optionsPage, /Archive accessible post media in one click/);
assert.doesNotMatch(popup, /Save from X, Instagram and RedNote/);
assert.doesNotMatch(optionsPage, /Batch-save media from X, Instagram and Xiaohongshu/);
assert.doesNotMatch(popup, /One face, everywhere you save/, "pet controls avoid a competing promotional subheading");
assert.match(popup, /<span>Your pet<\/span>/, "pet label uses the same sentence-case functional tone as status");
assert.match(interfaceStyles, /\.popup-title span \{[\s\S]*?font-family: var\(--sans\)/, "popup display type matches the Settings sans headline");
assert.match(interfaceStyles, /\.popup-title em \{[\s\S]*?font-family: var\(--serif\)/, "popup secondary headline matches the Settings Georgia italic");
assert.match(popup, /popup-pet[\s\S]*<\/section>[\s\S]*popup-actions/, "pet controls and settings link are separate, simple levels");
assert.doesNotMatch(popup, /Destination|Direct import|live-label|STATUS|Everything to Eagle/);
assert.doesNotMatch(popup + optionsPage, /\p{Script=Han}/u);
assert.match(interfaceStyles, /#9b9ae6/i);
assert.match(interfaceStyles, /#eeff00/i);
assert.match(interfaceStyles, /\.popup-pet-actions button \{[\s\S]*?justify-content: flex-start/, "popup primary button text aligns with settings");
assert.match(interfaceStyles, /\.connection-line \{[\s\S]*?font-size: 11px;[\s\S]*?font-weight: 600/, "connection status uses the shared functional type scale");
assert.match(interfaceStyles, /\.popup-pet-head > span \{[\s\S]*?font-size: 11px;[\s\S]*?font-weight: 600/, "pet label uses the shared functional type scale");
assert.match(interfaceStyles, /\.popup-lead \{[\s\S]*?font-family: var\(--serif\)/, "popup lead matches the Settings editorial type");
assert.match(interfaceStyles, /\.popup-cover \{[\s\S]*?background: var\(--acid\)/, "popup hero uses the same acid field as Settings");
assert.match(interfaceStyles, /\.popup-card \{[\s\S]*?border-radius: 14px/, "popup uses the same rounded paper container as Settings");
assert.match(interfaceStyles, /\.popup-actions button \{[\s\S]*?background: transparent/, "settings is a quiet text row rather than a second heavy button");
assert.doesNotMatch(interfaceStyles, /#6f6cbe/i, "popup has no legacy dark-purple shadow layer");
assert.match(interfaceStyles, /\.settings-title[\s\S]*background: var\(--acid\)/);
assert.match(interfaceStyles, /Helvetica Neue/);
assert.match(interfaceStyles, /Georgia/);
assert.match(optionsPage, /quick-setup[\s\S]*downloadFolderRow[\s\S]*petUpload[\s\S]*<form id="form">/, "folder and pet setup appear together before secondary settings");
assert.match(optionsPage, /Download folder[\s\S]*Choose a folder\.[\s\S]*Files go here when Eagle is closed\./,
  "the folder card uses one direct, readable hierarchy");
assert.match(optionsPage, /Archive pet[\s\S]*Choose a pet\.[\s\S]*Shown on save buttons and animations\./,
  "the pet card mirrors the folder card hierarchy");
assert.doesNotMatch(optionsPage, /Used when Eagle isn't running and|No folder chosen\. Downloads is used for now\./,
  "quick setup avoids conditional implementation copy");
assert.match(interfaceStyles, /\.quick-setup-grid \{[\s\S]*?align-items: stretch/,
  "the two quick-setup cards stretch to the same height");
assert.match(interfaceStyles, /\.setup-card \{[\s\S]*?height: 100%/,
  "both quick-setup frames share one sizing rule");
assert.match(interfaceStyles, /\.settings-cat::before \{\s*display: none;/,
  "the hero pet sits directly on the acid field without a backing card");
assert.doesNotMatch(optionsPage, /notes-grid|note-number|>01<|>02<|>03</, "the numbered explainer grid is removed");
assert.match(optionsPage, /<details class="how-it-works">/, "long workflow copy is collapsed into one quiet disclosure");
assert.match(optionsPage, /id="petAdvanced" hidden/, "advanced pet controls stay out of the first screen until a custom pet exists");
assert.doesNotMatch(optionsPage, /Media URL → Eagle/, "the non-interactive route card no longer competes with core setup");
assert.match(optionsJs, /folderSetupCard[\s\S]*classList\.toggle\("inactive", !isFolder\)/, "the first-screen folder picker remains visible when another fallback is selected");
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
