# Changelog

## 3.9.12 — 2026-12-13

- Restore the Catlogue save button on X timelines and post detail pages after changes to X's layout.
- Read images and playable video variants from X's updated post responses.
- Bring the Catlogue store baseline and Rednote video fix into the source repository. Rednote saves use the selected note's media and exclude comment images.

## 3.9.7 — 2026-08-30

- Removed the supported-site brand list from public Store copy and first-screen UI text to address the Chrome Web Store Yellow Argon keyword-stuffing rejection.
- Updated the Store submission guide, privacy disclosures and reviewer instructions to match the packaged runtime and actual permission behavior.
- Prepared a new versioned package and concise Store copy for resubmission after the rejected 3.9.6 draft.
- Renamed the public GitHub repository to `CAT-LOGUE` and updated the Store, support and privacy-policy links.

## 3.9.6 — 2026-08-30

- Replaced the popup hero's destination-led “Save to Eagle.” copy with the CAT·LOGUE brand line “Catalogue your finds.” while keeping the functional Eagle connection status explicit.

## 3.9.5 — 2026-08-30

- Renamed the extension from X-Eagle to **CAT·LOGUE** across the manifest, popup, Settings, save annotations, download folder, Store listing and privacy policy.
- Preserved the existing internal `x-eagle-*` event, CSS and storage identifiers so upgrades keep user settings and remain compatible with already-open pages.

## 3.9.4 — 2026-08-30

- Fixed the Settings AI cut action failing with `ReferenceError: aiBusy is not defined` by restoring a single in-flight guard and disabling editor controls during inference.
- Marked pixel-reading canvas contexts with `willReadFrequently` to remove Chrome's repeated-readback performance warning.
- Updated AI progress/error copy to reflect the packaged on-device model rather than a network download.

## 3.9.3 — 2026-08-30

- Prepared a Chrome Web Store review build with a concise, non-keyword-stuffed listing and aligned privacy/permission disclosures.
- Bundled the U2-Net model and all ONNX Runtime WebAssembly files inside the extension; pet background removal no longer downloads remote runtime code or model data.
- Restricted social response hooks to public post/timeline media shapes and excluded direct-message and inbox endpoints.
- Restoring the default pet now updates the UI without playing the full-screen pet-rain animation; uploading a custom pet still previews it once.
- Shortened the manifest summary and increased the extension version to 3.9.3 for resubmission.

## 3.9.2 — 2026-08-23

- Custom-pet and Restore default celebrations now share one sparse reference composition: about 48 cats, a pronounced 25% large / 40% medium / 35% small size mix, and irregular full-screen placement that actively searches for open space instead of filling a grid.
- Fixed X quote posts whose visible video belongs to the embedded original post: the outer post now falls through to the linked media record and saves with the original video's source URL instead of showing “Media is not ready.”
- Rebuilt the popup around the calmer Settings-page system: one clean acid-yellow hero, Helvetica/Georgia editorial type, simpler status and pet controls, and a quiet settings row. The tilted paperclip card and stacked decorative surfaces are gone.
- Reordered Settings around a first-screen Quick setup: folder selection and pet upload now sit side by side, fallback behavior and file details follow underneath, advanced pet appearance stays hidden until needed, and the old 01/02/03 explainer grid is condensed into one closed “How saving works” row.

## 3.9.1 — 2026-08-23

- Restored Xiaohongshu/RedNote support after the web app moved to `rednote.com`; content scripts, API response capture, note URL parsing, feed-card scanning and the RedNote CDN host permissions now cover both domains.
- On Instagram, the cat now sits in the bookmark button's former rightmost position, with the native bookmark moved one slot left to reduce accidental saves.
- On X post action rows, the cat now occupies one compact fixed-width slot inside the native row after Share. X reclaims only a small amount of elastic whitespace, while the cat stays visible without overlapping Share or being clipped by the article/sidebar edge.
- Cat rain now accumulates from the bottom upward in non-overlapping layers, with light mid-air collisions, a full-screen hold, and one shared fade-out.
- Replacing a pet repeatedly now restarts cat rain every time, and Restore default triggers the same celebration with the built-in cat instead of silently stopping after the first run.
- Xiaohongshu/RedNote detail cats now join the native action cluster and inherit the neighboring icon slot size; Instagram now enforces bookmark-left / cat-right order even after its action bar rerenders.
- Fixed an Instagram rerender loop that repeatedly reattached the correctly placed cat and restarted its reveal animation, causing the cat to flash continuously after clicking.

## 3.9.0 — 2026-08-19

- **No-Eagle download mode**: when Eagle isn't running, clicking the cat downloads the post's media instead of failing. Settings now ask one question — "When Eagle isn't running, clicking the cat will:" — with three clear choices: **Save to a folder** (default), **Ask me each time**, or **Wait for Eagle** (the old queue behavior). In download mode the save is basic: a "Downloaded" toast and the cat-rain celebration, no inspiration panel, no queue.
- **Download destination**: "Save to a folder" uses a directory you choose once in Settings (File System Access picker, stored locally), so files land in one predictable place; "Ask me each time" opens the system save-as dialog; if no folder was ever chosen, downloads fall back to the Chrome Downloads folder (files go under `X-Eagle/`). If the chosen folder is unavailable after a browser restart, saves gracefully fall back to the Chrome Downloads folder too.
- **Button icon style picker**: after adding a custom pet, choose between two previewed idle-button styles in Settings — **Your pet** (the pet's platform-colored cutout outline) or **Default** (the built-in cat outline). Legacy `cat` and `dog` setting values fall back to Default.
- **Pop sound**: a "pop" sound effect plays whenever a save succeeds and the corner cat appears (user-supplied pop.mp3 bundled in the extension).
- **Upload and AI cut are one flow**: uploading a photo opens the cutout editor directly (no separate crop step); the photo is fitted to the canvas so the smallest view never crops it.
- **All-folders tree expands by default**: subfolders are rendered visible immediately (caret still collapses/expands).
- Cat rain tuned: sizes 16-200px (40% small, 40% medium, 20% big), three rhythmic waves (~10% in second 1, ~70% in second 2, ~20% in second 3), covering the full screen edge to edge with a bounce at the bottom.
- **Cat rain celebration**: ~500 transparent pet cutouts rain down across the screen for ~3 seconds after a pet cutout is saved.
- The crop zoom now starts at "fit" (object-fit: contain): the smallest zoom shows the full original photo instead of cropping it; zooming in crops as before.
- **AI cut (local segmentation)**: a new "AI cut" button in the cutout editor runs U2-Net (u2netp) locally through onnxruntime-web — one click separates the subject from complex backgrounds with soft alpha edges, far better than color-based auto cut. The ~4.5 MB model downloads once from a CDN on first use and is cached (Cache API) for offline reuse; the WASM runtime is single-threaded (no cross-origin isolation needed). Edge refinement with the erase/restore brushes is still available.
- Fixed "Use this photo" doing nothing: the crop modal cleared the image source before the cutout editor used it (drawImage(null) threw in a real canvas).
- Auto cut now runs immediately from the four corners and shows a hint when no solid background is found; the magic-wand tool erases a clicked color region directly.
- **Full custom pet kit (cutout)**: upload any photo, remove the background locally (AI/click-to-erase flood fill + erase/restore brushes + undo, or upload a transparent PNG to skip the editor), and the transparent cutout replaces the cat everywhere:
  - the **toolbar icon** (extension icon, regenerated at 16/32/48/128 with a size slider for a harmonious fit with other extensions),
  - the **button's idle icon** (a platform-colored solid silhouette of your pet — grey on X, black on Instagram, grey on Xiaohongshu),
  - the button's hover/success image, the success animation, the popup card, and the Settings preview.
- All processing and storage stay on-device (`chrome.storage.local`); nothing is uploaded; restore the default cat anytime.

## 3.8.0 — 2026-08-18

- **Inspiration saves land in Eagle's Unsorted area by default** and no folder is ever created automatically. The Settings folder/category configuration is gone (legacy values are cleared on update).
- **The panel now picks Eagle's own recently-used folders**: after clicking the cat on a video post, the panel shows the 6 most recently used folders (Eagle's `isRecent` data — it follows your behavior inside Eagle), with a lazily-loaded "全部文件夹" tree behind it. Choosing one moves the just-saved media there via a single Eagle item update; doing nothing keeps the save in Unsorted with the time as the note.
- **Removed the re-import + trash organize step** (and with it the duplicate-dialog data-loss edge case): moving media into a folder is now a direct `folders` update.
- Smart-folder reference tab in Settings removed together with the folder picker (smart folders were never a valid save destination).

## 3.7.0 — 2026-08-18

- **Choose your own Eagle folder**: the Settings page can now read your actual Eagle library folders ("Choose from my Eagle…"). Pick the inspiration folder from a live folder tree instead of typing the name; the worker keeps resolving folder names at import time, so nothing else changes.
- **Smart folders are shown for reference only**: a second tab lists your Eagle smart folders, with a notice that they are saved searches and can't be a save destination (items would land in Unsorted and only appear if they match the rules). Tested against Eagle 4.0.0.
- **Your own pet**: upload a photo in Settings, frame it with a fixed square crop (drag to pan, scroll or slider to zoom), and the pet replaces the cat on the Eagle button, the success animation, the popup card, and the Settings mark. Everything is processed and stored locally in `chrome.storage.local` — nothing is uploaded. Restore the built-in cat anytime; already-open pages pick the change up immediately via `storage.onChanged`.

## 3.6.10 — 2026-08-17

- Fixed a data-loss risk in the organize step: Eagle deduplicates identical media (by content fingerprint), so re-importing the same URL into a category folder could be silently skipped while the original was already trashed. The worker now re-imports first, verifies the item actually landed in the target folder, and only then trashes the original. If the user skips Eagle's duplicate dialog, the original is kept.

## 3.6.9 — 2026-08-17

- Fixed the image undo toggle not deleting: Eagle's `orderBy=-CREATEDATE` sorts by the item's own creation date and buries fresh saves, so the discard lookup never found the just-saved items. The lookup now uses Eagle's default order (newest first) and removes the whole contiguous run of items with the same source website (multi-image posts delete fully).

## 3.6.8 — 2026-08-17

- Image-only posts now use an **undo toggle with no time limit**: after saving, the button stays as the cat; clicking it again deletes that save and flips it back to the outline cat. Clicking again saves again. The button state itself drives the behavior.
- Image saves keep the plain default annotation (no locate token); the undo locates the most recent item with the same source website.
- Video undo window (click the cat again while the panel is open) unchanged.

## 3.6.7 — 2026-08-17

- **Image-only posts now have the same undo behavior**: clicking the cat saves immediately (button + corner cat), and clicking the cat again within ~8 seconds deletes the save and flips the button back to the empty outline cat. After the window, the button saves normally again.
- All saves (video and image) carry a locate token in the annotation for the undo/organize step; the real annotation is restored when the undo window or organize panel closes.
- Video posts also support cancelling by clicking the cat again while the panel is open (same as 取消).

## 3.6.6 — 2026-08-17

- Clicking the Eagle button on a video/GIF post now saves **immediately**: the button turns into the cat and the corner cat appears right away. The panel then opens as a 3-second "name and organize" step.
  - Typing a note and picking a category + 确认 renames/annotates the just-saved item and moves it into the chosen subfolder.
  - Doing nothing for 3 seconds keeps the default save (item stays in the `🎬创意视频` root with the time as title/annotation).
  - 取消 / Esc deletes the just-saved item (nothing is kept).
- **Image-only posts skip the panel** and save with the original default behavior (no folders, no note).
- The worker locates just-saved items via a temporary annotation token; organizing re-imports into the chosen folder and trashes the temporary copy.

## 3.6.5 — 2026-08-17

- Inspiration flow is now available on **X/Twitter and Xiaohongshu** too, not just Instagram: the Eagle button opens the same quick-capture panel with the current playback time, category selection, and 确认 / 取消 buttons. All platforms save into the same `🎬创意视频` folders.
- Refactored the shared panel logic into `XEagleUI.startInspiration` / `XEagleUI.sendToEagle` used by all three platforms.
- Panel recolored black & white: white-first frosted glass at 20% opacity (50% on hover), black accents, light shadow.

## 3.6.4 — 2026-08-17

- Inspiration panel recolored again: white-first with a soft lavender accent (no green). Panel background stays 20% opacity, rising to 50% while the cursor is over it; selected category and 确认 button use a pale, muted purple.

## 3.6.3 — 2026-08-17

- Inspiration panel restyled with the extension's own purple + green palette: lavender background at 20% opacity, rising to 50% while the cursor is over the panel; green accents for the selected category and the 确认 button.

## 3.6.2 — 2026-08-17

- Inspiration panel restyled: white background at 60% opacity with a pink accent (note field, category highlight, 确认 button), replacing the black + gold look.
- Cached Eagle folder ids are cleared on extension update so the plugin re-resolves the current folder structure inside `🎬创意视频`.

## 3.6.1 — 2026-08-17

- Title time uses a full-width colon (`01：23`) because Eagle strips half-width `:` from item names (`00:03` becomes `0003`); the full-width form survives and looks the same.
- Inspiration main folder points to the user's existing `🎬创意视频` folder; existing subfolders are reused, missing ones are auto-created inside it. Old `创意视频` setting is migrated on extension update.
- The 3-second silent timeout pauses while the cursor is inside the panel and resumes when it leaves; typing still pauses it.
- Added 确认 / 取消 buttons: picking a category only selects it, saving requires 确认 (or Enter); 取消 / Esc discards. The silent 3-second default save only fires when the user has not interacted at all.

## 3.6.0 — 2026-08-17

- The v3.6 inspiration build was briefly named **Deepseek-Eagle** to tell it apart from the v3.5.1 release; reverted to **X-Eagle** in v3.6.11.
- Added the Instagram **inspiration flow**: clicking the Eagle button opens a translucent panel near the cursor with the current playback time pre-filled.
- Type what caught your eye and pick one of the flat category buttons to save directly into that folder; leave it alone and it saves silently to the inspiration folder with the time as the note.
- The inspiration main folder and category subfolders (字体效果, 转场效果, 图片效果, 数据效果, 调色效果, 音效效果, 运镜效果) are created automatically in Eagle via the folder API, with ids cached locally.
- Notes are written to the Eagle annotation field and the `剪辑灵感` tag is added; category keyword matching and the folder name are editable in Settings.

## 3.5.1 — 2026-08-15

- Restored the purple outer field and expanded the green title area in the popup.
- Moved the cat business card to the right and added a lighter purple settings action.
- Added safe handling for stale extension contexts after an extension reload.
- Added X, Instagram, and Xiaohongshu support materials for public release.
