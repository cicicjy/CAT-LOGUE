# Changelog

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
