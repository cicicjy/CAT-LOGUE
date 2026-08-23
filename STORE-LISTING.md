# Chrome Web Store Listing Draft

## Name

X-Eagle

## Short description

Save media from X, Instagram, and Xiaohongshu/RedNote to Eagle or a local folder.

## Single purpose

Save media from the currently open X, Instagram, or Xiaohongshu/RedNote post to the user's local Eagle library or, when Eagle is not running, to a user-selected local download destination.

## Full description

X-Eagle adds a small cat button to supported posts. With Eagle running, click it to send every image or video in the current post directly to Eagle, with the original source link included. Without Eagle, the same button can download the media locally or wait for Eagle, according to the user's Settings choice.

Features:

- Batch-save all images and videos in one X, Instagram, or Xiaohongshu/RedNote post.
- With Eagle running, save directly to Eagle's Unsorted area without a Chrome download dialog or folder picker.
- Without Eagle, save to a folder chosen once, ask where to save each time, or queue the import until Eagle returns.
- On video posts, pick one of your recently-used Eagle folders right in the panel (with an "All folders" tree for everything else) to move the save there; doing nothing keeps it in Unsorted.
- Replace the cat with your own pet: upload any photo, remove the background locally with one-click AI segmentation (plus brushes, or a transparent PNG), and the cutout becomes the toolbar icon, the button silhouette, the success animation and the popup card — stored only on this device.
- Preserve the original post URL in Eagle.
- Use a predictable filename and optional Eagle tags.
- Retry locally if Eagle is temporarily unavailable and the user selected "Wait for Eagle."
- No developer server, analytics, advertising, cookies, or login access.

The Eagle desktop app is required for direct library import, source-URL preservation, and the inspiration workflow, but not for basic local downloading. Save only media you own or have permission to archive. X-Eagle does not bypass logins, paywalls, DRM, or access controls. X-Eagle is an independent project and is not affiliated with X, Instagram, Meta, Xiaohongshu/RedNote, or Eagle.

## Permission justifications

- `storage`: Stores the user's name prefix, Eagle tags, import status, local retry queue, and optional processed pet assets on this device. The public AI model is cached separately with the browser Cache API; user photos are never uploaded.
- `activeTab`: Used only for the full-screen celebration that plays on the active tab after a successful save. After the user clicks the save button, X-Eagle plays a short, transparent full-screen animation of the user's pet. If the active tab does not already have X-Eagle's content script (for example, the user is on an unsupported site), the `activeTab` permission lets the extension inject a small self-contained animation player into that tab for that one occasion. It grants temporary, one-time access to the current tab only, triggered solely by the user's own click.
- `downloads`: Powers the built-in fallback for users without Eagle. When Eagle is not running, clicking the save button downloads the post's media instead of failing: files are saved to a folder the user picks once in Settings, or to Chrome's Downloads folder (optionally opening the system Save As dialog each time). The permission is exercised only when the user clicks the save button while Eagle is unavailable.
- `scripting`: Used together with `activeTab` to play the full-screen celebration. When a save succeeds and the active tab has no X-Eagle content script, the extension injects `rain_player.js` — a small, self-contained animation player — into that tab. Injection targets only the current active tab, happens only in response to the user's click, and the injected script is removed automatically when the animation finishes.
- Network (AI model): on first use of the AI cut tool, the extension downloads a ~4.5 MB public U2-Net segmentation model from a CDN and caches it locally for offline reuse. The model is a public file, not user data; user photos are never uploaded anywhere.
- `alarms`: Retries pending local Eagle imports once per minute when Eagle was unavailable.
- Supported-site host access: Adds the user-facing save button and reads the selected post's public media fields and source URL on X, Instagram, and Xiaohongshu/RedNote.
- Media CDN host access (pbs.twimg.com, video.twimg.com, cdninstagram.com, fbcdn.net, xhscdn.com, xhscdn.net, xhsimg.com): used only in the no-Eagle download fallback to fetch the selected media file so it can be written to the user's chosen folder.
- `localhost:41595` and `127.0.0.1:41595`: Sends the user's selected media URL and source metadata to the Eagle desktop app on the same computer.

## Reviewer test instructions

1. Install and open the Eagle desktop app.
2. Install X-Eagle and open a public post containing one or more images or a video on X, Instagram, or Xiaohongshu/RedNote.
3. Click the cat button in the post action row.
4. Confirm that all media from the selected post appears in Eagle's Unsorted area and that the original post URL is present.
5. To test the no-Eagle download fallback: close Eagle, open X-Eagle Settings, confirm "Save to a folder" is selected, click "Choose folder…" and pick any directory, then click the cat button on a post. Confirm the post's media files appear in that directory. (If no folder was chosen, files fall back to Chrome's Downloads folder under `X-Eagle/`.)
6. To test retry behavior (queue mode): in Settings choose "Wait for Eagle", close Eagle, click the cat button, reopen Eagle, and wait for the queued import to retry.

## Privacy disclosure summary

X-Eagle processes the current supported-page URL, public post identifier, and media URLs only to provide the user-facing save feature. With Eagle running, the selected URLs and metadata are sent only to the Eagle app on the user's computer. Without Eagle, selected media is fetched from its source platform and written only to the user's configured local destination. No data is sent to developer-operated servers. Full policy: `PRIVACY.md`.
