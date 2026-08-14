# Chrome Web Store Listing Draft

## Name

X-Eagle

## Short description

Batch-save media from X, Instagram, and Xiaohongshu directly to a local Eagle library.

## Single purpose

Save media from the currently open X, Instagram, or Xiaohongshu post directly to the user's local Eagle library.

## Full description

X-Eagle adds a small cat button to supported posts. Click it to send every image or video in the current post directly to Eagle, with the original source link included.

Features:

- Batch-save all images and videos in one X, Instagram, or Xiaohongshu post.
- Save directly to Eagle's Unsorted area without a Chrome download dialog or folder picker.
- Preserve the original post URL in Eagle.
- Use a predictable filename and optional Eagle tags.
- Retry locally if Eagle is temporarily unavailable.
- No developer server, analytics, advertising, cookies, or login access.

Requires the Eagle desktop app running on the same computer. Save only media you own or have permission to archive. X-Eagle does not bypass logins, paywalls, DRM, or access controls. X-Eagle is an independent project and is not affiliated with X, Instagram, Meta, Xiaohongshu, or Eagle.

## Permission justifications

- `storage`: Stores the user's name prefix, Eagle tags, import status, and local retry queue.
- `alarms`: Retries pending local Eagle imports once per minute when Eagle was unavailable.
- Supported-site host access: Adds the user-facing save button and reads the selected post's public media fields and source URL on X, Instagram, and Xiaohongshu.
- `localhost:41595` and `127.0.0.1:41595`: Sends the user's selected media URL and source metadata to the Eagle desktop app on the same computer.

## Reviewer test instructions

1. Install and open the Eagle desktop app.
2. Install X-Eagle and open a public post containing one or more images or a video on X, Instagram, or Xiaohongshu.
3. Click the cat button in the post action row.
4. Confirm that all media from the selected post appears in Eagle's Unsorted area and that the original post URL is present.
5. To test retry behavior, close Eagle, click the cat button, reopen Eagle, and wait for the queued import to retry.

## Privacy disclosure summary

X-Eagle processes the current supported-page URL, public post identifier, and media URLs only to provide the user-facing save feature. Data is stored locally and sent only to the Eagle app on the user's computer. No data is sent to developer-operated servers. Full policy: `PRIVACY.md`.
